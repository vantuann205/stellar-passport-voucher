import { sql } from "@/lib/db";
import { Keypair } from "@stellar/stellar-sdk";
import { USDC_CODE, USDC_ISSUER, accountActivity, buildUsdcTrustXdr, fundWithFriendbot, hasUsdcTrustline, payUsdc, readSacBalance, readUsdcBalance, readWalletSnapshot } from "@/lib/usdc";
import { ensurePlatform, fundPlatformUsdc, platformKey } from "@/lib/platform";
import { reflectorQuotes, type OracleQuote } from "@/lib/reflector";
import { deployEscrow, escrowBalance, fundEscrowAsPlatform, fundEscrowXdr, releaseEscrow, sendSignedXdr } from "@/lib/trustless";
import { openDraft, sealDraft, type CampaignDraft } from "@/lib/draft";
import { memo, memoClear, memoPeek } from "@/lib/memo";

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
  fundTx: string;
  locked: number;
  asset: "USDC";
  xlmUsd?: number;
  funderWallet?: string;
}

export interface LedgerWallet {
  label: string;
  mode: "passkey" | "stellar";
  contractId: string;
  credentialId?: string;
  creationTx?: string;
  network?: string;
  usdc: number;
}

export interface LedgerPassport {
  handle: string;
  score: number;
  githubVerified: boolean;
  badges: string[];
  payments: number;
  ageDays: number;
  hasTrustline: boolean;
}

export interface LedgerVoucher {
  id: string;
  campaignId: string;
  status: "claimed" | "redeemed";
  claimedAt: string;
  redeemedAt?: string;
  releaseTx?: string;
}

export interface LedgerSession {
  wallet: LedgerWallet | null;
  passport: LedgerPassport | null;
  campaigns: LedgerCampaign[];
  vouchers: LedgerVoucher[];
}

const DB_ERRORS: Record<string, string> = {
  wallet_required: "Connect a Stellar wallet before this action.",
  not_enough_usdc: "This wallet does not have enough USDC to lock that drop.",
  signature_rejected: "The wallet signature did not match this account.",
  passkey_required: "Unlock the Passkey Kit smart wallet before this action.",
  campaign_missing: "That campaign is not in the ledger.",
  campaign_closed: "This campaign is closed.",
  score_too_low: "This account's on-chain score is below the campaign gate.",
  issuer_cannot_claim: "The wallet that funded this drop cannot claim it.",
  already_claimed: "This wallet already holds a voucher from that campaign.",
  sold_out: "Every voucher in this drop is already claimed.",
  voucher_missing: "That voucher is not in this wallet.",
  already_redeemed: "This voucher is already used.",
  escrow_missing: "The campaign escrow is missing.",
  escrow_short: "The escrow account does not have enough USDC left.",
  release_busy: "That voucher is already being paid.",
  creation_unconfirmed: "The passkey wallet deploy is not on Stellar testnet yet. Wait a few seconds, then tap Windows Hello again.",
  signer_unindexed: "The passkey wallet is on-chain but the indexer is still catching up. Refresh the wallet page.",
  RELAYER_API_KEY: "The passkey relayer is not configured on the server.",
};

export function ledgerError(error: unknown) {
  const text = error instanceof Error ? error.message : String(error);
  if (text.startsWith("not_enough_usdc:")) {
    const parts = text.split(":");
    return `This wallet has ${parts[1]} USDC. Locking this drop needs ${parts[2]} USDC.`;
  }
  for (const [code, message] of Object.entries(DB_ERRORS)) {
    if (text.includes(code)) return message;
  }
  if (
    text.startsWith("Stellar rejected") ||
    text.startsWith("Friendbot") ||
    text.startsWith("The escrow") ||
    text.startsWith("This Stellar") ||
    text.startsWith("The USDC is in") ||
    text.startsWith("Trustless Work") ||
    text.startsWith("Reflector") ||
    text.startsWith("PLATFORM_SECRET")
  ) {
    return text.replace(/S[A-Z0-9]{55}/g, "[redacted]").replace(/PLATFORM_SECRET/g, "platform signer");
  }
  return "The ledger rejected that change.";
}

function num(value: unknown) {
  return Number(value);
}

function money(value: number) {
  return value.toFixed(7).replace(/\.?0+$/, "");
}

