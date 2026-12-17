"use client";

import { useEffect, useState } from "react";
import { createSmartWallet, unlockSmartWallet } from "@/lib/passkey";
import { connectExternalWallet, connectWallet, disconnectWallet, dripFaucet, loadState, subscribe, type DemoState } from "@/lib/store";
import { connectStellarWallet, connectStellarWalletPicker, disconnectStellarWallet, listStellarWallets, type StellarWalletChoice } from "@/lib/stellar-wallet";
import { AppLink } from "@/components/AppLink";
import { Frame, PageTitle } from "./Frame";

export function WalletPanel() {
  const [state, setState] = useState<DemoState | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [choices, setChoices] = useState<StellarWalletChoice[]>([]);
  const [lastTx, setLastTx] = useState("");

  useEffect(() => {
    const refresh = () => {
      loadState().then(setState).catch(() => setState({ wallet: null, passport: null, campaigns: [], vouchers: [] }));
    };
    refresh();
    return subscribe(refresh);
  }, []);

  useEffect(() => {
    setChoices(listStellarWallets());
  }, []);

  async function onCreate() {
    setError("");
    setNote("");
    setPending(true);
    try {
      const session = await createSmartWallet();
      await connectWallet(session);
      setNote("Smart wallet deployed on Stellar testnet. This passkey can authorize claim and redeem.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The passkey prompt failed.");
    } finally {
      setPending(false);
    }
  }

  async function finishStellarConnect(session: { label: string; address: string }) {
    await connectExternalWallet({ label: session.label, address: session.address });
    setNote(`${session.label} is connected on Stellar testnet. Claim and redeem will ask this wallet to sign.`);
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

  async function onPickWallet() {
    setError("");
    setNote("");
    setPending(true);
    try {
      await finishStellarConnect(await connectStellarWalletPicker());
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
      const result = await dripFaucet();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setNote(result.note);
      if (result.txHash) setLastTx(result.txHash);
      const next = await loadState();
      setState(next);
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
      setNote("Contract id copied.");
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
      setError(err instanceof Error ? err.message : "The passkey prompt failed.");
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
        body="Windows Hello deploys a Soroban smart wallet. Varial, Rabet, LOBSTR, xBull, and MetaMask sign with the account already in the extension."
      />

      {!state ? (
        <p className="mt-8 font-bold">Opening the wallet…</p>
      ) : !ready ? (
        <div className="mt-8">
          {error && <p role="alert" className="mb-4 rounded-2xl bg-(--pink) px-4 py-3 font-bold">{error}</p>}
          <p className="mb-4 max-w-xl font-semibold opacity-80">
            Stellar wallets need the browser extension installed and unlocked. If a tap fails, the install page opens. Windows Hello does not need an extension.
          </p>
          <button
            type="button"
            onClick={onPickWallet}
            disabled={pending}
            className="kt-btn mb-4 rounded-full bg-(--ink) px-5 py-3 font-extrabold text-(--paper) disabled:opacity-70"
          >
            {pending ? "Opening wallet…" : "Open Stellar wallet picker"}
          </button>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <li>
              <button type="button" onClick={onCreate} disabled={pending} className="kt-sticker flex h-full w-full items-center gap-3 rounded-[24px] bg-(--butter) p-4 text-left disabled:opacity-70">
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
              {pending ? "Sending 10 USDC…" : "Get 10 testnet USDC"}
            </button>
            <button type="button" onClick={onCopy} className="kt-btn rounded-full bg-(--paper) px-5 py-3 font-extrabold">
              Copy contract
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
