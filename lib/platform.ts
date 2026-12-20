import { Keypair } from "@stellar/stellar-sdk";
import { envVar } from "@/lib/cf-env";
import { fundWithFriendbot, hasUsdcTrustline, swapXlmForUsdc, trustUsdc } from "./usdc";

const NAME = "PassportPerks platform";

export function platformKey() {
  const secret = envVar("PLATFORM_SECRET");
  if (!secret) throw new Error("PLATFORM_SECRET is not set.");
  return Keypair.fromSecret(secret);
}

export async function ensurePlatform() {
  const key = platformKey();
  if (await hasUsdcTrustline(key.publicKey())) {
    return { label: NAME, address: key.publicKey() };
  }
  await fundWithFriendbot(key.publicKey()).catch(() => undefined);
  await trustUsdc(key).catch(() => undefined);
  return { label: NAME, address: key.publicKey() };
}

export async function fundPlatformUsdc(amount: number) {
  const key = await ensurePlatform();
  const pair = platformKey();
  const txHash = await swapXlmForUsdc(pair, amount);
  return { ...key, fundTx: txHash };
}
