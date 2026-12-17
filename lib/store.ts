"use client";

import type { Campaign } from "@/components/perks/data";
import type { DeployedWallet } from "@/lib/passkey";

export interface WalletState {
  label: string;
  mode: "passkey" | "stellar";
  contractId: string;
  credentialId?: string;
  creationTx?: string;
  network?: string;
  usdc: number;
}

export interface PassportState {
  handle: string;
  score: number;
  githubVerified: boolean;
  badges: string[];
  payments: number;
  ageDays: number;
  hasTrustline: boolean;
}

export interface Voucher {
  id: string;
  campaignId: string;
  status: "claimed" | "redeemed";
  claimedAt: string;
  redeemedAt?: string;
  releaseTx?: string;
}

export interface DemoState {
  wallet: WalletState | null;
  passport: PassportState | null;
  campaigns: Campaign[];
  vouchers: Voucher[];
}

const CONTRACT_KEY = "spv-wallet-contract";
const EVENT = "spv-ledger";

function rememberedContract() {
  return window.localStorage.getItem(CONTRACT_KEY);
}

async function readJson<T>(response: Response): Promise<T> {
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(body.error || "The ledger did not respond.");
  return body;
}

let inflight: Promise<DemoState> | null = null;
let snapshot: { at: number; key: string; state: DemoState } | null = null;

export async function loadState(): Promise<DemoState> {
  const contractId = rememberedContract();
  const key = contractId || "";
  if (snapshot && snapshot.key === key && Date.now() - snapshot.at < 2500) return snapshot.state;
  if (inflight) return inflight;
  inflight = (async () => {
    const url = contractId ? `/api/session?contractId=${encodeURIComponent(contractId)}` : "/api/session";
    const state = await readJson<DemoState>(await fetch(url, { cache: "no-store" }));
    if (contractId && !state.wallet) window.localStorage.removeItem(CONTRACT_KEY);
    snapshot = { at: Date.now(), key: rememberedContract() || "", state };
    return state;
  })();
  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

function notify() {
  snapshot = null;
  window.dispatchEvent(new Event(EVENT));
}

export function subscribe(listener: () => void) {
  const onStore = () => listener();
  const onStorage = (event: StorageEvent) => {
    if (event.key === CONTRACT_KEY) listener();
  };
  window.addEventListener(EVENT, onStore);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onStore);
    window.removeEventListener("storage", onStorage);
  };
}

export async function connectExternalWallet(session: { label: string; address: string }) {
  await readJson(await fetch("/api/wallets/stellar", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(session),
  }));
  window.localStorage.setItem(CONTRACT_KEY, session.address);
  notify();
}

export async function connectWallet(session: DeployedWallet) {
  await readJson(await fetch("/api/wallets", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(session),
  }));
  window.localStorage.setItem(CONTRACT_KEY, session.contractId);
  notify();
}

export function disconnectWallet() {
  window.localStorage.removeItem(CONTRACT_KEY);
  notify();
}

export interface NewCampaignInput {
  project: string;
  name: string;
  summary: string;
  minScore: number;
  voucherValue: number;
  supply: number;
}

export async function createCampaign(input: NewCampaignInput): Promise<Campaign> {
  const campaign = await readJson<Campaign>(await fetch("/api/campaigns", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  }));
  notify();
  return campaign;
}

export type ClaimResult = { ok: true; voucher: Voucher } | { ok: false; error: string };

export async function claimVoucher(campaignId: string, signature?: string): Promise<ClaimResult> {
  const contractId = rememberedContract();
  if (!contractId) return { ok: false, error: "Connect a wallet before claiming." };
  const response = await fetch("/api/claims", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ contractId, campaignId, signature }),
  });
  const body = (await response.json()) as ClaimResult & { error?: string };
  if (!response.ok || !body.ok) return { ok: false, error: body.error || "The claim was rejected." };
  notify();
  return body;
}

export type FaucetResult = { ok: true; usdc: number; txHash: string; note: string } | { ok: false; error: string };

export async function dripFaucet(): Promise<FaucetResult> {
  const contractId = rememberedContract();
  if (!contractId) return { ok: false, error: "Connect a wallet before using the faucet." };
  const response = await fetch("/api/faucet", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ contractId }),
  });
  const body = (await response.json()) as FaucetResult & { error?: string; note?: string; txHash?: string; usdc?: number };
  if (!response.ok || !body.ok) return { ok: false, error: body.error || "The faucet did not send funds." };
  notify();
  return { ok: true, usdc: body.usdc ?? 0, txHash: body.txHash ?? "", note: body.note ?? "Testnet funds sent." };
}

export type RedeemResult = { ok: true; amount: number; txHash: string } | { ok: false; error: string };

export async function redeemVoucher(voucherId: string, signature?: string): Promise<RedeemResult> {
  const contractId = rememberedContract();
  if (!contractId) return { ok: false, error: "Connect a wallet before redeeming." };
  const response = await fetch("/api/redeems", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ contractId, voucherId, signature }),
  });
  const body = (await response.json()) as RedeemResult & { error?: string };
  if (!response.ok || !body.ok) return { ok: false, error: body.error || "The redeem was rejected." };
  notify();
  return body;
}
