"use client";

import { PasskeyKit, SACClient } from "passkey-kit";
import { IndexedDBStorage } from "passkey-kit/storage";
import { STELLAR_NETWORK } from "@/lib/network";

export interface DeployedWallet {
  label: string;
  contractId: string;
  credentialId: string;
  creationTx: string;
}

let kit: PasskeyKit | undefined;
let storage: IndexedDBStorage | undefined;

function passkeyStorage() {
  if (typeof window === "undefined") throw new Error("Passkey Kit runs in the browser.");
  storage ??= new IndexedDBStorage();
  return storage;
}

function passkeyKit() {
  if (typeof window === "undefined") throw new Error("Passkey Kit runs in the browser.");
  if (!kit) {
    kit = new PasskeyKit({
      rpcUrl: STELLAR_NETWORK.rpcUrl,
      networkPassphrase: STELLAR_NETWORK.passphrase,
      walletWasmHash: STELLAR_NETWORK.walletWasmHash,
      horizonUrl: STELLAR_NETWORK.horizonUrl,
      storage: passkeyStorage(),
      timeoutInSeconds: 30,
    });
  }
  return kit;
}

export async function listStoredPasskeys() {
  try {
    return await passkeyStorage().getAll();
  } catch {
    return [];
  }
}

export async function forgetStoredPasskey(keyId: string) {
  await passkeyStorage().delete(keyId);
}

export async function openStoredWallet(keyId: string): Promise<DeployedWallet> {
  try {
    const stored = await passkeyStorage().get(keyId);
    const connected = await passkeyKit().connectWallet({ keyId });
    const creationTx = stored?.creationTransactionHash?.trim().toLowerCase() ?? "";
    if (!/^[0-9a-f]{64}$/.test(creationTx)) {
      throw new Error("This Hello wallet is on the device but the deploy hash is missing. Create it once more on this browser, then reopen it from the list.");
    }
    return {
      label: stored?.nickname || "Passkey wallet",
      contractId: connected.contractId,
      credentialId: connected.keyIdBase64,
      creationTx,
    };
  } catch (error) {
    throw passkeyFailure(error);
  }
}

function describePasskeyError(error: unknown) {
  const parts: string[] = [];
  let current: unknown = error;
  for (let i = 0; i < 4 && current; i += 1) {
    if (current instanceof Error) {
      parts.push(current.message);
      current = current.cause;
      continue;
    }
    if (typeof current === "object") {
      try {
        parts.push(JSON.stringify(current));
      } catch {
        parts.push(String(current));
      }
      break;
    }
    parts.push(String(current));
    break;
  }
  return parts.filter(Boolean).join(" — ");
}

export function passkeyFailure(error: unknown) {
  const text = describePasskeyError(error);
  if (/did not match the provided type|cannot interpret .+ as ScVal/i.test(text)) {
    return new Error(
      "Windows Hello accepted the PIN, but the smart wallet could not be built (Stellar SDK mismatch). Refresh this page and tap Windows Hello again.",
    );
  }
  if (/invalid domain|127\.0\.0\.1 is an invalid domain|not supported|notallowederror|securityerror/i.test(text)) {
    return new Error(
      "Windows Hello cannot use 127.0.0.1. Open https://perks.dpaii.id.vn/wallet (or http://localhost:4317), then tap Windows Hello and enter the PIN.",
    );
  }
  if (/abort|cancel|not allowed/i.test(text)) {
    return new Error("Windows Hello was cancelled. Tap Windows Hello again and enter the device PIN.");
  }
  return new Error(text || "The passkey prompt failed.");
}

async function rejected(response: Response) {
  const body = (await response.json()) as { error?: string; hash?: string };
  if (!response.ok) throw new Error(body.error || "The smart wallet was not deployed.");
  return body;
}

export async function createSmartWallet(): Promise<DeployedWallet> {
  const account = passkeyKit();
  try {
    const created = await account.createWallet("PassportPerks", "builder@passportperks.app", {
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        residentKey: "preferred",
        userVerification: "required",
      },
    });

    const submitted = await rejected(
      await fetch("/api/wallets/deploy", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ signedTx: created.signedTx }),
      }),
    );
    const creationTx = submitted.hash?.trim().toLowerCase() ?? "";
    if (!/^[0-9a-f]{64}$/.test(creationTx)) throw new Error("The relayer did not return a transaction hash.");

    await account.confirmWalletCreation(created, creationTx);
    return {
      label: "Passkey wallet",
      contractId: created.contractId,
      credentialId: created.keyIdBase64,
      creationTx,
    };
  } catch (error) {
    throw passkeyFailure(error);
  }
}

export async function unlockSmartWallet(credentialId: string, contractId: string) {
  const account = passkeyKit();
  try {
    const connected = await account.connectWallet({ keyId: credentialId });
    if (connected.contractId !== contractId) {
      throw new Error("This passkey belongs to a different smart wallet.");
    }
    return connected.contractId;
  } catch (error) {
    throw passkeyFailure(error);
  }
}

export async function transferUsdcFromPasskey(credentialId: string, from: string, to: string, amount: number) {
  const account = passkeyKit();
  try {
    await account.connectWallet({ keyId: credentialId });
    const sac = new SACClient({
      networkPassphrase: STELLAR_NETWORK.passphrase,
      rpcUrl: STELLAR_NETWORK.rpcUrl,
    }).getSACClient(STELLAR_NETWORK.usdcSac);
    const txn = await sac.transfer({
      from,
      to,
      amount: BigInt(Math.round(amount * 10_000_000)),
    });
    const signed = await account.sign(txn);
    const submitted = await rejected(
      await fetch("/api/wallets/deploy", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ signedTx: signed.toXDR() }),
      }),
    );
    return submitted.hash ?? "";
  } catch (error) {
    throw passkeyFailure(error);
  }
}
