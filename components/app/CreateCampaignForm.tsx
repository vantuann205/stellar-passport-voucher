"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { bootLedger, createCampaign, rememberedWallet, subscribe, type DemoState } from "@/lib/store";
import { passkeyFailure, transferUsdcFromPasskey } from "@/lib/passkey";
import { signTransactionXdr } from "@/lib/stellar-wallet";
import { AppLink } from "@/components/AppLink";
import { Frame, PageTitle } from "./Frame";
import { FormSkeleton } from "./Skeleton";

const EMPTY = {
  project: "",
  name: "",
  summary: "",
  minScore: "20",
  voucherValue: "0.5",
  supply: "1",
};

export function CreateCampaignForm() {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState("");
  const [xlmUsd, setXlmUsd] = useState<number | null>(null);
  const [session, setSession] = useState<DemoState | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    fetch("/api/oracle")
      .then((response) => response.json() as Promise<{ xlmUsd?: number }>)
      .then((body) => {
        if (typeof body.xlmUsd === "number") setXlmUsd(body.xlmUsd);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    let on = true;
    const run = (first: boolean) => {
      void bootLedger().then((next) => {
        if (!on) return;
        setSession(next);
        if (first) setReady(true);
      });
    };
    run(true);
    return subscribe(() => run(false));
  }, []);

  function update(key: keyof typeof EMPTY, value: string | boolean) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNote("");
    const project = form.project.trim();
    const name = form.name.trim();
    const summary = form.summary.trim();
    const minScore = Number(form.minScore);
    const voucherValue = Number(form.voucherValue);
    const supply = Number(form.supply);

    if (project.length < 2) return setError("Project name needs at least 2 characters.");
    if (name.length < 3) return setError("Campaign name needs at least 3 characters.");
    if (summary.length < 12) return setError("Describe who the voucher is for.");
    if (!Number.isFinite(minScore) || minScore < 0 || minScore > 100) return setError("Passport score gate must be between 0 and 100.");
    if (!Number.isFinite(voucherValue) || voucherValue < 0.1 || voucherValue > 2) return setError("Voucher value must be between 0.1 and 2 USDC on testnet.");
    if (!Number.isInteger(supply) || supply < 1) return setError("Supply must be a whole number of at least 1.");

    const wallet = rememberedWallet();
    if (!wallet) return setError("Connect a wallet with enough USDC before publishing.");
    const budget = voucherValue * supply;
    if ((session?.wallet?.usdc ?? 0) + 0.0000001 < budget) {
      return setError(`This wallet has ${session?.wallet?.usdc ?? 0} USDC. This drop locks ${budget} USDC.`);
    }

    setPending(true);
    try {
      setNote("Deploying the Trustless Work escrow…");
      const started = await createCampaign({ project, name, summary, minScore, voucherValue, supply });
      if ("id" in started) {
        router.push(`/campaigns/${started.id}`);
        return;
      }
      if ("needFund" in started && started.needFund) {
        setNote("Sign once in MetaMask / Freighter to lock USDC from this wallet.");
        const signedFundXdr = await signTransactionXdr(started.unsignedXdr, wallet.contractId);
        const campaign = await createCampaign(
          { project, name, summary, minScore, voucherValue, supply },
          { draft: started.draft, signedFundXdr },
        );
        if ("id" in campaign) router.push(`/campaigns/${campaign.id}`);
        else throw new Error("The escrow fund was not confirmed.");
        return;
      }
      if ("needPay" in started && started.needPay) {
        if (!wallet.credentialId) throw new Error("Unlock the Hello wallet before locking USDC.");
        setNote("Windows Hello will sign sending this drop's USDC from the smart wallet.");
        await transferUsdcFromPasskey(wallet.credentialId, wallet.contractId, started.platform, started.amount);
        const campaign = await createCampaign(
          { project, name, summary, minScore, voucherValue, supply },
          { draft: started.draft, paid: true },
        );
        if ("id" in campaign) router.push(`/campaigns/${campaign.id}`);
        else throw new Error("The escrow fund was not confirmed.");
      }
    } catch (err) {
      setError(err instanceof Error ? passkeyFailure(err).message : "The campaign was not saved.");
      setPending(false);
      setNote("");
    }
  }

  const budget = Number(form.voucherValue) * Number(form.supply);
  const wallet = session?.wallet;
  const held = wallet?.usdc ?? 0;
  const short = wallet && Number.isFinite(budget) && held + 0.0000001 < budget;

  return (
    <Frame>
      <PageTitle
        kicker="Issuer"
        title="Lock the budget first."
        body="Publishing deploys a Trustless Work escrow, then spends USDC from the wallet you connected. If that wallet does not have the full budget, the drop is not created."
      />

      {!ready ? (
        <FormSkeleton />
      ) : !wallet ? (
        <div className="kt-sticker mt-8 max-w-xl rounded-[28px] bg-(--butter) p-6">
          <p className="text-lg font-bold">Connect Windows Hello or a Stellar wallet that already holds the USDC you want to lock.</p>
          <AppLink href="/wallet" className="kt-btn mt-4 inline-block rounded-full bg-(--ink) px-5 py-3 font-extrabold text-(--paper)">
            Open wallet
          </AppLink>
        </div>
      ) : (
      <form onSubmit={onSubmit} className="kt-sticker mt-10 grid max-w-2xl gap-4 rounded-[28px] bg-white p-6 sm:p-8">
        {wallet ? (
          <p className="rounded-2xl bg-(--lilac-soft) px-4 py-3 font-bold">
            Funding from {wallet.label}: {held} USDC
          </p>
        ) : null}
        <label className="grid gap-1.5 font-bold">
          Project
          <input className="kt-field" value={form.project} onChange={(e) => update("project", e.target.value)} placeholder="Soroban Sprint" />
        </label>
        <label className="grid gap-1.5 font-bold">
          Campaign name
          <input className="kt-field" value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="Hackathon grant" />
        </label>
        <label className="grid gap-1.5 font-bold">
          Who can claim
          <textarea className="kt-field min-h-24" value={form.summary} onChange={(e) => update("summary", e.target.value)} placeholder="10 USDC for builders with a hackathon badge." />
        </label>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="grid gap-1.5 font-bold">
            Min score
            <input className="kt-field" inputMode="numeric" value={form.minScore} onChange={(e) => update("minScore", e.target.value)} />
          </label>
          <label className="grid gap-1.5 font-bold">
            USDC each
            <input className="kt-field" inputMode="decimal" value={form.voucherValue} onChange={(e) => update("voucherValue", e.target.value)} />
          </label>
          <label className="grid gap-1.5 font-bold">
            Supply
            <input className="kt-field" inputMode="numeric" value={form.supply} onChange={(e) => update("supply", e.target.value)} />
          </label>
        </div>
        <div className="rounded-[22px] border-[2.5px] border-(--ink) bg-(--mint) px-5 py-4">
          <p className="text-sm font-extrabold tracking-[0.12em] uppercase">Locked on publish</p>
          <p className="kt-display mt-1 text-5xl leading-none">{Number.isFinite(budget) ? budget : 0} USDC</p>
          <p className="mt-2 font-semibold">{form.supply || 0} vouchers × {form.voucherValue || 0} USDC</p>
          {xlmUsd ? (
            <p className="mt-1 text-sm font-bold opacity-70">Reflector {xlmUsd.toFixed(4)} USD per XLM</p>
          ) : null}
          {short ? (
            <p className="mt-2 font-bold">Need {budget} USDC. This wallet only has {held}.</p>
          ) : null}
        </div>
        {note ? <p className="font-bold opacity-80">{note}</p> : null}
        {error && (
          <p role="alert" className="rounded-2xl bg-(--pink) px-4 py-3 font-bold">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending || !wallet || Boolean(short)} className="kt-btn rounded-full bg-(--tang) px-6 py-3 text-lg font-extrabold disabled:opacity-70">
          {pending ? "Locking USDC…" : "Lock USDC and publish"}
        </button>
      </form>
      )}
    </Frame>
  );
}