function mapCampaign(row: Record<string, unknown>, locked: number): LedgerCampaign {
  return {
    id: String(row.id),
    project: String(row.project),
    name: String(row.name),
    summary: String(row.summary),
    minScore: num(row.min_score),
    requiresGithub: false,
    requiresBadge: null,
    voucherValue: num(row.voucher_value),
    supply: num(row.supply),
    claimed: num(row.claimed),
    redeemed: num(row.redeemed),
    escrowId: String(row.escrow_id),
    fundTx: String(row.fund_tx),
    locked,
    asset: "USDC",
    xlmUsd: typeof row.xlm_usd === "number" ? row.xlm_usd : undefined,
    funderWallet: row.funder_contract_id ? String(row.funder_contract_id) : undefined,
  };
}

function mapWallet(row: Record<string, unknown>, usdc: number): LedgerWallet {
  return {
    label: String(row.label),
    mode: row.mode === "passkey" ? "passkey" : "stellar",
    contractId: String(row.contract_id),
    credentialId: row.credential_id ? String(row.credential_id) : undefined,
    creationTx: row.creation_tx ? String(row.creation_tx) : undefined,
    network: row.network ? String(row.network) : undefined,
    usdc,
  };
}

function mapVoucher(row: Record<string, unknown>): LedgerVoucher {
  const status = row.status === "redeemed" ? "redeemed" : "claimed";
  return {
    id: String(row.id),
    campaignId: String(row.campaign_id),
    status,
    claimedAt: new Date(String(row.claimed_at)).toISOString(),
    redeemedAt: row.redeemed_at ? new Date(String(row.redeemed_at)).toISOString() : undefined,
    releaseTx: row.release_tx ? String(row.release_tx) : undefined,
  };
}

const CAMPAIGN_SQL = `
  SELECT
    c.id,
    i.name AS project,
    c.name,
    c.summary,
    c.min_score,
    c.voucher_value,
    c.supply,
    e.account_id AS escrow_id,
    e.fund_tx,
    c.funder_contract_id,
    COALESCE(v.claimed, 0) AS claimed,
    COALESCE(v.redeemed, 0) AS redeemed
  FROM campaigns c
  JOIN issuers i ON i.id = c.issuer_id
  JOIN escrows e ON e.campaign_id = c.id
  LEFT JOIN (
    SELECT
      campaign_id,
      count(*) FILTER (WHERE status <> 'releasing') AS claimed,
      count(*) FILTER (WHERE status = 'redeemed') AS redeemed
    FROM vouchers
    GROUP BY campaign_id
  ) v ON v.campaign_id = c.id
`;

async function lockedBalance(accountId: string, fallback: number) {
  return memo(`locked:${accountId}`, 15_000, async () => {
    try {
      if (accountId.startsWith("C")) return await escrowBalance(accountId);
      return num(await readUsdcBalance(accountId));
    } catch {
      return fallback;
    }
  });
}

function remainingLocked(row: Record<string, unknown>) {
  return num(row.voucher_value) * Math.max(0, num(row.supply) - num(row.redeemed));
}

export async function listCampaigns(opts?: { live?: boolean }) {
  const live = opts?.live === true;
  const rows = await memo("campaigns:sql", 20_000, () => sql().query(`${CAMPAIGN_SQL} ORDER BY c.created_at DESC`));
  const quotes = live
    ? await reflectorQuotes().catch(() => null)
    : memoPeek<{ xlm: OracleQuote }>("reflector:quotes") ?? null;
  const list = rows as Record<string, unknown>[];
  if (!live) {
    return list.map((row) => mapCampaign({ ...row, xlm_usd: quotes?.xlm.usd }, remainingLocked(row)));
  }
  return Promise.all(
    list.map(async (row) => {
      const remaining = remainingLocked(row);
      const onEscrow = await lockedBalance(String(row.escrow_id), remaining);
      const locked = onEscrow > 0.0000001 ? onEscrow : remaining;
      return mapCampaign({ ...row, xlm_usd: quotes?.xlm.usd }, locked);
    }),
  );
}

function passkeyPassport(address: string): LedgerPassport {
  return {
    handle: `${address.slice(0, 4)}…${address.slice(-4)}`,
    score: 45,
    githubVerified: false,
    badges: ["passkey"],
    payments: 0,
    ageDays: 1,
    hasTrustline: false,
  };
}

