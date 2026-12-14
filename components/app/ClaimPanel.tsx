"use client";

import { useEffect, useState } from "react";
import { BUILDER_PASSPORT, FRESH_PASSPORT } from "@/components/perks/data";
import { unlockSmartWallet } from "@/lib/passkey";
import { checkEligibility, escrowTotals, type PassportProfile } from "@/lib/rules";
import { claimVoucher, loadState, subscribe, type DemoState } from "@/lib/store";
import { Frame, PageTitle } from "./Frame";

export function ClaimPanel({ campaignId }: { campaignId: string }) {
  const [state, setState] = useState<DemoState | null>(null);
  const [passport, setPassport] = useState<PassportProfile>(BUILDER_PASSPORT);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const refresh = () => {
      loadState().then(setState).catch(() => setState({ wallet: null, campaigns: [], vouchers: [] }));
    };
    refresh();
    return subscribe(refresh);
  }, []);

  const campaign = state?.campaigns.find((item) => item.id === campaignId);
  const eligibility = campaign ? checkEligibility(passport, campaign) : null;
  const held = state?.vouchers.find((voucher) => voucher.campaignId === campaignId);

  async function onClaim() {
    if (!campaign || !eligibility) return;
    setError("");
    setMessage("");
    if (!state?.wallet?.credentialId || !state.wallet.creationTx) {
      setError("Create a passkey wallet first.");
      return;
    }
    if (!eligibility.ok) {
      setError(eligibility.reasons.join(" "));
      return;
    }
    setPending(true);
    try {
      await unlockSmartWallet(state.wallet.credentialId, state.wallet.contractId);
      const result = await claimVoucher(campaign.id, passport.handle);
      if (!result.ok) setError(result.error);
      else setMessage("Voucher claimed into the passkey wallet. Escrow stays locked until redeem.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The passkey prompt failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Frame>
      {!state ? (
        <p className="font-bold">Checking the campaign…</p>
      ) : !campaign || !eligibility ? (
        <div className="kt-sticker max-w-xl rounded-[28px] bg-(--pink) p-6">
          <h1 className="kt-display text-4xl">Campaign not found</h1>
          <p className="mt-3 font-medium">That drop is not in the ledger. Open the campaign list or fund a new one.</p>
          <a href="/campaigns" className="kt-btn mt-5 inline-block rounded-full bg-(--ink) px-5 py-3 font-extrabold text-(--paper)">
            Back to campaigns
          </a>
        </div>
      ) : (
        <>
          <PageTitle kicker={campaign.project} title={campaign.name} body={campaign.summary} />
          <div className="mt-8 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
            <section className="kt-sticker rounded-[28px] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-black">Passport check</h2>
                <button
                  type="button"
                  onClick={() => setPassport((current) => (current.handle === BUILDER_PASSPORT.handle ? FRESH_PASSPORT : BUILDER_PASSPORT))}
                  className="rounded-full border-2 border-(--ink) bg-(--butter) px-3 py-1.5 text-sm font-extrabold"
                >
                  {passport.handle === BUILDER_PASSPORT.handle ? "Preview a fresh wallet" : "Use the demo builder"}
                </button>
              </div>
              <dl className="mt-4 grid gap-2 text-sm font-bold sm:grid-cols-3">
                <div className="rounded-2xl bg-(--lilac-soft) px-3 py-2">
                  <dt className="opacity-60">Handle</dt>
                  <dd>{passport.handle}</dd>
                </div>
                <div className="rounded-2xl bg-(--mint-soft) px-3 py-2">
                  <dt className="opacity-60">Score</dt>
                  <dd>{passport.score}</dd>
                </div>
                <div className="rounded-2xl bg-(--butter) px-3 py-2">
                  <dt className="opacity-60">GitHub</dt>
                  <dd>{passport.githubVerified ? "Verified" : "Missing"}</dd>
                </div>
              </dl>
              <p className="mt-4 text-sm font-semibold">
                Badges: {passport.badges.length ? passport.badges.join(", ") : "none"}
              </p>
              <ul className="mt-4 flex flex-wrap gap-2">
                <li className={`rounded-full border-2 border-(--ink) px-3 py-1 text-sm font-extrabold ${passport.score >= campaign.minScore ? "bg-(--mint)" : "bg-(--pink)"}`}>
                  {passport.score}/{campaign.minScore} score
                </li>
                {campaign.requiresGithub && (
                  <li className={`rounded-full border-2 border-(--ink) px-3 py-1 text-sm font-extrabold ${passport.githubVerified ? "bg-(--mint)" : "bg-(--pink)"}`}>
                    {passport.githubVerified ? "GitHub verified" : "GitHub missing"}
                  </li>
                )}
                {campaign.requiresBadge && (
                  <li className={`rounded-full border-2 border-(--ink) px-3 py-1 text-sm font-extrabold ${passport.badges.includes(campaign.requiresBadge) ? "bg-(--mint)" : "bg-(--pink)"}`}>
                    {campaign.requiresBadge}
                  </li>
                )}
              </ul>
              <ul className="mt-4 space-y-2">
                {eligibility.ok ? (
                  <li className="rounded-2xl bg-(--mint) px-4 py-3 font-extrabold">Eligible. This profile can claim one voucher.</li>
                ) : (
                  eligibility.reasons.map((reason) => (
                    <li key={reason} className="rounded-2xl bg-(--pink) px-4 py-3 font-bold">
                      {reason}
                    </li>
                  ))
                )}
              </ul>
              {error && <p role="alert" className="mt-4 rounded-2xl bg-(--pink) px-4 py-3 font-bold">{error}</p>}
              {message && <p className="mt-4 rounded-2xl bg-(--mint) px-4 py-3 font-bold">{message}</p>}
              <div className="mt-5 flex flex-wrap gap-3">
                {!state.wallet ? (
                  <a href="/wallet" className="kt-btn rounded-full bg-(--ink) px-5 py-3 font-extrabold text-(--paper)">
                    Create passkey first
                  </a>
                ) : held ? (
                  <a href="/redeem" className="kt-btn rounded-full bg-(--tang) px-5 py-3 font-extrabold">
                    {held.status === "redeemed" ? "Already used" : "Redeem this voucher"}
                  </a>
                ) : (
                  <button type="button" onClick={onClaim} disabled={pending || !eligibility.ok} className="kt-btn rounded-full bg-(--tang) px-5 py-3 font-extrabold disabled:opacity-60">
                    {pending ? "Signing with passkey…" : "Claim voucher"}
                  </button>
                )}
              </div>
            </section>
            <aside className="kt-sticker rounded-[28px] bg-(--lilac-soft) p-6">
              <h2 className="text-xl font-black">Escrow</h2>
              <p className="mt-2 break-all text-sm font-bold opacity-70">{campaign.escrowId}</p>
              <p className="mt-4 text-4xl font-black">
                {escrowTotals(campaign.supply, campaign.redeemed, campaign.voucherValue).locked} USDC
              </p>
              <p className="font-semibold opacity-70">still locked · {campaign.supply - campaign.claimed} vouchers unclaimed</p>
            </aside>
          </div>
        </>
      )}
    </Frame>
  );
}
