import { stellarContractId } from "@/lib/contract-id";
import { sql } from "@/lib/db";

export interface LedgerCampaign {
  id: string;
  project: string;
  name: string;
  summary: string;
  minScore: number;
  requiresGithub: boolean;
  requiresBadge: string | null;
  voucherValue: number;
  supply: number;
  claimed: number;
  redeemed: number;
  escrowId: string;
  asset: "USDC";
}

export interface LedgerWallet {
  label: string;
  mode: "passkey" | "demo";
  contractId: string;
  credentialId?: string;
  creationTx?: string;
  network?: string;
  usdc: number;
}

export interface LedgerVoucher {
  id: string;
  campaignId: string;
  status: "claimed" | "redeemed";
  claimedAt: string;
  redeemedAt?: string;
}

export interface LedgerSession {
  wallet: LedgerWallet | null;
  campaigns: LedgerCampaign[];
  vouchers: LedgerVoucher[];
}

const DB_ERRORS: Record<string, string> = {
  wallet_missing: "Create a passkey wallet before claiming.",
  passkey_required: "This action needs the passkey smart wallet that was deployed on testnet.",
  creation_unconfirmed: "The wallet deployment is not a successful testnet transaction.",
  signer_unindexed: "The smart wallet deployed, but its passkey signer is not visible yet. Try again in a moment.",
  campaign_missing: "That campaign is not in the ledger.",
  campaign_closed: "This campaign is closed.",
  passport_missing: "That Passport profile is not in the ledger.",
  score_too_low: "Passport score is below this campaign gate.",
  github_required: "This drop needs a verified GitHub profile on Stellar Passport.",
  badge_missing: "The Passport profile is missing the required badge.",
  already_claimed: "This wallet already holds a voucher from that campaign.",
  sold_out: "Every voucher in this drop is already claimed.",
  voucher_missing: "That voucher is not in this wallet.",
  already_redeemed: "This voucher is already used.",
  escrow_missing: "The campaign escrow is missing.",
  escrow_short: "The escrow does not have enough left to pay this voucher.",
};

export function ledgerError(error: unknown) {
  const text = error instanceof Error ? error.message : String(error);
  for (const [code, message] of Object.entries(DB_ERRORS)) {
    if (text.includes(code)) return message;
  }
  return "The ledger rejected that change.";
}

function num(value: unknown) {
  return Number(value);
}

function mapCampaign(row: Record<string, unknown>): LedgerCampaign {
  return {
    id: String(row.id),
    project: String(row.project),
    name: String(row.name),
    summary: String(row.summary),
    minScore: num(row.min_score),
    requiresGithub: Boolean(row.requires_github),
    requiresBadge: row.requires_badge ? String(row.requires_badge) : null,
    voucherValue: num(row.voucher_value),
    supply: num(row.supply),
    claimed: num(row.claimed),
    redeemed: num(row.redeemed),
    escrowId: String(row.escrow_id),
    asset: "USDC",
  };
}

function mapWallet(row: Record<string, unknown>): LedgerWallet {
  return {
    label: String(row.label),
    mode: row.mode === "passkey" ? "passkey" : "demo",
    contractId: String(row.contract_id),
    credentialId: row.credential_id ? String(row.credential_id) : undefined,
    creationTx: row.creation_tx ? String(row.creation_tx) : undefined,
    network: row.network ? String(row.network) : undefined,
    usdc: num(row.usdc_balance),
  };
}

function mapVoucher(row: Record<string, unknown>): LedgerVoucher {
  return {
    id: String(row.id),
    campaignId: String(row.campaign_id),
    status: row.status === "redeemed" ? "redeemed" : "claimed",
    claimedAt: new Date(String(row.claimed_at)).toISOString(),
    redeemedAt: row.redeemed_at ? new Date(String(row.redeemed_at)).toISOString() : undefined,
  };
}

const CAMPAIGN_SQL = `
  SELECT
    c.id,
    i.name AS project,
    c.name,
    c.summary,
    c.min_score,
    c.requires_github,
    c.requires_badge,
    c.voucher_value,
    c.supply,
    c.asset,
    e.contract_id AS escrow_id,
    (SELECT count(*) FROM vouchers v WHERE v.campaign_id = c.id) AS claimed,
    (SELECT count(*) FROM vouchers v WHERE v.campaign_id = c.id AND v.status = 'redeemed') AS redeemed
  FROM campaigns c
  JOIN issuers i ON i.id = c.issuer_id
  JOIN escrows e ON e.campaign_id = c.id
`;

export async function listCampaigns() {
  const rows = await sql().query(`${CAMPAIGN_SQL} ORDER BY c.created_at DESC`);
  return (rows as Record<string, unknown>[]).map(mapCampaign);
}

