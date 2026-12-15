import {
  Asset,
  BASE_FEE,
  Horizon,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { STELLAR_NETWORK } from "./network";

export const USDC_CODE = "USDC";
export const USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
export const USDC_ASSET = new Asset(USDC_CODE, USDC_ISSUER);

const server = new Horizon.Server(STELLAR_NETWORK.horizonUrl);

function chainError(error: unknown) {
  const record = error as { response?: { data?: { extras?: { result_codes?: unknown } } } };
  const codes = record.response?.data?.extras?.result_codes;
  if (codes) return `Stellar rejected the transaction: ${JSON.stringify(codes)}`;
  return error instanceof Error ? error.message : "Stellar did not accept the transaction.";
}

async function loadAccount(publicKey: string) {
  let last: unknown;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await server.loadAccount(publicKey);
    } catch (error) {
      last = error;
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
  }
  throw last instanceof Error ? last : new Error("Horizon could not see that account yet.");
}

async function submit(keypair: Keypair, operations: ReturnType<typeof Operation.payment>[]) {
  try {
    const account = await loadAccount(keypair.publicKey());
    const tx = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: Networks.TESTNET,
    })
      .setTimeout(180);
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
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Friendbot refused the account: ${text.slice(0, 160)}`);
  }
}

export async function readUsdcBalance(publicKey: string) {
  const account = await loadAccount(publicKey);
  const row = account.balances.find(
    (item) =>
      item.asset_type !== "native" &&
      "asset_code" in item &&
      item.asset_code === USDC_CODE &&
      item.asset_issuer === USDC_ISSUER,
  );
  return row && "balance" in row ? row.balance : "0";
}

export async function accountActivity(publicKey: string) {
  const account = await loadAccount(publicKey);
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

export async function openEscrowAccount(budget: string) {
  const keypair = Keypair.random();
  await fundWithFriendbot(keypair.publicKey());
  await submit(keypair, [Operation.changeTrust({ asset: USDC_ASSET })]);
  const fundTx = await submit(keypair, [
    Operation.pathPaymentStrictReceive({
      sendAsset: Asset.native(),
      sendMax: "200",
      destination: keypair.publicKey(),
      destAsset: USDC_ASSET,
      destAmount: budget,
    }),
  ]);
  const balance = await readUsdcBalance(keypair.publicKey());
  if (Number(balance) + 0.0000001 < Number(budget)) {
    throw new Error("The escrow account did not receive the USDC budget.");
  }
  return {
    publicKey: keypair.publicKey(),
    secret: keypair.secret(),
    fundTx,
    balance,
  };
}

export async function releaseUsdc(secret: string, destination: string, amount: string) {
  if (!destination.startsWith("G")) {
    throw new Error("This escrow pays a Stellar account. Contract wallets cannot receive classic USDC yet.");
  }
  const keypair = Keypair.fromSecret(secret);
  const destinationAccount = Keypair.fromPublicKey(destination);
  await loadAccount(destinationAccount.publicKey());
  const txHash = await submit(keypair, [
    Operation.payment({
      destination,
      asset: USDC_ASSET,
      amount,
    }),
  ]);
  return txHash;
}
