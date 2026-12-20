"use client";

import { useEffect, useState } from "react";
import { passkeyFailure, unlockSmartWallet } from "@/lib/passkey";
import { signWalletAction } from "@/lib/stellar-wallet";
import { loadCampaigns, loadState, rememberedCampaigns, redeemVoucher, subscribe, type DemoState } from "@/lib/store";
import { AppLink } from "@/components/AppLink";
import { Frame, PageTitle } from "./Frame";

export function RedeemPanel() {
  const [state, setState] = useState<DemoState | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [lastTx, setLastTx] = useState("");

  useEffect(() => {
    const empty: DemoState = { wallet: null, passport: null, campaigns: [], vouchers: [] };
    const cached = rememberedCampaigns();
    if (cached.length) setState({ ...empty, campaigns: cached });
    const refresh = () => {
      void loadCampaigns()
        .then((campaigns) => setState((prev) => ({ ...(prev ?? empty), campaigns })))
        .catch(() => undefined);
      void loadState()
        .then((session) => setState((prev) => ({ ...session, campaigns: prev?.campaigns?.length ? prev.campaigns : session.campaigns })))
        .catch(() => setState((prev) => prev ?? empty));
    };
    refresh();
    return subscribe(refresh);
  }, []);

  async function onRedeem(voucherId: string) {
    const wallet = state?.wallet;
    const passkey = wallet?.mode === "passkey" && wallet.credentialId && wallet.creationTx;
    const stellar = wallet?.mode === "stellar";
    if (!wallet || (!passkey && !stellar)) return;
    setError("");
    setNote("");
    setPendingId(voucherId);
    try {
      let signature: string | undefined;
      if (passkey && wallet.credentialId) await unlockSmartWallet(wallet.credentialId, wallet.contractId);
      if (stellar) signature = await signWalletAction("redeem", voucherId, wallet.contractId);
      const result = await redeemVoucher(voucherId, signature);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setNote(`${result.amount} USDC paid on-chain into this wallet.`);
      if (result.txHash) setLastTx(result.txHash);
    } catch (err) {
      setError(passkeyFailure(err).message);
    } finally {
      setPendingId(null);
    }
  }

  const vouchers = state?.vouchers ?? [];

  return (
    <Frame>
      <PageTitle
        kicker="Redeem"
        title="Use it once. Then it pays."
        body="Unlock Passkey Kit or sign with a Stellar wallet. Redeem releases Trustless Work, then sends that voucher's USDC into the wallet you claimed with."
      />

      {!state ? (
        <p className="mt-8 font-bold">Loading vouchers…</p>
      ) : !state.wallet ? (
        <div className="kt-sticker mt-8 max-w-xl rounded-[28px] bg-(--butter) p-6">
          <p className="text-lg font-bold">Connect Windows Hello or a Stellar wallet before redeeming.</p>
          <AppLink href="/wallet" className="kt-btn mt-4 inline-block rounded-full bg-(--ink) px-5 py-3 font-extrabold text-(--paper)">
            Open wallet
          </AppLink>
        </div>
      ) : vouchers.length === 0 ? (
        <div className="kt-sticker mt-8 max-w-xl rounded-[28px] bg-white p-6">
          <p className="text-lg font-bold">This wallet has no vouchers yet.</p>
          <AppLink href="/campaigns" className="kt-btn mt-4 inline-block rounded-full bg-(--tang) px-5 py-3 font-extrabold">
            Find a drop
          </AppLink>
        </div>
      ) : (
        <ul className="mt-8 grid gap-4">
          {note && (
            <li className="rounded-2xl bg-(--mint) px-4 py-3 font-bold">
              {note}
              {lastTx && (
                <a className="mt-2 block break-all text-sm font-extrabold underline" href={`https://stellar.expert/explorer/testnet/tx/${lastTx}`}>
                  Open the payment on stellar.expert
                </a>
              )}
            </li>
          )}
          {error && <li role="alert" className="rounded-2xl bg-(--pink) px-4 py-3 font-bold">{error}</li>}
          {vouchers.map((voucher) => {
            const campaign = state.campaigns.find((item) => item.id === voucher.campaignId);
            const used = voucher.status === "redeemed";
            return (
              <li key={voucher.id} className={`kt-sticker flex flex-wrap items-center justify-between gap-4 rounded-[28px] p-5 ${used ? "bg-(--paper)" : "bg-white"}`}>
                <div>
                  <p className="text-sm font-extrabold tracking-[0.12em] uppercase opacity-60">{campaign?.project ?? "Campaign"}</p>
                  <h2 className="text-2xl font-black">{campaign?.name ?? "Voucher"}</h2>
                  <p className="mt-2">
                    <span className={`rounded-full border-2 border-(--ink) px-3 py-1 text-sm font-black ${used ? "bg-(--paper)" : "bg-(--mint)"}`}>
                      {used ? "Used" : "Ready"}
                    </span>
                    <span className="ml-2 font-extrabold">{campaign?.voucherValue ?? 0} USDC</span>
                  </p>
                  {voucher.releaseTx && (
                    <a className="mt-2 inline-block text-sm font-extrabold underline" href={`https://stellar.expert/explorer/testnet/tx/${voucher.releaseTx}`}>
                      Payment on stellar.expert
                    </a>
                  )}
                </div>
                <button
                  type="button"
                  disabled={used || pendingId === voucher.id}
                  onClick={() => onRedeem(voucher.id)}
                  className="kt-btn rounded-full bg-(--tang) px-5 py-3 font-extrabold disabled:opacity-50"
                >
                  {used ? "Already used" : pendingId === voucher.id ? "Waiting for the wallet…" : "Redeem"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Frame>
  );
}
