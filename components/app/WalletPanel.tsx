"use client";

import { useEffect, useState } from "react";
import { createSmartWallet, forgetStoredPasskey, listStoredPasskeys, openStoredWallet, passkeyFailure, unlockSmartWallet } from "@/lib/passkey";
import type { StoredPasskey } from "passkey-kit";
import { connectExternalWallet, connectWallet, disconnectWallet, dripFaucet, loadLiveState, loadState, rememberedWallet, subscribe, type DemoState } from "@/lib/store";
import { connectStellarWallet, disconnectStellarWallet, listStellarWallets, signUsdcTrustline, type StellarWalletChoice } from "@/lib/stellar-wallet";
import { AppLink } from "@/components/AppLink";
import { Frame, PageTitle } from "./Frame";

function mergeWallet(prev: DemoState, next: DemoState): DemoState {
  const local = rememberedWallet();
  if (local && !next.wallet) {
    return { ...next, wallet: prev.wallet ?? local, vouchers: next.vouchers.length ? next.vouchers : prev.vouchers };
  }
  if (prev.wallet && next.wallet && prev.wallet.contractId === next.wallet.contractId) {
    return {
      ...next,
      wallet: { ...next.wallet, usdc: next.wallet.usdc || prev.wallet.usdc, label: next.wallet.label || prev.wallet.label },
    };
  }
  return next;
}