export async function getSession(contractId: string | null): Promise<LedgerSession> {
  const campaigns = await listCampaigns();
  if (!contractId) return { wallet: null, campaigns, vouchers: [] };

  const db = sql();
  const wallets = await db`SELECT label, mode, contract_id, credential_id, creation_tx, network, usdc_balance FROM wallets WHERE contract_id = ${contractId} LIMIT 1`;
  const wallet = wallets[0] ? mapWallet(wallets[0] as Record<string, unknown>) : null;
  if (!wallet) return { wallet: null, campaigns, vouchers: [] };

  const vouchers = await db`
    SELECT id, campaign_id, status, claimed_at, redeemed_at
    FROM vouchers
    WHERE wallet_id = (SELECT id FROM wallets WHERE contract_id = ${contractId})
    ORDER BY claimed_at DESC
  `;
  return {
    wallet,
    campaigns,
    vouchers: (vouchers as Record<string, unknown>[]).map(mapVoucher),
  };
}

export async function upsertWallet(input: {
  label: string;
  mode: "passkey" | "demo";
  contractId: string;
  credentialId?: string;
  creationTx?: string;
  network?: string;
}) {
  const rows = await sql()`
    INSERT INTO wallets (label, mode, contract_id, credential_id, creation_tx, network)
    VALUES (${input.label}, ${input.mode}, ${input.contractId}, ${input.credentialId ?? null}, ${input.creationTx ?? null}, ${input.network ?? null})
    ON CONFLICT (contract_id) DO UPDATE
    SET label = EXCLUDED.label,
        mode = EXCLUDED.mode,
        credential_id = COALESCE(EXCLUDED.credential_id, wallets.credential_id),
        creation_tx = COALESCE(EXCLUDED.creation_tx, wallets.creation_tx),
        network = COALESCE(EXCLUDED.network, wallets.network)
    RETURNING label, mode, contract_id, credential_id, creation_tx, network, usdc_balance
  `;
  return mapWallet(rows[0] as Record<string, unknown>);
}

export async function assertPasskeyWallet(contractId: string) {
  const rows = await sql()`
    SELECT mode, credential_id, creation_tx
    FROM wallets
    WHERE contract_id = ${contractId}
    LIMIT 1
  `;
  const row = rows[0] as Record<string, unknown> | undefined;
  if (!row || row.mode !== "passkey" || !row.credential_id || !row.creation_tx) {
    throw new Error("passkey_required");
  }
}

function slug(value: string) {
  const base = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 32);
  return `${base || "campaign"}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function createCampaignRecord(input: {
  project: string;
  name: string;
  summary: string;
  minScore: number;
  voucherValue: number;
  supply: number;
  requiresGithub: boolean;
  requiresBadge: string;
}) {
  const id = slug(input.name);
  const escrowId = stellarContractId();
  const badge = input.requiresBadge.trim() || null;
  const budget = Math.round(input.voucherValue * input.supply * 100) / 100;
  const rows = await sql()`
    WITH issuer AS (
      INSERT INTO issuers (name)
      VALUES (${input.project})
      ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
      RETURNING id
    ),
    camp AS (
      INSERT INTO campaigns (
        id, issuer_id, name, summary, min_score, requires_github, requires_badge, voucher_value, supply
      )
      SELECT ${id}, issuer.id, ${input.name}, ${input.summary}, ${input.minScore}, ${input.requiresGithub}, ${badge}, ${input.voucherValue}, ${input.supply}
      FROM issuer
      RETURNING id
    ),
    esc AS (
      INSERT INTO escrows (campaign_id, contract_id, deposited)
      SELECT camp.id, ${escrowId}, ${budget}
      FROM camp
      RETURNING contract_id
    )
    SELECT camp.id FROM camp
  `;
  const createdId = String((rows[0] as Record<string, unknown>).id);
  const campaigns = await listCampaigns();
  const campaign = campaigns.find((item) => item.id === createdId);
  if (!campaign) throw new Error("campaign_missing");
  return campaign;
}

export async function claimRecord(contractId: string, campaignId: string, passportHandle: string) {
  const rows = await sql()`SELECT voucher_id, claimed_at FROM claim_voucher(${contractId}, ${campaignId}, ${passportHandle})`;
  const row = rows[0] as Record<string, unknown>;
  return {
    id: String(row.voucher_id),
    campaignId,
    status: "claimed" as const,
    claimedAt: new Date(String(row.claimed_at)).toISOString(),
  };
}

export async function redeemRecord(contractId: string, voucherId: string) {
  const rows = await sql()`SELECT redeem_voucher(${contractId}, ${voucherId}) AS amount`;
  return num((rows[0] as Record<string, unknown>).amount);
}

export async function healthCounts() {
  const rows = await sql()`
    SELECT
      (SELECT count(*) FROM issuers) AS issuers,
      (SELECT count(*) FROM passport_profiles) AS profiles,
      (SELECT count(*) FROM passport_badges) AS badges,
      (SELECT count(*) FROM wallets) AS wallets,
      (SELECT count(*) FROM campaigns) AS campaigns,
      (SELECT count(*) FROM escrows) AS escrows,
      (SELECT count(*) FROM vouchers) AS vouchers,
      (SELECT count(*) FROM disbursements) AS disbursements
  `;
  const row = rows[0] as Record<string, unknown>;
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [key, num(value)]));
}
