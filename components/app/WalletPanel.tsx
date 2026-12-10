"use client";

import { useEffect, useState } from "react";
import { confirmPasskey, createPasskeySession } from "@/lib/passkey";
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
      const session = await createPasskeySession();
      await connectWallet(session);
      setNote(
        session.mode === "passkey"
          ? "Passkey created. This browser can sign claim and redeem without a seed phrase."
          : "This device did not finish a platform passkey, so a demo passkey wallet was opened instead. Claim and redeem still run.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "The passkey prompt failed. Try again, or use the demo wallet.");
    } finally {
      setPending(false);
    }
  }

  async function onConfirm() {
    if (!state?.wallet) return;
    setPending(true);
    setError("");
    const mode = await confirmPasskey(state.wallet.credentialId);
    setPending(false);
    setNote(mode === "passkey" ? "Passkey confirmed." : "Demo confirmation accepted for this browser.");
  }

  const wallet = state?.wallet;

  return (
    <Frame>
      <PageTitle
        kicker="Passkey Kit"
        title="A wallet from one tap."
        body="Face ID, fingerprint, or a device PIN creates the smart wallet. No extension and no 12-word phrase. Fees on claim and redeem are sponsored."
      />

      {!state ? (
        <p className="mt-8 font-bold">Opening the wallet…</p>
      ) : !wallet ? (
        <div className="kt-sticker mt-8 max-w-xl rounded-[28px] bg-white p-6">
          <p className="font-medium">No wallet in this browser yet. Create one, then claim a drop.</p>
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
              {wallet.mode === "passkey" ? "Platform passkey" : "Demo passkey"}
            </span>
          </div>
          <p className="mt-3 text-sm font-bold break-all opacity-70">{wallet.contractId}</p>
          <p className="mt-5 text-5xl font-black">{wallet.usdc.toFixed(2)} USDC</p>
          <p className="font-semibold opacity-70">Released from redeemed vouchers</p>
          <p className="mt-4 font-bold">{state.vouchers.length} voucher{state.vouchers.length === 1 ? "" : "s"} in this wallet</p>
          {note && <p className="mt-4 rounded-2xl bg-(--butter) px-4 py-3 font-bold">{note}</p>}
          {error && <p role="alert" className="mt-4 rounded-2xl bg-(--pink) px-4 py-3 font-bold">{error}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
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
