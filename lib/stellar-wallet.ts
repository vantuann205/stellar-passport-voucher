"use client";

import { Networks, StellarWalletsKit } from "@stellar-wallets-kit/kit";
import { defaultModules } from "@stellar-wallets-kit/kit/modules/utils";
import { STELLAR_NETWORK } from "@/lib/network";

export interface StellarWalletChoice {
  id: string;
  name: string;
  icon: string;
}

let ready = false;

function ensureKit() {
  if (ready) return;
  StellarWalletsKit.init({
    modules: defaultModules(),
    network: Networks.TESTNET,
  });
  ready = true;
}

const SHOWN_WALLETS = ["varial", "rabet", "lobstr", "xbull", "metamask"];

export function listStellarWallets(): StellarWalletChoice[] {
  ensureKit();
  const choices = defaultModules().map((module) => ({
    id: module.productId,
    name: module.productName,
    icon: module.productIcon,
  }));
  return SHOWN_WALLETS.flatMap((key) => {
    const match = choices.find((choice) => choice.name.toLowerCase().replace(/[^a-z0-9]/g, "") === key);
    return match ? [match] : [];
  });
}

export async function connectStellarWallet(moduleId: string) {
  ensureKit();
  StellarWalletsKit.setWallet(moduleId);
  const { address } = await StellarWalletsKit.fetchAddress();
  if (!address.startsWith("G") || address.length < 50) {
    throw new Error("That wallet did not return a Stellar account.");
  }
  const choice = listStellarWallets().find((item) => item.id === moduleId);
  return { address, label: choice?.name ?? "Stellar wallet" };
}

export async function signWalletAction(action: "claim" | "redeem", subject: string, address: string) {
  ensureKit();
  const message = `PassportPerks testnet\n${action}\n${subject}\n${address}`;
  const signed = await StellarWalletsKit.signMessage(message, {
    networkPassphrase: STELLAR_NETWORK.passphrase,
    address,
  });
  if (signed.signerAddress && signed.signerAddress !== address) {
    throw new Error("The signature came from a different account.");
  }
  return signed.signedMessage;
}

export async function disconnectStellarWallet() {
  if (!ready) return;
  await StellarWalletsKit.disconnect();
}
