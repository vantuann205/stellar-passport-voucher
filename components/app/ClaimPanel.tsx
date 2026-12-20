"use client";

import { useEffect, useState } from "react";
import { passkeyFailure, unlockSmartWallet } from "@/lib/passkey";
import { signWalletAction } from "@/lib/stellar-wallet";
import { claimVoucher, loadCampaigns, loadLiveState, loadState, rememberedCampaigns, subscribe, type DemoState } from "@/lib/store";
import { AppLink } from "@/components/AppLink";
import { Frame, PageTitle } from "./Frame";

export function ClaimPanel({ campaignId }: { campaignId: string }) {
  const [state, setState] = useState<DemoState | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const empty: DemoState = { wallet: null, passport: null, campaigns: [], vouchers: [] };
    const cached = rememberedCampaigns();
    if (cached.length) setState({ ...empty, campaigns: cached });
    const refresh = () => {
      void loadCampaigns()
        .then((campaigns) => setState((prev) => ({ ...(prev ?? empty), campaigns })))
        .catch(() => undefined);
      void loadState()
        .then((session) => {
          setState((prev) => ({ ...session, campaigns: prev?.campaigns?.length ? prev.campaigns : session.campaigns }));
          void loadLiveState()
            .then((live) => setState((prev) => ({ ...live, campaigns: prev?.campaigns?.length ? prev.campaigns : live.campaigns })))
            .catch(() => undefined);
        })
        .catch(() => setState((prev) => prev ?? empty));
    };
    refresh();
    return subscribe(refresh);
  }, []);

  const campaign = state?.campaigns.find((item) => item.id === campaignId);
  const passport = state?.passport ?? null;
  const eligible = Boolean(campaign && passport && passport.score >= campaign.minScore);
  const held = state?.vouchers.find((voucher) => voucher.campaignId === campaignId);

  async function onClaim() {
    if (!campaign) return;
    setError("");
    setMessage("");
    const wallet = state?.wallet;
    const passkey = wallet?.mode === "passkey" && wallet.credentialId && wallet.creationTx;
    const stellar = wallet?.mode === "stellar";
    if (!wallet || (!passkey && !stellar)) {
      setError("Connect Windows Hello or a Stellar wallet first.");
      return;
    }
    if (!eligible) {
      setError(passport ? `On-chain score ${passport.score} is below ${campaign.minScore}.` : "This account has no testnet history yet.");
      return;
    }
    setPending(true);
    try {
      let signature: string | undefined;
      if (passkey && wallet.credentialId) await unlockSmartWallet(wallet.credentialId, wallet.contractId);
      if (stellar) signature = await signWalletAction("claim", campaign.id, wallet.contractId);
      const result = await claimVoucher(campaign.id, signature);
      if (!result.ok) setError(result.error);
      else setMessage("Voucher claimed. Escrow stays locked until redeem.");
    } catch (err) {
      setError(passkeyFailure(err).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <Frame>
      {!state ? (
        <p className="font-bold">Checking the campaign…</p>
      ) : !campaign ? (
        <div className="kt-sticker max-w-xl rounded-[28px] bg-(--pink) p-6">
          <h1 className="kt-display text-4xl">Campaign not found</h1>
          <p className="mt-3 font-medium">That drop is not in the ledger. Open the campaign list or fund a new one.</p>
          <AppLink href="/campaigns" className="kt-btn mt-5 inline-block rounded-full bg-(--ink) px-5 py-3 font-extrabold text-(--paper)">
            Back to campaigns
          </AppLink>
        </div>
      ) : (
        <>
          <PageTitle kicker={campaign.project} title={campaign.name} body={campaign.summary} />
          <div className="mt-8 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
            <section className="kt-sticker rounded-[28px] bg-white p-6">
              <h2 className="text-xl font-black">On-chain score</h2>
              {passport ? (
                <dl className="mt-4 grid gap-2 text-sm font-bold sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-2xl bg-(--lilac-soft) px-3 py-2">
                    <dt className="opacity-60">Account</dt>
                    <dd>{passport.handle}</dd>
                  </div>
                  <div className="rounded-2xl bg-(--mint-soft) px-3 py-2">
                    <dt className="opacity-60">Score</dt>
                    <dd>{passport.score} / 100</dd>
                  </div>
                  <div className="rounded-2xl bg-(--paper) px-3 py-2">
                    <dt className="opacity-60">Gate</dt>
                    <dd>{campaign.minScore}+</dd>
                  </div>
                  <div className="rounded-2xl bg-(--butter) px-3 py-2">
                    <dt className="opacity-60">Payments</dt>
                    <dd>{passport.payments}</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-4 rounded-2xl bg-(--pink) px-4 py-3 font-bold">Connect Windows Hello or a Stellar wallet. Passkey Kit wallets use a deployed-contract score. G accounts are scored from Horizon.</p>
              )}
              <ul className="mt-4 space-y-2">
                {eligible ? (
                  <li className="rounded-2xl bg-(--mint) px-4 py-3 font-extrabold">Eligible. This account can claim one voucher.</li>
                ) : (
                  <li className="rounded-2xl bg-(--pink) px-4 py-3 font-bold">
                    {passport ? `Score ${passport.score} is below ${campaign.minScore}.` : "No testnet account is connected."}
                  </li>
                )}
              </ul>
              {error && <p role="alert" className="mt-4 rounded-2xl bg-(--pink) px-4 py-3 font-bold">{error}</p>}
              {message && <p className="mt-4 rounded-2xl bg-(--mint) px-4 py-3 font-bold">{message}</p>}
              <div className="mt-5 flex flex-wrap gap-3">
                {!state.wallet || (state.wallet.mode !== "stellar" && !(state.wallet.mode === "passkey" && state.wallet.creationTx)) ? (
                  <AppLink href="/wallet" className="kt-btn rounded-full bg-(--ink) px-5 py-3 font-extrabold text-(--paper)">
                    Connect a wallet
                  </AppLink>
                ) : held ? (
                  <AppLink href="/redeem" className="kt-btn rounded-full bg-(--tang) px-5 py-3 font-extrabold">
                    {held.status === "redeemed" ? "Already used" : "Redeem this voucher"}
                  </AppLink>
                ) : (
                  <button type="button" onClick={onClaim} disabled={pending || !eligible} className="kt-btn rounded-full bg-(--tang) px-5 py-3 font-extrabold disabled:opacity-60">
                    {pending ? "Waiting for the wallet…" : "Claim voucher"}
                  </button>
                )}
              </div>
            </section>
            <aside className="kt-sticker rounded-[28px] bg-(--lilac-soft) p-6">
              <h2 className="text-xl font-black">Escrow</h2>
              <p className="mt-2 break-all text-sm font-bold opacity-70">{campaign.escrowId}</p>
              <a className="mt-2 inline-block text-sm font-extrabold underline" href={`https://stellar.expert/explorer/testnet/${campaign.escrowId.startsWith("C") ? "contract" : "account"}/${campaign.escrowId}`}>
                View on stellar.expert
              </a>
              <p className="mt-4 text-4xl font-black">{campaign.locked} USDC</p>
              <p className="font-semibold opacity-70">in the Trustless Work escrow · {campaign.supply - campaign.claimed} vouchers unclaimed</p>
              {campaign.xlmUsd ? (
                <p className="mt-2 text-sm font-bold opacity-70">Reflector XLM/USD {campaign.xlmUsd.toFixed(4)}</p>
              ) : null}
            </aside>
          </div>
        </>
      )}
    </Frame>
  );
}
