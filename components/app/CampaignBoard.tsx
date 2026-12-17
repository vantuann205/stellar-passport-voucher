"use client";

import { useEffect, useState } from "react";
import { escrowTotals } from "@/lib/rules";
import { loadCampaigns, loadState, subscribe, type DemoState } from "@/lib/store";
import { AppLink } from "@/components/AppLink";
import { Frame, PageTitle } from "./Frame";

export function CampaignBoard() {
  const [state, setState] = useState<DemoState | null>(null);

  useEffect(() => {
    const refresh = () => {
      Promise.all([loadState(), loadCampaigns()])
        .then(([session, campaigns]) => setState({ ...session, campaigns }))
        .catch(() => setState({ wallet: null, passport: null, campaigns: [], vouchers: [] }));
    };
    refresh();
    return subscribe(refresh);
  }, []);

  return (
    <Frame>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <PageTitle
          kicker="Campaigns"
          title="Drops with money already locked."
          body="Each card is a Trustless Work escrow contract funded with testnet USDC. Claim opens a voucher. Redeem releases one milestone."
        />
        <AppLink href="/campaigns/new" className="kt-btn rounded-full bg-(--ink) px-6 py-3 font-extrabold text-(--paper)">
          Fund a campaign
        </AppLink>
      </div>

      {!state ? (
        <p className="kt-sticker mt-10 rounded-[24px] bg-(--lilac-soft) px-5 py-4 font-bold">Loading campaigns…</p>
      ) : state.campaigns.length === 0 ? (
        <p className="kt-sticker mt-10 rounded-[24px] bg-(--butter) px-5 py-6 text-lg font-bold">
          No campaigns yet. Fund one and the budget shows up here before anyone claims.
        </p>
      ) : (
        <ul className="mt-10 grid gap-5 md:grid-cols-2">
          {state.campaigns.map((campaign) => {
            const totals = escrowTotals(campaign.supply, campaign.redeemed, campaign.voucherValue);
            const left = campaign.supply - campaign.claimed;
            return (
              <li key={campaign.id} className="kt-sticker flex flex-col rounded-[28px] bg-white p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-extrabold tracking-[0.12em] uppercase opacity-60">{campaign.project}</p>
                    <h2 className="mt-1 text-2xl font-black">{campaign.name}</h2>
                  </div>
                  <span className="rounded-full border-2 border-(--ink) bg-(--mint) px-3 py-1 text-sm font-black">
                    {campaign.voucherValue} USDC
                  </span>
                </div>
                <p className="mt-3 font-medium opacity-80">{campaign.summary}</p>
                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-sm font-extrabold">
                    <span>{campaign.claimed} claimed</span>
                    <span>{left} left</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full border-2 border-(--ink) bg-(--paper)">
                    <div
                      className="h-full bg-(--tang)"
                      style={{ width: `${campaign.supply === 0 ? 0 : Math.min(100, (campaign.claimed / campaign.supply) * 100)}%` }}
                    />
                  </div>
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-sm font-bold">
                  <div className="rounded-2xl bg-(--lilac-soft) px-3 py-2">
                    <dt className="opacity-60">Left</dt>
                    <dd>{left}</dd>
                  </div>
                  <div className="rounded-2xl bg-(--butter) px-3 py-2">
                    <dt className="opacity-60">Locked</dt>
                    <dd>{campaign.locked}</dd>
                  </div>
                  <div className="rounded-2xl bg-(--mint-soft) px-3 py-2">
                    <dt className="opacity-60">Released</dt>
                    <dd>{totals.released}</dd>
                  </div>
                </dl>
                <p className="mt-4 text-sm font-semibold opacity-70">
                  Gate: {campaign.minScore}+ on-chain score
                  {campaign.xlmUsd ? ` · Reflector ${campaign.xlmUsd.toFixed(4)} USD/XLM` : ""}
                </p>
                <AppLink href={`/campaigns/${campaign.id}`} className="kt-btn mt-5 rounded-full bg-(--tang) px-5 py-3 text-center font-extrabold">
                  Check eligibility
                </AppLink>
              </li>
            );
          })}
        </ul>
      )}
    </Frame>
  );
}
