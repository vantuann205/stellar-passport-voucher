"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createCampaign } from "@/lib/store";
import { Frame, PageTitle } from "./Frame";

const EMPTY = {
  project: "",
  name: "",
  summary: "",
  minScore: "20",
  voucherValue: "0.5",
  supply: "1",
  receiver: "",
};

export function CreateCampaignForm() {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [xlmUsd, setXlmUsd] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/oracle")
      .then((response) => response.json() as Promise<{ xlmUsd?: number }>)
      .then((body) => {
        if (typeof body.xlmUsd === "number") setXlmUsd(body.xlmUsd);
      })
      .catch(() => undefined);
  }, []);

  function update(key: keyof typeof EMPTY, value: string | boolean) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const project = form.project.trim();
    const name = form.name.trim();
    const summary = form.summary.trim();
    const minScore = Number(form.minScore);
    const voucherValue = Number(form.voucherValue);
    const supply = Number(form.supply);
    const receiver = form.receiver.trim();

    if (project.length < 2) return setError("Project name needs at least 2 characters.");
    if (name.length < 3) return setError("Campaign name needs at least 3 characters.");
    if (summary.length < 12) return setError("Describe who the voucher is for.");
    if (!Number.isFinite(minScore) || minScore < 0 || minScore > 100) return setError("Passport score gate must be between 0 and 100.");
    if (!Number.isFinite(voucherValue) || voucherValue < 0.1 || voucherValue > 2) return setError("Voucher value must be between 0.1 and 2 USDC on testnet.");
    if (!Number.isInteger(supply) || supply < 1 || supply > 5) return setError("Supply must be a whole number from 1 to 5.");
    if (!/^G[A-Z2-7]{55}$/.test(receiver)) return setError("Payout must be a 56-character Stellar G account.");

    setPending(true);
    try {
      const campaign = await createCampaign({
        project,
        name,
        summary,
        minScore,
        voucherValue,
        supply,
        receiver,
      });
      router.push(`/campaigns/${campaign.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The campaign was not saved.");
      setPending(false);
    }
  }

  const budget = Number(form.voucherValue) * Number(form.supply);

  return (
    <Frame>
      <PageTitle
        kicker="Issuer"
        title="Lock the budget first."
        body="Publishing reads Reflector for XLM/USD, swaps testnet XLM for USDC, and deploys a Trustless Work escrow contract."
      />

      <form onSubmit={onSubmit} className="kt-sticker mt-10 grid max-w-2xl gap-4 rounded-[28px] bg-white p-6 sm:p-8">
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
        <label className="grid gap-1.5 font-bold">
          Payout G account
          <input className="kt-field" value={form.receiver} onChange={(e) => update("receiver", e.target.value)} placeholder="G..." />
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
        </div>
        {error && (
          <p role="alert" className="rounded-2xl bg-(--pink) px-4 py-3 font-bold">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className="kt-btn rounded-full bg-(--tang) px-6 py-3 text-lg font-extrabold disabled:opacity-70">
          {pending ? "Deploying Trustless Work escrow…" : "Lock USDC and publish"}
        </button>
      </form>
    </Frame>
  );
}