async function walletChain(contractId: string) {
  return memo(`chain:${contractId}`, 12_000, async () => {
    if (contractId.startsWith("C")) {
      const usdc = num(await readSacBalance(contractId).catch(() => "0"));
      return { usdc, passport: passkeyPassport(contractId) };
    }
    if (!contractId.startsWith("G")) return { usdc: 0, passport: null as LedgerPassport | null };
    const snap = await readWalletSnapshot(contractId);
    return {
      usdc: num(snap.usdc),
      passport: {
        handle: `${contractId.slice(0, 4)}…${contractId.slice(-4)}`,
        score: snap.score,
        githubVerified: false,
        badges: [] as string[],
        payments: snap.payments,
        ageDays: snap.ageDays,
        hasTrustline: snap.hasTrustline,
      } satisfies LedgerPassport,
    };
  });
}

export async function getSession(contractId: string | null, live = false): Promise<LedgerSession> {
  const db = sql();
  if (!contractId) {
    return { wallet: null, passport: null, campaigns: [], vouchers: [] };
  }

  const [wallets, vouchers, scored] = await Promise.all([
    db`SELECT label, mode, contract_id, credential_id, creation_tx, network FROM wallets WHERE contract_id = ${contractId} LIMIT 1`,
    db`
      SELECT id, campaign_id, status, claimed_at, redeemed_at, release_tx
      FROM vouchers
      WHERE wallet_id = (SELECT id FROM wallets WHERE contract_id = ${contractId})
      ORDER BY claimed_at DESC
    `,
    db`
      SELECT score, payments, age_days, has_trustline
      FROM passport_scores
      WHERE wallet_id = (SELECT id FROM wallets WHERE contract_id = ${contractId})
      LIMIT 1
    `,
  ]);
  const row = wallets[0] as Record<string, unknown> | undefined;
  if (!row) return { wallet: null, passport: null, campaigns: [], vouchers: [] };
  const snap = scored[0] as
    | { score: number; payments: number; age_days: number; has_trustline: boolean }
    | undefined;
  const storedPassport: LedgerPassport | null = contractId.startsWith("C")
    ? passkeyPassport(contractId)
    : contractId.startsWith("G")
      ? {
          handle: `${contractId.slice(0, 4)}…${contractId.slice(-4)}`,
          score: snap ? num(snap.score) : 25,
          githubVerified: false,
          badges: [],
          payments: snap ? num(snap.payments) : 0,
          ageDays: snap ? num(snap.age_days) : 0,
          hasTrustline: Boolean(snap?.has_trustline),
        }
      : null;
  const chain = live ? await walletChain(contractId) : { usdc: 0, passport: storedPassport };
  return {
    wallet: mapWallet(row, chain.usdc),
    passport: chain.passport,
    campaigns: [],
    vouchers: (vouchers as Record<string, unknown>[]).map(mapVoucher),
  };
}

