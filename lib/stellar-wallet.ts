"use client";

import { Networks, StellarWalletsKit } from "@stellar-wallets-kit/kit";
import { defaultModules } from "@stellar-wallets-kit/kit/modules/utils";
import { STELLAR_NETWORK } from "@/lib/network";

export interface StellarWalletChoice {
  id: string;
  name: string;
  icon: string;
  url: string;
}

const ALLOWED = ["varial", "rabet", "lobstr", "xbull", "metamask"] as const;

let ready = false;

function allowedModules() {
  return defaultModules({
    filterBy: (module) => ALLOWED.includes(module.productId as (typeof ALLOWED)[number]),
  });
}

function ensureKit() {
  if (ready) return;
  StellarWalletsKit.init({
    modules: allowedModules(),
    network: Networks.TESTNET,
  });
  ready = true;
}

function walletError(error: unknown, name = "That wallet") {
  if (error instanceof Error && error.message) return error;
  const record = error as { message?: string; ext?: string } | undefined;
  const text = record?.message || record?.ext || "";
  if (/not (installed|connected)|is not connected/i.test(text)) {
    return new Error(`${name} is not installed or not unlocked. Install the extension, unlock it, allow this site, then tap connect again.`);
  }
  if (text) return new Error(text);
  return new Error(`${name} did not connect. Unlock the extension, allow this site, and try again.`);
}

export function listStellarWallets(): StellarWalletChoice[] {
  ensureKit();
  const modules = allowedModules();
  return ALLOWED.flatMap((id) => {
    const module = modules.find((item) => item.productId === id);
    if (!module) return [];
    return [
      {
        id: module.productId,
        name: module.productName,
        icon: module.productIcon,
        url: module.productUrl,
      },
    ];
  });
}

export async function connectStellarWallet(moduleId: string) {
  ensureKit();
  const choice = listStellarWallets().find((item) => item.id === moduleId);
  const name = choice?.name ?? "That wallet";
  try {
    StellarWalletsKit.setWallet(moduleId);
    const { address } = await StellarWalletsKit.fetchAddress();
    if (!address.startsWith("G") || address.length < 50) {
      throw new Error(`${name} did not return a Stellar account.`);
    }
    return { address, label: name };
  } catch (error) {
    try {
      const supported = await StellarWalletsKit.refreshSupportedWallets();
      const meta = supported.find((item) => item.id === moduleId);
      if (meta && !meta.isAvailable) {
        if (choice?.url) window.open(choice.url, "_blank", "noopener,noreferrer");
        throw new Error(`Install ${name} (${choice?.url ?? "the wallet site"}), unlock it, then tap connect again.`);
      }
    } catch (hint) {
      if (hint instanceof Error && hint.message.startsWith("Install ")) throw hint;
    }
    throw walletError(error, name);
  }
}

export async function signWalletAction(action: "claim" | "redeem", subject: string, address: string) {
  ensureKit();
  const message = `PassportPerks testnet\n${action}\n${subject}\n${address}`;
  try {
    const signed = await StellarWalletsKit.signMessage(message, {
      networkPassphrase: STELLAR_NETWORK.passphrase,
      address,
    });
    if (signed.signerAddress && signed.signerAddress !== address) {
      throw new Error("The signature came from a different account.");
    }
    return signed.signedMessage;
  } catch (error) {
    throw walletError(error, "The connected wallet");
  }
}

export async function signUsdcTrustline(xdr: string, address: string) {
  ensureKit();
  try {
    const { signedTxXdr } = await StellarWalletsKit.signTransaction(xdr, {
      networkPassphrase: STELLAR_NETWORK.passphrase,
      address,
    });
    const response = await fetch(`${STELLAR_NETWORK.horizonUrl}/transactions`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: `tx=${encodeURIComponent(signedTxXdr)}`,
    });
    const body = (await response.json()) as { hash?: string; title?: string; detail?: string };
    if (!response.ok) {
      throw new Error(body.detail || body.title || "Horizon rejected the Circle USDC trustline.");
    }
    return body.hash ?? "";
  } catch (error) {
    throw walletError(error, "The connected wallet");
  }
}

export async function disconnectStellarWallet() {
  if (!ready) return;
  await StellarWalletsKit.disconnect();
}
