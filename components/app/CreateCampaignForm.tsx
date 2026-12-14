"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createCampaign } from "@/lib/store";
import { Frame, PageTitle } from "./Frame";

const EMPTY = {
  project: "",
  name: "",
  summary: "",
  minScore: "50",
  voucherValue: "10",
  supply: "20",
  requiresGithub: true,
  requiresBadge: "",
};

export function CreateCampaignForm() {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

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

    if (project.length < 2) return setError("Project name needs at least 2 characters.");
    if (name.length < 3) return setError("Campaign name needs at least 3 characters.");
    if (summary.length < 12) return setError("Describe who the voucher is for.");
    if (!Number.isFinite(minScore) || minScore < 0 || minScore > 100) return setError("Passport score gate must be between 0 and 100.");
    if (!Number.isFinite(voucherValue) || voucherValue < 1 || voucherValue > 500) return setError("Voucher value must be between 1 and 500 USDC.");
    if (!Number.isInteger(supply) || supply < 1 || supply > 500) return setError("Supply must be a whole number from 1 to 500.");

    setPending(true);
    try {
      const campaign = await createCampaign({
        project,
        name,
        summary,
        minScore,
        voucherValue,
        supply,
        requiresGithub: form.requiresGithub,
        requiresBadge: form.requiresBadge,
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
        body="The deposit is voucher value times supply. In this demo the escrow id is created locally, in the same shape Trustless Work uses."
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
        <label className="grid gap-1.5 font-bold">
          Required badge
          <input className="kt-field" value={form.requiresBadge} onChange={(e) => update("requiresBadge", e.target.value)} placeholder="Hackathon builder" />
        </label>
        <label className="flex items-center gap-3 font-bold">
          <input type="checkbox" checked={form.requiresGithub} onChange={(e) => update("requiresGithub", e.target.checked)} className="h-5 w-5 accent-(--ink)" />
          Require a verified GitHub profile
        </label>
        <div className="rounded-[22px] border-[2.5px] border-(--ink) bg-(--mint) px-5 py-4">
          <p className="text-sm font-extrabold tracking-[0.12em] uppercase">Locked on publish</p>
          <p className="kt-display mt-1 text-5xl leading-none">{Number.isFinite(budget) ? budget : 0} USDC</p>
          <p className="mt-2 font-semibold">{form.supply || 0} vouchers × {form.voucherValue || 0} USDC</p>
        </div>
        {error && (
          <p role="alert" className="rounded-2xl bg-(--pink) px-4 py-3 font-bold">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className="kt-btn rounded-full bg-(--tang) px-6 py-3 text-lg font-extrabold disabled:opacity-70">
          {pending ? "Depositing into escrow…" : "Deposit and publish"}
        </button>
      </form>
    </Frame>
  );
}