export async function upsertWallet(input: {
  label: string;
  mode: "passkey" | "stellar";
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
    RETURNING label, mode, contract_id, credential_id, creation_tx, network
  `;
  return mapWallet(rows[0] as Record<string, unknown>, 0);
}

export async function assertWallet(
  contractId: string,
  proof?: { action: "claim" | "redeem" | "fund"; subject: string; signature: string },
) {
  const rows = await sql()`
    SELECT mode, credential_id, creation_tx
    FROM wallets
    WHERE contract_id = ${contractId}
    LIMIT 1
  `;
  const row = rows[0] as Record<string, unknown> | undefined;
  if (!row) throw new Error("wallet_required");
  if (row.mode === "passkey" && row.credential_id && row.creation_tx) return;
  if (row.mode === "stellar" && proof?.action === "fund") return;
  if (row.mode === "stellar" && proof?.signature) {
    const { verifyStellarSignature, walletActionMessage } = await import("@/lib/verify-stellar-signature");
    const message = walletActionMessage(proof.action, proof.subject, contractId);
    if (!verifyStellarSignature(contractId, message, proof.signature)) throw new Error("signature_rejected");
    return;
  }
  throw new Error("wallet_required");
}

function slug(value: string) {
  const base = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 32);
  return `${base || "campaign"}-${Math.random().toString(36).slice(2, 6)}`;
}

async function issuerUsdc(contractId: string) {
  if (contractId.startsWith("C")) return num(await readSacBalance(contractId).catch(() => "0"));
  if (contractId.startsWith("G")) return num(await readUsdcBalance(contractId).catch(() => "0"));
  return 0;
}

async function saveFundedCampaign(draft: CampaignDraft, fundTx: string) {
  try {
    await sql()`
      WITH issuer AS (
        INSERT INTO issuers (name)
        VALUES (${draft.project})
        ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
        RETURNING id
      ),
      camp AS (
        INSERT INTO campaigns (
          id, issuer_id, name, summary, min_score, voucher_value, supply, asset_code, asset_issuer, funder_contract_id
        )
        SELECT ${draft.engagementId}, issuer.id, ${draft.name}, ${draft.summary}, ${draft.minScore}, ${draft.voucherValue}, ${draft.supply}, ${USDC_CODE}, ${USDC_ISSUER}, ${draft.issuer}
        FROM issuer
        RETURNING id
      ),
      esc AS (
        INSERT INTO escrows (campaign_id, account_id, fund_tx, deposited)
        SELECT camp.id, ${draft.escrowId}, ${fundTx || draft.escrowId}, ${draft.budget}
        FROM camp
        RETURNING id
      )
      INSERT INTO escrow_roles (escrow_id, receiver, resolver)
      SELECT esc.id, ${draft.receiver}, ${draft.resolver}
      FROM esc
    `;
  } catch (error) {
    throw new Error(`The Trustless Work escrow is ${draft.escrowId} but the ledger did not save the campaign. ${error instanceof Error ? error.message : ""}`);
  }
  memoClear("locked:");
  memoClear("campaigns:");
  return {
    id: draft.engagementId,
    project: draft.project,
    name: draft.name,
    summary: draft.summary,
    minScore: draft.minScore,
    requiresGithub: false,
    requiresBadge: null,
    voucherValue: draft.voucherValue,
    supply: draft.supply,
    claimed: 0,
    redeemed: 0,
    escrowId: draft.escrowId,
    fundTx,
    locked: draft.budget,
    asset: "USDC" as const,
    funderWallet: draft.issuer,
  };
}

export async function startCampaignRecord(input: {
  project: string;
  name: string;
  summary: string;
  minScore: number;
  voucherValue: number;
  supply: number;
  contractId: string;
}) {
  const budget = Math.round(input.voucherValue * input.supply * 1e7) / 1e7;
  const [held] = await Promise.all([issuerUsdc(input.contractId), ensurePlatform()]);
  if (held + 0.0000001 < budget) throw new Error(`not_enough_usdc:${held}:${budget}`);
  const quotes = memoPeek<{ xlm: OracleQuote }>("reflector:quotes");
  const receiver = platformKey().publicKey();
  const resolver = Keypair.random();
  const id = slug(input.name);
  const quoteLine = quotes?.xlm
    ? ` Reflector XLM/USD ${quotes.xlm.usd.toFixed(6)}.`
    : "";
  const opened = await deployEscrow({
    engagementId: id,
    title: input.name,
    description: `${input.summary}${quoteLine}`,
    amount: budget,
    receiver,
    resolver: resolver.publicKey(),
  });
  const draft = sealDraft({
    escrowId: opened.contractId,
    issuer: input.contractId,
    held,
    budget,
    engagementId: id,
    resolver: resolver.publicKey(),
    receiver,
    project: input.project,
    name: input.name,
    summary: input.summary,
    minScore: input.minScore,
    voucherValue: input.voucherValue,
    supply: input.supply,
  });
  if (input.contractId.startsWith("G")) {
    return {
      needFund: true as const,
      unsignedXdr: await fundEscrowXdr(opened.contractId, input.contractId, budget),
      draft,
      budget,
    };
  }
  return {
    needPay: true as const,
    platform: receiver,
    amount: budget,
    draft,
    budget,
  };
}

export async function finishCampaignRecord(input: { draft: string; signedFundXdr?: string; paid?: boolean }) {
  const draft = openDraft(input.draft);
  if (draft.issuer.startsWith("G")) {
    const xdr = input.signedFundXdr?.trim() ?? "";
    if (xdr.length < 80) throw new Error("wallet_required");
    const sent = await sendSignedXdr(xdr);
    const hash = sent.hash || sent.txHash || draft.escrowId;
    return saveFundedCampaign(draft, hash);
  }
  if (!input.paid) throw new Error("wallet_required");
  const left = await issuerUsdc(draft.issuer);
  if (left > draft.held - draft.budget + 0.0001) {
    throw new Error(`not_enough_usdc:${left}:${draft.budget}`);
  }
  const fundTx = await fundEscrowAsPlatform(draft.escrowId, draft.budget);
  return saveFundedCampaign(draft, fundTx || draft.escrowId);
}

export async function claimRecord(contractId: string, campaignId: string) {
  const activity = contractId.startsWith("C")
    ? { score: 45, payments: 0, ageDays: 1, hasTrustline: false }
    : await accountActivity(contractId).catch(() => {
        throw new Error("This Stellar account is not on testnet yet. Fund it with Friendbot, then claim.");
      });
  const db = sql();
  const wallets = await db`SELECT id FROM wallets WHERE contract_id = ${contractId} LIMIT 1`;
  const wallet = wallets[0] as { id: string } | undefined;
  if (!wallet) throw new Error("wallet_required");
  await db`
    INSERT INTO passport_scores (wallet_id, score, payments, age_days, has_trustline, observed_at)
    VALUES (${wallet.id}, ${activity.score}, ${activity.payments}, ${activity.ageDays}, ${activity.hasTrustline}, now())
    ON CONFLICT (wallet_id) DO UPDATE
    SET score = EXCLUDED.score,
        payments = EXCLUDED.payments,
        age_days = EXCLUDED.age_days,
        has_trustline = EXCLUDED.has_trustline,
        observed_at = now()
  `;
  const campaigns = await db`SELECT min_score, status, supply, funder_contract_id FROM campaigns WHERE id = ${campaignId} LIMIT 1`;
  const campaign = campaigns[0] as { min_score: number; status: string; supply: number; funder_contract_id?: string } | undefined;
  if (!campaign) throw new Error("campaign_missing");
  if (campaign.status !== "open") throw new Error("campaign_closed");
  if (campaign.funder_contract_id && campaign.funder_contract_id === contractId) throw new Error("issuer_cannot_claim");
  if (activity.score < campaign.min_score) throw new Error("score_too_low");
  const taken = await db`SELECT count(*) AS n FROM vouchers WHERE campaign_id = ${campaignId} AND status <> 'releasing'`;
  if (num((taken[0] as { n: number }).n) >= campaign.supply) throw new Error("sold_out");
  const existing = await db`SELECT id FROM vouchers WHERE campaign_id = ${campaignId} AND wallet_id = ${wallet.id} LIMIT 1`;
  if (existing[0]) throw new Error("already_claimed");
  const voucherId = `v-${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const rows = await db`
    INSERT INTO vouchers (id, campaign_id, wallet_id, status)
    VALUES (${voucherId}, ${campaignId}, ${wallet.id}, 'claimed')
    RETURNING id, claimed_at
  `;
  memoClear("campaigns:");
  const row = rows[0] as { id: string; claimed_at: string };
  return {
    id: row.id,
    campaignId,
    status: "claimed" as const,
    claimedAt: new Date(row.claimed_at).toISOString(),
  };
}

export async function redeemRecord(contractId: string, voucherId: string) {
  const db = sql();
  const rows = await db`
    SELECT v.id, v.status, c.voucher_value, e.id AS escrow_id, e.account_id, r.receiver, w.id AS wallet_id
    FROM vouchers v
    JOIN campaigns c ON c.id = v.campaign_id
    JOIN escrows e ON e.campaign_id = c.id
    JOIN escrow_roles r ON r.escrow_id = e.id
    JOIN wallets w ON w.id = v.wallet_id
    WHERE v.id = ${voucherId} AND w.contract_id = ${contractId}
    LIMIT 1
  `;
  const row = rows[0] as
    | { id: string; status: string; voucher_value: string; escrow_id: string; account_id: string; receiver: string; wallet_id: string }
    | undefined;
  if (!row) throw new Error("voucher_missing");
  if (row.status === "redeemed") throw new Error("already_redeemed");
  if (row.status === "releasing") throw new Error("release_busy");
  const amount = money(num(row.voucher_value));
  const escrowed = await lockedBalance(row.account_id, 0);
  const platformUsdc = num(await readUsdcBalance(platformKey().publicKey()).catch(() => "0"));
  if (escrowed + platformUsdc + 0.0000001 < num(amount)) throw new Error("escrow_short");
  const marked = await db`
    UPDATE vouchers SET status = 'releasing'
    WHERE id = ${row.id} AND status = 'claimed'
    RETURNING id
  `;
  if (!marked[0]) throw new Error("release_busy");
  let txHash = "";
  try {
    if (escrowed >= num(amount) - 0.0000001) {
      await releaseEscrow(row.account_id);
    }
    txHash = await payUsdc(platformKey(), contractId, amount);
    await db`
      UPDATE vouchers
      SET status = 'redeemed', release_tx = ${txHash}, redeemed_at = now()
      WHERE id = ${row.id}
    `;
    await db`
      INSERT INTO disbursements (voucher_id, escrow_id, wallet_id, amount, tx_hash)
      VALUES (${row.id}, ${row.escrow_id}, ${row.wallet_id}, ${amount}, ${txHash})
    `;
  } catch (error) {
    await db`UPDATE vouchers SET status = 'claimed' WHERE id = ${row.id} AND status = 'releasing'`;
    throw error;
  }
  memoClear("locked:");
  memoClear("campaigns:");
  memoClear(`usdc:${contractId}`);
  memoClear(`chain:${contractId}`);
  return { amount: num(amount), txHash };
}

const FAUCET_USDC = 10;

export async function dripFaucet(contractId: string, mode: "gate" | "pay" = "pay") {
  const drip = money(FAUCET_USDC);
  const rows = await sql()`
    SELECT mode, contract_id
    FROM wallets
    WHERE contract_id = ${contractId}
    LIMIT 1
  `;
  if (!rows[0]) throw new Error("wallet_required");
  if (contractId.startsWith("G")) {
    const xlmTx = await fundWithFriendbot(contractId);
    const trusted = await hasUsdcTrustline(contractId, true);
    if (!trusted) {
      const xdr = await buildUsdcTrustXdr(contractId);
      if (xdr) {
        return {
          needTrustline: true as const,
          xdr,
          xlm: true,
          txHash: xlmTx,
          error: "This Stellar account needs a Circle USDC trustline. Sign it in the wallet, then the faucet can pay.",
        };
      }
    }
    const held = num(await readUsdcBalance(contractId, true).catch(() => "0"));
    if (held >= FAUCET_USDC) {
      return { xlm: true, usdc: held, txHash: xlmTx, note: `This account already has ${held} testnet USDC.` };
    }
    if (mode === "gate") return { ready: true as const, xlm: true, txHash: xlmTx };
    await fundPlatformUsdc(FAUCET_USDC + 1);
    const txHash = await payUsdc(platformKey(), contractId, drip);
    memoClear(`usdc:${contractId}`);
    memoClear(`chain:${contractId}`);
    return { xlm: true, usdc: FAUCET_USDC, txHash, note: `${FAUCET_USDC} testnet USDC paid on-chain into this account.` };
  }
  if (!contractId.startsWith("C")) throw new Error("wallet_required");
  const held = num(await readSacBalance(contractId).catch(() => "0"));
  if (held >= FAUCET_USDC) {
    return { xlm: false, usdc: held, txHash: "", note: `This Passkey wallet already has ${held} testnet USDC.` };
  }
  if (mode === "gate") return { ready: true as const, xlm: false, txHash: "" };
  await fundPlatformUsdc(FAUCET_USDC + 1);
  const txHash = await payUsdc(platformKey(), contractId, drip);
  memoClear(`usdc:${contractId}`);
  memoClear(`chain:${contractId}`);
  return { xlm: false, usdc: FAUCET_USDC, txHash, note: `${FAUCET_USDC} testnet USDC paid on-chain into this Passkey wallet.` };
}

export async function healthCounts() {
  const rows = await sql()`
    SELECT
      (SELECT count(*) FROM issuers) AS issuers,
      (SELECT count(*) FROM wallets) AS wallets,
      (SELECT count(*) FROM campaigns) AS campaigns,
      (SELECT count(*) FROM escrows) AS escrows,
      (SELECT count(*) FROM vouchers) AS vouchers,
      (SELECT count(*) FROM disbursements) AS disbursements
  `;
  const row = rows[0] as Record<string, unknown>;
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [key, num(value)]));
}
