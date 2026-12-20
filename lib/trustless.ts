import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
import { envVar } from "@/lib/cf-env";
import { APP_URL, STELLAR_NETWORK } from "./network";
import { USDC_ISSUER } from "./usdc";
import { platformKey } from "./platform";

const BASE = () => envVar("TRUSTLESS_WORK_API_URL") || "https://dev.api.trustlesswork.com";

function apiKey() {
  const key = envVar("TRUSTLESS_WORK_API_KEY");
  if (!key) throw new Error("TRUSTLESS_WORK_API_KEY is not set.");
  return key;
}

async function tw<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${BASE()}${path}`, {
    method,
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey(),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let json: unknown = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  if (!response.ok) {
    const problem = json as { message?: string; error?: string; status?: string; extra?: unknown };
    throw new Error(problem.message || problem.error || `Trustless Work ${response.status} on ${path}: ${text.slice(0, 240)}`);
  }
  return json as T;
}

function findValue(value: unknown, test: (text: string) => boolean): string | undefined {
  if (typeof value === "string" && test(value)) return value;
  if (!value || typeof value !== "object") return undefined;
  for (const nested of Object.values(value as Record<string, unknown>)) {
    const found = findValue(nested, test);
    if (found) return found;
  }
  return undefined;
}

function txHashOf(value: unknown) {
  return findValue(value, (text) => /^[a-fA-F0-9]{64}$/.test(text)) || "";
}

function contractIdOf(value: unknown) {
  return findValue(value, (text) => /^C[A-Z2-7]{55}$/.test(text)) || "";
}

function signXdr(unsignedXdr: string, key: Keypair) {
  const tx = TransactionBuilder.fromXDR(unsignedXdr, STELLAR_NETWORK.passphrase);
  tx.sign(key);
  return tx.toXDR();
}

async function build(path: string, payload: Record<string, unknown>) {
  const built = await tw<{ unsignedTransaction?: string; unsignedXdr?: string; contractId?: string }>("POST", path, payload);
  const unsigned = built.unsignedTransaction || built.unsignedXdr;
  if (!unsigned) throw new Error(`Trustless Work did not return XDR from ${path}.`);
  return { built, unsigned };
}

export async function sendSignedXdr(signedXdr: string) {
  return tw<{
    hash?: string;
    txHash?: string;
    contractId?: string;
    status?: string;
  }>("POST", "/helper/send-transaction", { signedXdr });
}

async function operate(path: string, payload: Record<string, unknown>) {
  const { built, unsigned } = await build(path, payload);
  const sent = await sendSignedXdr(signXdr(unsigned, platformKey()));
  return { built, sent };
}

export interface TrustlessEscrow {
  contractId: string;
  deployTx: string;
  fundTx: string;
  amount: number;
}

export async function deployEscrow(input: {
  engagementId: string;
  title: string;
  description: string;
  amount: number;
  receiver: string;
  resolver: string;
}) {
  const signer = platformKey().publicKey();
  const deploy = await operate("/deployer/single-release", {
    signer,
    engagementId: input.engagementId,
    title: input.title,
    description: input.description,
    amount: input.amount,
    platformFee: 0,
    roles: {
      approver: signer,
      serviceProvider: signer,
      platformAddress: signer,
      releaseSigner: signer,
      disputeResolver: input.resolver,
      receiver: input.receiver,
    },
    milestones: [{ description: "Redeem voucher" }],
    trustline: { symbol: "USDC", address: USDC_ISSUER },
  });
  const contractId = contractIdOf(deploy.sent) || contractIdOf(deploy.built);
  if (!contractId.startsWith("C")) {
    throw new Error(`Trustless Work did not return an escrow contract id. ${JSON.stringify(deploy.sent).slice(0, 240)}`);
  }
  return {
    contractId,
    deployTx: txHashOf(deploy.sent),
    amount: input.amount,
  };
}

export async function fundEscrowXdr(contractId: string, signer: string, amount: number) {
  const { unsigned } = await build("/escrow/single-release/fund-escrow", {
    contractId,
    signer,
    amount,
  });
  return unsigned;
}

export async function fundEscrowAsPlatform(contractId: string, amount: number) {
  const fund = await operate("/escrow/single-release/fund-escrow", {
    contractId,
    signer: platformKey().publicKey(),
    amount,
  });
  return txHashOf(fund.sent);
}

export async function releaseEscrow(contractId: string) {
  const signer = platformKey().publicKey();
  await operate("/escrow/single-release/change-milestone-status", {
    contractId,
    milestoneIndex: "0",
    newStatus: "Completed",
    newEvidence: `${APP_URL}/redeem`,
    serviceProvider: signer,
  });
  await operate("/escrow/single-release/approve-milestone", {
    contractId,
    milestoneIndex: "0",
    approver: signer,
  });
  const released = await operate("/escrow/single-release/release-funds", {
    contractId,
    releaseSigner: signer,
  });
  return txHashOf(released.sent);
}

export async function trustlessConfigured() {
  return Boolean(envVar("TRUSTLESS_WORK_API_KEY"));
}

export async function escrowBalance(contractId: string) {
  const paths = [
    `/helper/get-multiple-escrow-balance?addresses=${encodeURIComponent(contractId)}`,
    `/helper/get-multiple-escrow-balance?addresses[]=${encodeURIComponent(contractId)}`,
    `/helper/get-escrow-by-contract-ids?contractIds=${encodeURIComponent(contractId)}`,
  ];
  let last = "Trustless Work did not return an escrow balance.";
  for (const path of paths) {
    try {
      const body = await tw<unknown>("GET", path);
      const record = body as { data?: Array<{ balance?: string | number; amount?: string | number }>; balance?: string | number; amount?: string | number };
      const rows = Array.isArray(body) ? body : record.data;
      const first = Array.isArray(rows) ? rows[0] : record;
      const amount = Number((first as { balance?: string | number; amount?: string | number } | undefined)?.balance ?? (first as { amount?: string | number } | undefined)?.amount ?? 0);
      if (Number.isFinite(amount)) return amount;
    } catch (error) {
      last = error instanceof Error ? error.message : last;
    }
  }
  throw new Error(last);
}

export async function getEscrow(contractId: string) {
  const paths = [
    `/helper/get-escrow-by-contract-id?contractId=${encodeURIComponent(contractId)}`,
    `/helper/get-escrow-by-contract-ids?contractIds=${encodeURIComponent(contractId)}`,
    `/escrow/single-release/get-escrow?contractId=${encodeURIComponent(contractId)}`,
  ];
  let last = "Trustless Work did not return the escrow.";
  for (const path of paths) {
    try {
      return await tw<unknown>("GET", path);
    } catch (error) {
      last = error instanceof Error ? error.message : last;
    }
  }
  throw new Error(last);
}
