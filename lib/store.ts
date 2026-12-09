"use client";

import { SEED_CAMPAIGNS, type Campaign } from "@/components/perks/data";
import { stellarContractId, type PasskeySession } from "@/lib/passkey";

export interface WalletState {
  label: string;
  mode: "passkey" | "demo";
  contractId: string;
  credentialId?: string;
  usdc: number;
}

export interface Voucher {
  id: string;
  campaignId: string;
  status: "claimed" | "redeemed";
  claimedAt: string;
  redeemedAt?: string;
}

export interface DemoState {
  wallet: WalletState | null;
  campaigns: Campaign[];
  vouchers: Voucher[];
}

const KEY = "passport-perks-demo-v1";
const EVENT = "passport-perks-store";

function seed(): DemoState {
  return {
    wallet: null,
    campaigns: SEED_CAMPAIGNS.map((campaign) => ({ ...campaign })),
    vouchers: [],
  };
}

export function loadState(): DemoState {
  if (typeof window === "undefined") return seed();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return seed();
    const parsed = JSON.parse(raw) as DemoState;
    if (!parsed || !Array.isArray(parsed.campaigns) || !Array.isArray(parsed.vouchers)) return seed();
    return parsed;
  } catch {
    return seed();
  }
}

export function saveState(state: DemoState) {
  window.localStorage.setItem(KEY, JSON.stringify(state));
  window.dispatchEvent(new Event(EVENT));
}

export function subscribe(listener: () => void) {
  const onStore = () => listener();
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) listener();
  };
  window.addEventListener(EVENT, onStore);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onStore);
    window.removeEventListener("storage", onStorage);
  };
}

export function connectWallet(session: PasskeySession) {
  const state = loadState();
  state.wallet = {
    label: session.label,
    mode: session.mode,
    contractId: session.contractId,
    credentialId: session.credentialId,
    usdc: state.wallet?.usdc ?? 0,
  };
  saveState(state);
  return state;
}

export function disconnectWallet() {
  const state = loadState();
  state.wallet = null;
  state.vouchers = [];
  saveState(state);
}

function slug(value: string) {
  const base = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 32);
  return `${base || "campaign"}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface NewCampaignInput {
  project: string;
  name: string;
  summary: string;
  minScore: number;
  voucherValue: number;
  supply: number;
  requiresGithub: boolean;
  requiresBadge: string;
}

export function createCampaign(input: NewCampaignInput): Campaign {
  const state = loadState();
  const campaign: Campaign = {
    id: slug(input.name),
    project: input.project.trim(),
    name: input.name.trim(),
    summary: input.summary.trim(),
    minScore: input.minScore,
    requiresGithub: input.requiresGithub,
    requiresBadge: input.requiresBadge.trim() || null,
    voucherValue: input.voucherValue,
    supply: input.supply,
    claimed: 0,
    redeemed: 0,
    escrowId: stellarContractId(),
    asset: "USDC",
  };
  state.campaigns = [campaign, ...state.campaigns];
  saveState(state);
  return campaign;
}

export type ClaimResult = { ok: true; voucher: Voucher } | { ok: false; error: string };

export function claimVoucher(campaignId: string): ClaimResult {
  const state = loadState();
  if (!state.wallet) return { ok: false, error: "Create a passkey wallet before claiming." };
  const campaign = state.campaigns.find((item) => item.id === campaignId);
  if (!campaign) return { ok: false, error: "That campaign is not in this browser." };
  if (campaign.claimed >= campaign.supply) return { ok: false, error: "Every voucher in this drop is already claimed." };
  if (state.vouchers.some((voucher) => voucher.campaignId === campaignId)) {
    return { ok: false, error: "This wallet already holds a voucher from that campaign." };
  }
  const voucher: Voucher = {
    id: `v-${campaignId}-${Date.now()}`,
    campaignId,
    status: "claimed",
    claimedAt: new Date().toISOString(),
  };
  campaign.claimed += 1;
  state.vouchers = [voucher, ...state.vouchers];
  saveState(state);
  return { ok: true, voucher };
}

export type RedeemResult = { ok: true; amount: number } | { ok: false; error: string };

export function redeemVoucher(voucherId: string): RedeemResult {
  const state = loadState();
  if (!state.wallet) return { ok: false, error: "The passkey wallet is missing." };
  const voucher = state.vouchers.find((item) => item.id === voucherId);
  if (!voucher) return { ok: false, error: "That voucher is not in this wallet." };
  if (voucher.status === "redeemed") return { ok: false, error: "This voucher is already used." };
  const campaign = state.campaigns.find((item) => item.id === voucher.campaignId);
  if (!campaign) return { ok: false, error: "The campaign escrow is missing." };
  voucher.status = "redeemed";
  voucher.redeemedAt = new Date().toISOString();
  campaign.redeemed += 1;
  state.wallet.usdc = Math.round((state.wallet.usdc + campaign.voucherValue) * 100) / 100;
  saveState(state);
  return { ok: true, amount: campaign.voucherValue };
}
