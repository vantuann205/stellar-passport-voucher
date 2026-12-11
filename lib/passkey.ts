"use client";

import { PasskeyKit } from "passkey-kit";
import { IndexedDBStorage } from "passkey-kit/storage";
import { STELLAR_NETWORK } from "@/lib/network";

export interface DeployedWallet {
  label: string;
  contractId: string;
  credentialId: string;
  creationTx: string;
}

let kit: PasskeyKit | undefined;

function passkeyKit() {
  if (typeof window === "undefined") throw new Error("Passkey Kit runs in the browser.");
  if (!kit) {
    kit = new PasskeyKit({
      rpcUrl: STELLAR_NETWORK.rpcUrl,
      networkPassphrase: STELLAR_NETWORK.passphrase,
      walletWasmHash: STELLAR_NETWORK.walletWasmHash,
      horizonUrl: STELLAR_NETWORK.horizonUrl,
      storage: new IndexedDBStorage(),
      timeoutInSeconds: 30,
    });
  }
  return kit;
}

async function rejected(response: Response) {
  const body = (await response.json()) as { error?: string; hash?: string };
  if (!response.ok) throw new Error(body.error || "The smart wallet was not deployed.");
  return body;
}

export async function createSmartWallet(): Promise<DeployedWallet> {
  const account = passkeyKit();
  const created = await account.createWallet("PassportPerks", "builder@passportperks.app", {
    authenticatorSelection: {
      authenticatorAttachment: "platform",
      residentKey: "required",
      userVerification: "preferred",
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
}

export async function unlockSmartWallet(credentialId: string, contractId: string) {
  const account = passkeyKit();
  const connected = await account.connectWallet({ keyId: credentialId });
  if (connected.contractId !== contractId) {
    throw new Error("This passkey belongs to a different smart wallet.");
  }
  return connected.contractId;
}
