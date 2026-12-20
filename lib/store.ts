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
const WALLET_KEY = "spv-wallet";
const CAMPAIGNS_KEY = "spv-campaigns";
const EVENT = "spv-ledger";

export function rememberedWallet(): WalletState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(WALLET_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WalletState;
      if (parsed.contractId) return { ...parsed, usdc: Number(parsed.usdc) || 0 };
    }
  } catch {
    /* ignore */
  }
  const contractId = window.localStorage.getItem(CONTRACT_KEY);
  if (!contractId) return null;
  return {
    label: "Wallet",
    mode: contractId.startsWith("C") ? "passkey" : "stellar",
    contractId,
    usdc: 0,
  };
}

function rememberedContract() {
  return rememberedWallet()?.contractId ?? window.localStorage.getItem(CONTRACT_KEY);
}

function persistWallet(wallet: WalletState) {
  window.localStorage.setItem(CONTRACT_KEY, wallet.contractId);
  window.localStorage.setItem(WALLET_KEY, JSON.stringify({ ...wallet, usdc: wallet.usdc || 0 }));
}

async function readJson<T>(response: Response): Promise<T> {
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(body.error || "The ledger did not respond.");
  return body;
}

let inflight: Promise<DemoState> | null = null;
let inflightKey = "";
let snapshot: { at: number; key: string; state: DemoState } | null = null;

export async function loadState(): Promise<DemoState> {
  const contractId = rememberedContract();
  const key = contractId || "";
  if (snapshot && snapshot.key === key && Date.now() - snapshot.at < 2500) return snapshot.state;
  if (inflight && inflightKey === key) return inflight;
  inflightKey = key;
  inflight = (async () => {
    const url = contractId
      ? `/api/session?contractId=${encodeURIComponent(contractId)}`
      : "/api/session";
    const state = await readJson<DemoState>(await fetch(url, { cache: "no-store" }));
    const still = rememberedContract();
    if (contractId && !state.wallet && still === contractId) {
      window.localStorage.removeItem(CONTRACT_KEY);
      window.localStorage.removeItem(WALLET_KEY);
    }
    const next = { ...state, campaigns: state.campaigns ?? [] };
    snapshot = { at: Date.now(), key: rememberedContract() || "", state: next };
    return next;
  })();
  try {
    return await inflight;
  } finally {
    if (inflightKey === key) {
      inflight = null;
      inflightKey = "";
    }
  }
}

let campaignsInflight: Promise<Campaign[]> | null = null;
let campaignsSnap: { at: number; list: Campaign[] } | null = null;

export function rememberedCampaigns(): Campaign[] {
  if (typeof window === "undefined") return [];
  if (campaignsSnap?.list.length) return campaignsSnap.list;
  try {
    const raw = window.sessionStorage.getItem(CAMPAIGNS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Campaign[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function loadCampaigns(): Promise<Campaign[]> {
  if (campaignsSnap && Date.now() - campaignsSnap.at < 20_000) return campaignsSnap.list;
  if (campaignsInflight) return campaignsInflight;
  campaignsInflight = (async () => {
    const list = await readJson<Campaign[]>(await fetch("/api/campaigns"));
    campaignsSnap = { at: Date.now(), list };
    try {
      window.sessionStorage.setItem(CAMPAIGNS_KEY, JSON.stringify(list));
    } catch {
      /* ignore quota */
    }
    return list;
  })();
  try {
    return await campaignsInflight;
  } finally {
    campaignsInflight = null;
  }
}

const EMPTY_STATE: DemoState = { wallet: null, passport: null, campaigns: [], vouchers: [] };

export async function bootLedger(): Promise<DemoState> {
  const campaigns = await loadCampaigns().catch(() => [] as Campaign[]);
  let session = await loadState().catch(() => EMPTY_STATE);
  if (rememberedWallet()) {
    session = await loadLiveState().catch(() => session);
  }
  return { ...session, campaigns: campaigns.length ? campaigns : session.campaigns };
}

export async function loadLiveState(): Promise<DemoState> {
  const contractId = rememberedContract();
  if (!contractId) return loadState();
  const state = await readJson<DemoState>(
    await fetch(`/api/session?contractId=${encodeURIComponent(contractId)}&live=1`, { cache: "no-store" }),
  );
  const next = { ...state, campaigns: state.campaigns ?? [] };
  snapshot = { at: Date.now(), key: contractId, state: next };
  return next;
}

function notify(refreshCampaigns = true) {
  snapshot = null;
  if (refreshCampaigns) campaignsSnap = null;
  window.dispatchEvent(new Event(EVENT));
}

export function subscribe(listener: () => void) {
  const onStore = () => listener();
  const onStorage = (event: StorageEvent) => {
    if (event.key === CONTRACT_KEY || event.key === WALLET_KEY) listener();
  };
  window.addEventListener(EVENT, onStore);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onStore);
    window.removeEventListener("storage", onStorage);
  };
}

export async function connectExternalWallet(session: { label: string; address: string }) {
  persistWallet({ label: session.label, mode: "stellar", contractId: session.address, usdc: 0 });
  snapshot = null;
  await readJson(await fetch("/api/wallets/stellar", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(session),
  }));
  notify();
}

export async function connectWallet(session: DeployedWallet) {
  persistWallet({
    label: session.label,
    mode: "passkey",
    contractId: session.contractId,
    credentialId: session.credentialId,
    creationTx: session.creationTx,
    usdc: 0,
  });
  snapshot = null;
  await readJson(await fetch("/api/wallets", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(session),
  }));
  notify();
}

export function disconnectWallet() {
  window.localStorage.removeItem(CONTRACT_KEY);
  window.localStorage.removeItem(WALLET_KEY);
  snapshot = null;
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

export async function createCampaign(
  input: NewCampaignInput,
  extra: Record<string, unknown> = {},
): Promise<Campaign | { needFund: true; unsignedXdr: string; draft: string; budget: number } | { needPay: true; platform: string; amount: number; draft: string; budget: number }> {
  const contractId = rememberedContract();
  const result = await readJson<Campaign | { needFund: true; unsignedXdr: string; draft: string; budget: number } | { needPay: true; platform: string; amount: number; draft: string; budget: number }>(
    await fetch("/api/campaigns", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...input, contractId, ...extra }),
    }),
  );
  if ("id" in result) {
    campaignsSnap = {
      at: Date.now(),
      list: [result, ...(campaignsSnap?.list.filter((item) => item.id !== result.id) ?? [])],
    };
    try {
      window.sessionStorage.setItem(CAMPAIGNS_KEY, JSON.stringify(campaignsSnap.list));
    } catch {
      /* ignore */
    }
    notify(false);
  }
  return result;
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

export type FaucetResult =
  | { ok: true; usdc: number; txHash: string; note: string }
  | { ok: false; error: string; needTrustline?: false }
  | { ok: false; error: string; needTrustline: true; xdr: string; txHash?: string };

export async function dripFaucet(): Promise<FaucetResult> {
  const contractId = rememberedContract();
  if (!contractId) return { ok: false, error: "Connect a wallet before using the faucet." };
  const response = await fetch("/api/faucet", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ contractId }),
  });
  const body = (await response.json()) as FaucetResult & {
    error?: string;
    note?: string;
    txHash?: string;
    usdc?: number;
    xdr?: string;
    needTrustline?: boolean;
  };
  if (body.needTrustline && body.xdr) {
    return {
      ok: false,
      needTrustline: true,
      xdr: body.xdr,
      txHash: body.txHash,
      error: body.error || "Sign the Circle USDC trustline in the wallet.",
    };
  }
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
