"use client";

import { useEffect, useState } from "react";
import { createSmartWallet, unlockSmartWallet } from "@/lib/passkey";
import { connectWallet, disconnectWallet, loadState, subscribe, type DemoState } from "@/lib/store";
import { Frame, PageTitle } from "./Frame";

export function WalletPanel() {
  const [state, setState] = useState<DemoState | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    const refresh = () => {
      loadState().then(setState).catch(() => setState({ wallet: null, campaigns: [], vouchers: [] }));
    };
    refresh();
    return subscribe(refresh);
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
  const deployed = wallet?.mode === "passkey" && Boolean(wallet.creationTx);

  return (
    <Frame>
      <PageTitle
        kicker="Passkey Kit"
        title="A wallet from one tap."
        body="Windows Hello PIN, fingerprint, or Face ID deploys a Soroban smart wallet. No extension and no 12-word phrase. The testnet relayer pays the fee."
      />

      {!state ? (
        <p className="mt-8 font-bold">Opening the wallet…</p>
      ) : !deployed ? (
        <div className="kt-sticker mt-8 max-w-xl rounded-[28px] bg-white p-6">
          <p className="font-medium">
            {wallet
              ? "The saved wallet was not deployed by Passkey Kit. Create a testnet smart wallet with the passkey on this device."
              : "No smart wallet on this device yet. Create one, then claim a drop."}
          </p>
          {error && <p role="alert" className="mt-4 rounded-2xl bg-(--pink) px-4 py-3 font-bold">{error}</p>}
          <button type="button" onClick={onCreate} disabled={pending} className="kt-btn mt-5 rounded-full bg-(--ink) px-6 py-3 font-extrabold text-(--paper) disabled:opacity-70">
            {pending ? "Waiting for the authenticator…" : "Create passkey wallet"}
          </button>
        </div>
      ) : (
        <section className="kt-sticker mt-8 max-w-2xl rounded-[28px] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-black">{wallet.label}</h2>
            <span className="rounded-full border-2 border-(--ink) bg-(--mint) px-3 py-1 text-sm font-black">
              Testnet smart wallet
            </span>
          </div>
          <dl className="mt-4 grid gap-2 text-sm font-bold">
            <div className="rounded-2xl bg-(--lilac-soft) px-3 py-2">
              <dt className="opacity-60">Contract</dt>
              <dd className="break-all">{wallet.contractId}</dd>
            </div>
            <div className="rounded-2xl bg-(--paper) px-3 py-2">
              <dt className="opacity-60">Deploy transaction</dt>
              <dd className="break-all">{wallet.creationTx}</dd>
            </div>
          </dl>
          <p className="mt-5 text-5xl font-black">{wallet.usdc.toFixed(2)} USDC</p>
          <p className="font-semibold opacity-70">Released from redeemed vouchers</p>
          <p className="mt-4 font-bold">{state.vouchers.length} voucher{state.vouchers.length === 1 ? "" : "s"} in this wallet</p>
          {note && <p className="mt-4 rounded-2xl bg-(--butter) px-4 py-3 font-bold">{note}</p>}
          {error && <p role="alert" className="mt-4 rounded-2xl bg-(--pink) px-4 py-3 font-bold">{error}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={onCopy} className="kt-btn rounded-full bg-(--paper) px-5 py-3 font-extrabold">
              Copy contract
            </button>
            <button type="button" onClick={onConfirm} disabled={pending} className="kt-btn rounded-full bg-(--tang) px-5 py-3 font-extrabold disabled:opacity-70">
              {pending ? "Confirming…" : "Confirm passkey"}
            </button>
            <a href="/campaigns" className="kt-btn rounded-full bg-(--paper) px-5 py-3 font-extrabold">
              Browse drops
            </a>
            <button type="button" onClick={() => disconnectWallet()} className="rounded-full px-4 py-3 font-extrabold underline">
              Remove wallet
            </button>
          </div>
        </section>
      )}
    </Frame>
  );
}
