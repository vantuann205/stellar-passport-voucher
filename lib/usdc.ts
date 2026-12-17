import {
  Address,
  Asset,
  BASE_FEE,
  Contract,
  Horizon,
  Keypair,
  Operation,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { STELLAR_NETWORK } from "./network";

export const USDC_CODE = "USDC";
export const USDC_ISSUER = STELLAR_NETWORK.usdcIssuer;
export const USDC_ASSET = new Asset(USDC_CODE, USDC_ISSUER);
export const USDC_SAC = STELLAR_NETWORK.usdcSac;

const server = new Horizon.Server(STELLAR_NETWORK.horizonUrl);

function chainError(error: unknown) {
  const record = error as { response?: { data?: { extras?: { result_codes?: unknown } } } };
  const codes = record.response?.data?.extras?.result_codes;
  if (codes) return `Stellar rejected the transaction: ${JSON.stringify(codes)}`;
  return error instanceof Error ? error.message : "Stellar did not accept the transaction.";
}

async function withTimeout<T>(promise: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("horizon_timeout")), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function loadAccount(publicKey: string) {
  let last: unknown;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      return await server.loadAccount(publicKey);
    } catch (error) {
      last = error;
      await new Promise((resolve) => setTimeout(resolve, 700));
    }
  }
  throw last instanceof Error ? last : new Error("Horizon could not see that account yet.");
}

async function peekAccount(publicKey: string) {
  try {
    return await withTimeout(server.loadAccount(publicKey), 2500);
  } catch {
    return null;
  }
}

async function submit(keypair: Keypair, operations: Parameters<TransactionBuilder["addOperation"]>[0][]) {
  try {
    const account = await loadAccount(keypair.publicKey());
    const tx = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: STELLAR_NETWORK.passphrase,
    }).setTimeout(180);
    for (const operation of operations) tx.addOperation(operation);
    const built = tx.build();
    built.sign(keypair);
    const result = await server.submitTransaction(built);
    return result.hash;
  } catch (error) {
    throw new Error(chainError(error));
  }
}

export async function fundWithFriendbot(publicKey: string) {
  const response = await fetch(`https://friendbot.stellar.org?addr=${encodeURIComponent(publicKey)}`);
  const text = await response.text();
  if (!response.ok && !text.toLowerCase().includes("already")) {
    throw new Error(`Friendbot refused the account: ${text.slice(0, 160)}`);
  }
  try {
    const body = JSON.parse(text) as { hash?: string };
    return body.hash ?? "";
  } catch {
    return "";
  }
}

function usdcFromAccount(account: Horizon.AccountResponse) {
  const row = account.balances.find(
    (item) =>
      item.asset_type !== "native" &&
      "asset_code" in item &&
      item.asset_code === USDC_CODE &&
      item.asset_issuer === USDC_ISSUER,
  );
  return row && "balance" in row ? row.balance : "0";
}

export async function readUsdcBalance(publicKey: string, wait = false) {
  const account = wait ? await loadAccount(publicKey) : await peekAccount(publicKey);
  if (!account) return "0";
  return usdcFromAccount(account);
}

export async function readWalletSnapshot(publicKey: string) {
  const empty = {
    usdc: "0",
    score: 25,
    payments: 0,
    ageDays: 0,
    hasTrustline: false,
    xlm: 0,
  };
  const account = await peekAccount(publicKey);
  if (!account) return empty;
  const hasTrust = account.balances.some(
    (item) => "asset_code" in item && item.asset_code === USDC_CODE && item.asset_issuer === USDC_ISSUER,
  );
  const xlm = account.balances.find((item) => item.asset_type === "native");
  const xlmBalance = xlm && "balance" in xlm ? Number(xlm.balance) : 0;
  const modified = "last_modified_time" in account ? String(account.last_modified_time) : "";
  const created = Date.parse(modified) || Date.now();
  const ageDays = Math.max(0, (Date.now() - created) / 86_400_000);
  let paymentCount = 0;
  try {
    const payments = await withTimeout(server.payments().forAccount(publicKey).limit(20).call(), 2000);
    paymentCount = payments.records.length;
  } catch {
    paymentCount = 0;
  }
  let score = 25;
  if (ageDays >= 1) score += 20;
  if (paymentCount >= 3) score += 20;
  else if (paymentCount >= 1) score += 10;
  if (hasTrust) score += 20;
  if (xlmBalance >= 2) score += 15;
  return {
    usdc: usdcFromAccount(account),
    score: Math.min(100, score),
    payments: paymentCount,
    ageDays: Math.round(ageDays * 10) / 10,
    hasTrustline: hasTrust,
    xlm: xlmBalance,
  };
}

