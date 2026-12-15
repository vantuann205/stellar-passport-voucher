import { readFileSync } from "node:fs";
import { Keypair } from "@stellar/stellar-sdk";
import { fundWithFriendbot, readUsdcBalance, swapXlmForUsdc, trustUsdc } from "../lib/usdc";

const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
for (const line of env.split(/\r?\n/)) {
  const cut = line.indexOf("=");
  if (cut < 1 || line.startsWith("#")) continue;
  const key = line.slice(0, cut).trim();
  const value = line.slice(cut + 1).trim();
  if (!process.env[key]) process.env[key] = value;
}

const wallet = Keypair.random();
await fundWithFriendbot(wallet.publicKey());
await trustUsdc(wallet);
const txHash = await swapXlmForUsdc(wallet, 0.2);
const usdc = await readUsdcBalance(wallet.publicKey());
console.log(JSON.stringify({ wallet: wallet.publicKey(), swapTx: txHash, usdc }, null, 2));
if (Number(usdc) < 0.2) process.exit(1);