export function WalletPanel() {
  const [state, setState] = useState<DemoState>({
    wallet: null,
    passport: null,
    campaigns: [],
    vouchers: [],
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [choices, setChoices] = useState<StellarWalletChoice[]>([]);
  const [stored, setStored] = useState<StoredPasskey[]>([]);
  const [helloOpen, setHelloOpen] = useState(false);
  const [lastTx, setLastTx] = useState("");

  useEffect(() => {
    const local = rememberedWallet();
    if (local) paintWallet(local);
    const apply = (next: DemoState) => setState((prev) => mergeWallet(prev, next));
    const refresh = () => {
      loadState()
        .then((next) => {
          apply(next);
          if (rememberedWallet()) void loadLiveState().then(apply).catch(() => undefined);
        })
        .catch(() => undefined);
    };
    refresh();
    return subscribe(refresh);
  }, []);

  useEffect(() => {
    setChoices(listStellarWallets());
    void listStoredPasskeys().then(setStored).catch(() => setStored([]));
  }, []);

  async function onCreate() {
    setError("");
    setNote("Windows Hello will ask for the PIN twice: first to create the passkey, then to sign deploying a Soroban smart wallet on testnet.");
    setPending(true);
    try {
      const session = await createSmartWallet();
      paintWallet({
        label: session.label,
        mode: "passkey",
        contractId: session.contractId,
        credentialId: session.credentialId,
        creationTx: session.creationTx,
        usdc: 0,
      });
      await connectWallet(session);
      setStored(await listStoredPasskeys().catch(() => []));
      setHelloOpen(false);
      setNote("New Soroban smart wallet is on Stellar testnet. Next time tap Windows Hello and pick this C address.");
    } catch (err) {
      setError(passkeyFailure(err).message);
    } finally {
      setPending(false);
    }
  }

  async function onForgetStored(keyId: string) {
    await forgetStoredPasskey(keyId);
    const next = await listStoredPasskeys().catch(() => []);
    setStored(next);
    if (state.wallet?.credentialId === keyId) {
      disconnectWallet();
      paintWallet(null);
    }
  }

  async function onOpenStored(keyId: string) {
    setError("");
    setNote("Windows Hello will ask for the PIN once to unlock this existing smart wallet. It will not deploy a new contract.");
    setPending(true);
    try {
      const session = await openStoredWallet(keyId);
      paintWallet({
        label: session.label,
        mode: "passkey",
        contractId: session.contractId,
        credentialId: session.credentialId,
        creationTx: session.creationTx,
        usdc: 0,
      });
      await connectWallet(session);
      setHelloOpen(false);
      setNote("Same Hello wallet reopened. Claim and redeem ask for the PIN once.");
    } catch (err) {
      setError(passkeyFailure(err).message);
    } finally {
      setPending(false);
    }
  }

  function paintWallet(wallet: DemoState["wallet"]) {
    setState((prev) => ({
      wallet,
      passport: prev?.passport ?? null,
      campaigns: prev?.campaigns ?? [],
      vouchers: prev?.vouchers ?? [],
    }));
  }

  async function finishStellarConnect(session: { label: string; address: string }) {
    paintWallet({
      label: session.label,
      mode: "stellar",
      contractId: session.address,
      usdc: 0,
    });
    try {
      await connectExternalWallet({ label: session.label, address: session.address });
      setNote(`${session.label} is connected on Stellar testnet. Claim and redeem will ask this wallet to sign.`);
    } catch (err) {
      paintWallet(null);
      throw err;
    }
  }

  async function onConnect(choice: StellarWalletChoice) {
    setError("");
    setNote("");
    setPending(true);
    try {
      await finishStellarConnect(await connectStellarWallet(choice.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(false);
    }
  }

  async function onFaucet() {
    if (!state?.wallet) return;
    setError("");
    setNote("");
    setPending(true);
    try {
      let result = await dripFaucet();
      if (!result.ok && result.needTrustline && result.xdr) {
        setNote("Sign the Circle USDC trustline in the wallet. Then 10 testnet USDC is paid on-chain.");
        const trustTx = await signUsdcTrustline(result.xdr, state.wallet.contractId);
        if (trustTx) setLastTx(trustTx);
        await new Promise((resolve) => setTimeout(resolve, 1200));
        result = await dripFaucet();
      }
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setNote(result.note);
      if (result.txHash) setLastTx(result.txHash);
      const next = await loadLiveState();
      setState((prev) => mergeWallet(prev, next));
    } catch (err) {
      setError(err instanceof Error ? err.message : "The faucet did not send funds.");
    } finally {
      setPending(false);
    }
  }

  async function onCopy() {
    if (!state?.wallet) return;
    try {
      await navigator.clipboard.writeText(state.wallet.contractId);
      setNote(state.wallet.mode === "stellar" ? "Account copied." : "Contract id copied.");
      setError("");
    } catch {
      setError("Copy was blocked. Select the contract id instead.");
    }
  }

  async function onConfirm() {
    if (!state?.wallet?.credentialId) return;
    setPending(true);
    setError("");
    try {
      await unlockSmartWallet(state.wallet.credentialId, state.wallet.contractId);
      setNote("Passkey confirmed for this smart wallet.");
    } catch (err) {
      setError(passkeyFailure(err).message);
    } finally {
      setPending(false);
    }
  }

  const wallet = state?.wallet;
  const passkeyReady = wallet?.mode === "passkey" && Boolean(wallet.creationTx);
  const stellarReady = wallet?.mode === "stellar";
  const ready = passkeyReady || stellarReady;

  return (
    <Frame>
      <PageTitle
        kicker="Wallets"
        title="Hello, or a wallet you already have."
        body="Tap Windows Hello to pick a saved smart wallet or deploy a new one. Extension wallets reuse the G account you already have."
      />

      {!ready ? (
        <div className="mt-8">
          {error && <p role="alert" className="mb-4 rounded-2xl bg-(--pink) px-4 py-3 font-bold">{error}</p>}
          {pending && note && <p className="mb-4 rounded-2xl bg-(--mint) px-4 py-3 font-bold">{note}</p>}
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <li>
              <button type="button" onClick={() => { setError(""); setHelloOpen(true); }} disabled={pending} className="kt-sticker flex h-full w-full items-center gap-3 rounded-[24px] bg-(--butter) p-4 text-left disabled:opacity-70">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border-2 border-(--ink) bg-(--paper) text-lg font-black">Hi</span>
                <span>
                  <span className="block text-lg font-black">Windows Hello</span>
                  <span className="block text-sm font-semibold opacity-70">PIN, fingerprint, or Face ID</span>
                </span>
              </button>
            </li>
            {choices.map((choice) => (
              <li key={choice.id}>
                <button type="button" onClick={() => onConnect(choice)} disabled={pending} className="kt-sticker flex h-full w-full items-center gap-3 rounded-[24px] bg-white p-4 text-left disabled:opacity-70">
                  <img src={choice.icon} alt="" className="h-12 w-12 shrink-0 rounded-2xl border-2 border-(--ink) bg-(--paper) object-contain p-1" />
                  <span className="text-lg font-black">{choice.name}</span>
                </button>
              </li>
            ))}
          </ul>
          {helloOpen && (
            <div
              className="fixed inset-0 z-50 grid place-items-center bg-(--ink)/40 px-4"
              onClick={() => { if (!pending) setHelloOpen(false); }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="hello-wallet-title"
                className="kt-sticker w-full max-w-md rounded-[28px] bg-white p-5"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p id="hello-wallet-title" className="text-xl font-black">Hello wallets</p>
                    <p className="mt-1 text-sm font-semibold opacity-70">
                      Pick a saved C address (PIN once). X removes it from this browser, not from Stellar. New deploys another contract (PIN twice).
                    </p>
                  </div>
                  <button type="button" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-(--ink) text-lg font-black" onClick={() => setHelloOpen(false)} disabled={pending} aria-label="Close">
                    ×
                  </button>
                </div>
                {error && <p role="alert" className="mt-3 rounded-2xl bg-(--pink) px-3 py-2 text-sm font-bold">{error}</p>}
                {pending && note && <p className="mt-3 rounded-2xl bg-(--mint) px-3 py-2 text-sm font-bold">{note}</p>}
                <ul className="mt-4 grid gap-2">
                  {stored.map((item) => (
                    <li key={item.keyId} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenStored(item.keyId)}
                        disabled={pending}
                        className="kt-sticker min-w-0 flex-1 rounded-2xl bg-(--mint) px-3 py-3 text-left disabled:opacity-70"
                      >
                        <span className="block font-black">Open {item.contractId.slice(0, 6)}…{item.contractId.slice(-4)}</span>
                        <span className="block text-xs font-semibold opacity-70">Same contract · PIN once</span>
                      </button>
                      <button
                        type="button"
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-(--ink) text-lg font-black"
                        onClick={() => void onForgetStored(item.keyId)}
                        disabled={pending}
                        aria-label={`Remove ${item.contractId.slice(0, 6)}`}
                      >
                        ×
                      </button>
                    </li>
                  ))}
                  <li>
                    <button type="button" onClick={() => void onCreate()} disabled={pending} className="kt-sticker w-full rounded-2xl bg-(--butter) px-3 py-3 text-left disabled:opacity-70">
                      <span className="block font-black">{pending ? "Waiting for Hello…" : "New Hello wallet"}</span>
                      <span className="block text-xs font-semibold opacity-70">New C address · PIN twice</span>
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>
      ) : (
        <section className="kt-sticker mt-8 max-w-2xl rounded-[28px] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-black">{wallet.label}</h2>
            <span className="rounded-full border-2 border-(--ink) bg-(--mint) px-3 py-1 text-sm font-black">
              {stellarReady ? "Stellar account" : "Windows Hello"}
            </span>
          </div>
          <dl className="mt-4 grid gap-2 text-sm font-bold">
            <div className="rounded-2xl bg-(--lilac-soft) px-3 py-2">
              <dt className="opacity-60">{stellarReady ? "Account" : "Contract"}</dt>
              <dd className="break-all">{wallet.contractId}</dd>
            </div>
            {passkeyReady && (
              <div className="rounded-2xl bg-(--paper) px-3 py-2">
                <dt className="opacity-60">Deploy transaction</dt>
                <dd className="break-all">{wallet.creationTx}</dd>
              </div>
            )}
          </dl>
          <p className="mt-5 text-5xl font-black">{wallet.usdc.toFixed(2)} USDC</p>
          <p className="font-semibold opacity-70">On-chain testnet balance in this wallet</p>
          <a
            className="mt-2 inline-block text-sm font-extrabold underline"
            href={`https://stellar.expert/explorer/testnet/${wallet.contractId.startsWith("C") ? "contract" : "account"}/${wallet.contractId}`}
          >
            View wallet on stellar.expert
          </a>
          <p className="mt-4 font-bold">{state.vouchers.length} voucher{state.vouchers.length === 1 ? "" : "s"} in this wallet</p>
          {note && <p className="mt-4 rounded-2xl bg-(--butter) px-4 py-3 font-bold">{note}</p>}
          {lastTx && (
            <a className="mt-2 inline-block break-all text-sm font-extrabold underline" href={`https://stellar.expert/explorer/testnet/tx/${lastTx}`}>
              Open the faucet transaction {lastTx.slice(0, 12)}…
            </a>
          )}
          {error && <p role="alert" className="mt-4 rounded-2xl bg-(--pink) px-4 py-3 font-bold">{error}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={onFaucet} disabled={pending} className="kt-btn rounded-full bg-(--tang) px-5 py-3 font-extrabold disabled:opacity-70">
              {pending ? "Waiting for the wallet…" : "Get 10 testnet USDC"}
            </button>
              <button type="button" onClick={onCopy} className="kt-btn rounded-full bg-(--paper) px-5 py-3 font-extrabold">
              {stellarReady ? "Copy account" : "Copy contract"}
            </button>
            {passkeyReady && (
              <button type="button" onClick={onConfirm} disabled={pending} className="kt-btn rounded-full bg-(--tang) px-5 py-3 font-extrabold disabled:opacity-70">
                {pending ? "Confirming…" : "Confirm passkey"}
              </button>
            )}
            <AppLink href="/campaigns" className="kt-btn rounded-full bg-(--paper) px-5 py-3 font-extrabold">
              Browse drops
            </AppLink>
            <button
              type="button"
              onClick={() => {
                void disconnectStellarWallet();
                disconnectWallet();
              }}
              className="rounded-full px-4 py-3 font-extrabold underline"
            >
              Remove wallet
            </button>
          </div>
        </section>
      )}
    </Frame>
  );
}