export async function accountActivity(publicKey: string) {
  const account = await peekAccount(publicKey);
  if (!account) throw new Error("Horizon could not see that account yet.");
  const payments = await server.payments().forAccount(publicKey).limit(20).call();
  const modified = "last_modified_time" in account ? String(account.last_modified_time) : "";
  const created = Date.parse(modified) || Date.now();
  const ageDays = Math.max(0, (Date.now() - created) / 86_400_000);
  const hasTrust = account.balances.some(
    (item) => "asset_code" in item && item.asset_code === USDC_CODE && item.asset_issuer === USDC_ISSUER,
  );
  const xlm = account.balances.find((item) => item.asset_type === "native");
  const xlmBalance = xlm && "balance" in xlm ? Number(xlm.balance) : 0;
  let score = 25;
  if (ageDays >= 1) score += 20;
  if (payments.records.length >= 3) score += 20;
  else if (payments.records.length >= 1) score += 10;
  if (hasTrust) score += 20;
  if (xlmBalance >= 2) score += 15;
  return {
    score: Math.min(100, score),
    payments: payments.records.length,
    ageDays: Math.round(ageDays * 10) / 10,
    hasTrustline: hasTrust,
    xlm: xlmBalance,
  };
}

function accountHasUsdcTrust(account: Horizon.AccountResponse) {
  return account.balances.some(
    (item) => "asset_code" in item && item.asset_code === USDC_CODE && item.asset_issuer === USDC_ISSUER,
  );
}

export async function hasUsdcTrustline(publicKey: string, wait = false) {
  const account = wait ? await loadAccount(publicKey) : await peekAccount(publicKey);
  if (!account) return false;
  return accountHasUsdcTrust(account);
}

export async function buildUsdcTrustXdr(publicKey: string) {
  const account = await loadAccount(publicKey);
  if (accountHasUsdcTrust(account)) return null;
  return new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: STELLAR_NETWORK.passphrase,
  })
    .addOperation(Operation.changeTrust({ asset: USDC_ASSET }))
    .setTimeout(180)
    .build()
    .toXDR();
}

export async function trustUsdc(keypair: Keypair) {
  return submit(keypair, [Operation.changeTrust({ asset: USDC_ASSET })]);
}

export async function swapXlmForUsdc(keypair: Keypair, usdcAmount: number) {
  const dest = usdcAmount.toFixed(7);
  return submit(keypair, [
    Operation.pathPaymentStrictReceive({
      sendAsset: Asset.native(),
      sendMax: "400",
      destination: keypair.publicKey(),
      destAsset: USDC_ASSET,
      destAmount: dest,
    }),
  ]);
}

export function money(value: number) {
  return value.toFixed(7).replace(/\.?0+$/, "") || "0";
}

function toStroops(amount: string) {
  const [whole, fraction = ""] = amount.split(".");
  return BigInt(whole + `${fraction}0000000`.slice(0, 7));
}

async function transferSac(from: Keypair, destination: string, amount: string) {
  const server = new rpc.Server(STELLAR_NETWORK.rpcUrl);
  const account = await server.getAccount(from.publicKey());
  const token = new Contract(USDC_SAC);
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: STELLAR_NETWORK.passphrase,
  })
    .addOperation(
      token.call(
        "transfer",
        new Address(from.publicKey()).toScVal(),
        new Address(destination).toScVal(),
        nativeToScVal(toStroops(amount), { type: "i128" }),
      ),
    )
    .setTimeout(180)
    .build();
  const prepared = await server.prepareTransaction(tx);
  prepared.sign(from);
  const sent = await server.sendTransaction(prepared);
  if (sent.status !== "PENDING") {
    throw new Error(`Stellar rejected the USDC transfer to the smart wallet (${sent.status}).`);
  }
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const got = await server.getTransaction(sent.hash);
    if (got.status === "SUCCESS") return sent.hash;
    if (got.status === "FAILED") throw new Error("Stellar rejected the USDC transfer to the smart wallet.");
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return sent.hash;
}

export async function payUsdc(from: Keypair, destination: string, amount: string) {
  if (destination.startsWith("G")) {
    return submit(from, [Operation.payment({ destination, asset: USDC_ASSET, amount })]);
  }
  if (destination.startsWith("C")) {
    return transferSac(from, destination, amount);
  }
  throw new Error("Payout must be a Stellar G account or a Passkey Kit contract.");
}

export async function readSacBalance(address: string) {
  const server = new rpc.Server(STELLAR_NETWORK.rpcUrl);
  const token = new Contract(USDC_SAC);
  const account = await server.getAccount(STELLAR_NETWORK.usdcIssuer);
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: STELLAR_NETWORK.passphrase,
  })
    .addOperation(token.call("balance", new Address(address).toScVal()))
    .setTimeout(30)
    .build();
  const simulated = await server.simulateTransaction(tx);
  if (!("result" in simulated) || !simulated.result?.retval) return "0";
  const stroops = BigInt(scValToNative(simulated.result.retval) as bigint | number | string);
  return (Number(stroops) / 10_000_000).toFixed(7);
}
