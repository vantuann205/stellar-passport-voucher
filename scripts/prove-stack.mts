import { readFileSync } from "node:fs";
import { Keypair } from "@stellar/stellar-sdk";
import { reflectorQuotes } from "../lib/reflector";
import { fundWithFriendbot, readUsdcBalance, swapXlmForUsdc, trustUsdc } from "../lib/usdc";
import { deployEscrow, escrowBalance, fundEscrowAsPlatform, getEscrow, releaseEscrow } from "../lib/trustless";
import { platformKey } from "../lib/platform";

const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
for (const line of env.split(/\r?\n/)) {
  const cut = line.indexOf("=");
  if (cut < 1 || line.startsWith("#")) continue;
  const key = line.slice(0, cut).trim();
  const value = line.slice(cut + 1).trim();
  if (!process.env[key]) process.env[key] = value;
}

const quotes = await reflectorQuotes();
console.log("reflector", {
  xlmUsd: quotes.xlm.usd,
  usdcUsd: quotes.usdc.usd,
  contract: quotes.xlm.contractId,
  timestamp: quotes.xlm.timestamp,
});

const platform = platformKey();
await fundWithFriendbot(platform.publicKey());
await trustUsdc(platform).catch(() => undefined);
await swapXlmForUsdc(platform, 1.2);
console.log("platform", platform.publicKey(), "usdc", await readUsdcBalance(platform.publicKey()));

const admin = Keypair.random();
const resolver = Keypair.random();
await fundWithFriendbot(admin.publicKey());
await fundWithFriendbot(resolver.publicKey());

const opened = await deployEscrow({
  engagementId: `pp-prove-${Date.now()}`,
  title: "PassportPerks prove",
  description: "Single-release Trustless Work escrow funded with testnet USDC.",
  amount: 0.5,
  receiver: platform.publicKey(),
  resolver: resolver.publicKey(),
});
const fundTx = await fundEscrowAsPlatform(opened.contractId, 0.5);
const escrow = { ...opened, fundTx };
console.log("escrow", escrow);
const locked = await escrowBalance(escrow.contractId);
console.log("locked", locked);
try {
  const snapshot = (await getEscrow(escrow.contractId)) as { roles?: unknown };
  console.log("roles", JSON.stringify(snapshot).slice(0, 400));
} catch (error) {
  console.log("roles skipped", error instanceof Error ? error.message : error);
}
const releaseTx = await releaseEscrow(escrow.contractId);
console.log("released", releaseTx);
const leftover = await escrowBalance(escrow.contractId);
console.log("leftover", leftover);
if (locked < 0.49) process.exit(1);
