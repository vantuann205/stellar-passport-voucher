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
const STELLAR_SNAP = "npm:stellar-snap";

let ready = false;
const MODULE_KEY = "spv-wallet-module";

function rememberModule(id: string) {
  try {
    window.sessionStorage.setItem(MODULE_KEY, id);
    window.localStorage.setItem(MODULE_KEY, id);
  } catch {
    /* ignore */
  }
}

function isMetaMaskWallet() {
  try {
    if (window.sessionStorage.getItem(MODULE_KEY) === "metamask") return true;
    if (window.localStorage.getItem(MODULE_KEY) === "metamask") return true;
    const raw = window.localStorage.getItem("spv-wallet");
    if (raw && JSON.parse(raw).label === "MetaMask") return true;
  } catch {
    /* ignore */
  }
  return false;
}

type EthereumProvider = {
  request: (args: { method: string; params?: unknown }) => Promise<unknown>;
  isMetaMask?: boolean;
  isAvalanche?: boolean;
  isCoreWallet?: boolean;
  providers?: EthereumProvider[];
};

function isMetaMaskInjected(provider: EthereumProvider) {
  if (!provider.isMetaMask) return false;
  if (provider.isAvalanche || provider.isCoreWallet) return false;
  return true;
}

function metamaskProvider() {
  const announced: Array<{ rdns?: string; provider: EthereumProvider }> = [];
  const onAnnounce = (event: Event) => {
    const detail = (event as CustomEvent).detail as { info?: { rdns?: string }; provider?: EthereumProvider };
    if (detail?.provider) announced.push({ rdns: detail.info?.rdns, provider: detail.provider });
  };
  window.addEventListener("eip6963:announceProvider", onAnnounce);
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  window.removeEventListener("eip6963:announceProvider", onAnnounce);
  const byRdns = announced.find((item) => item.rdns === "io.metamask" || item.rdns === "io.metamask.flask");
  if (byRdns) return byRdns.provider;

  const ethereum = (window as Window & { ethereum?: EthereumProvider }).ethereum;
  const list = [...(ethereum?.providers ?? []), ...(ethereum ? [ethereum] : [])];
  const metamask = list.find(isMetaMaskInjected);
  if (metamask) return metamask;

  if (ethereum) {
    throw new Error("Another wallet (Core) is handling connect instead of MetaMask. Disable Core Wallet or set MetaMask as the default Ethereum provider, unlock MetaMask on Ethereum Mainnet, then tap MetaMask again.");
  }
  throw new Error("Install MetaMask, unlock it, then tap MetaMask again.");
}

async function wakeMetamask() {
  const ethereum = metamaskProvider();
  await ethereum.request({ method: "eth_requestAccounts" });
  return ethereum;
}

async function invokeStellarSnap(method: string, params?: Record<string, unknown>) {
  const ethereum = await wakeMetamask();
  if (method === "connect") {
    return ethereum.request({
      method: "wallet_requestSnaps",
      params: { [STELLAR_SNAP]: {} },
    });
  }
  return ethereum.request({
    method: "wallet_invokeSnap",
    params: {
      snapId: STELLAR_SNAP,
      request: params ? { method, params } : { method },
    },
  });
}

function stellarAddress(value: unknown) {
  if (typeof value === "string" && value.startsWith("G") && value.length >= 56) return value;
  if (value && typeof value === "object" && "address" in value) {
    const address = String((value as { address: unknown }).address);
    if (address.startsWith("G") && address.length >= 56) return address;
  }
  throw new Error("MetaMask did not return a Stellar account.");
}

function signedXdr(value: unknown) {
  if (typeof value === "string" && value.length > 40) return value;
  if (value && typeof value === "object") {
    const record = value as { signedTxXdr?: string; xdr?: string; transaction?: string };
    const xdr = record.signedTxXdr || record.xdr || record.transaction;
    if (xdr) return xdr;
  }
  throw new Error("MetaMask did not sign the transaction.");
}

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

function errorText(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  if (!error || typeof error !== "object") return String(error ?? "");
  const record = error as {
    message?: string;
    ext?: string;
    data?: { message?: string };
    error?: { message?: string };
  };
  return record.message || record.data?.message || record.error?.message || record.ext || "";
}

function walletError(error: unknown, name = "That wallet") {
  const text = errorText(error);
  if (error instanceof Error && error.message && !/disconnected from all chains|unknown network passphrase/i.test(error.message)) {
    return error;
  }
  if (/disconnected from all chains/i.test(text)) {
    return new Error("Unlock MetaMask and select any Ethereum network (Ethereum Mainnet is fine). Then tap MetaMask again so the Stellar Snap can sign on testnet.");
  }
  if (/unknown network passphrase/i.test(text)) {
    return new Error("MetaMask's built-in Stellar chain is mainnet-only. Unlock MetaMask, stay on an Ethereum network, and allow the Stellar Snap for testnet.");
  }
  if (/copyable|expected a string/i.test(text)) {
    return new Error("MetaMask Stellar Snap could not show the signing prompt. Unlock MetaMask, then claim again.");
  }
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
    rememberModule(moduleId);
    if (moduleId === "metamask") {
      await invokeStellarSnap("connect");
      const address = stellarAddress(await invokeStellarSnap("getAddress", { testnet: true }));
      return { address, label: name };
    }
    StellarWalletsKit.setWallet(moduleId);
    const { address } = await StellarWalletsKit.fetchAddress();
    if (!address.startsWith("G") || address.length < 50) {
      throw new Error(`${name} did not return a Stellar account.`);
    }
    return { address, label: name };
  } catch (error) {
    if (moduleId !== "metamask") {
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
    }
    throw walletError(error, name);
  }
}

export async function signWalletAction(action: "claim" | "redeem" | "fund", subject: string, address: string) {
  ensureKit();
  const message = `PassportPerks testnet\n${action}\n${subject}\n${address}`;
  try {
    if (isMetaMaskWallet()) {
      // Stellar Snap signStr reads params.challenge (Copyable value). `message` alone renders undefined.
      const signed = await invokeStellarSnap("signStr", { challenge: message, message, testnet: true });
      if (signed === "not signed" || signed === false) throw new Error("Signing was cancelled in MetaMask.");
      const text =
        typeof signed === "string"
          ? signed
          : signed && typeof signed === "object" && "signedMessage" in signed
            ? String((signed as { signedMessage: unknown }).signedMessage)
            : signed && typeof signed === "object" && "proof" in signed
              ? String((signed as { proof: unknown }).proof)
              : "";
      if (!text || text === "undefined") throw new Error("MetaMask did not sign that action.");
      return text;
    }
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

export async function signTransactionXdr(xdr: string, address: string) {
  ensureKit();
  try {
    if (isMetaMaskWallet()) {
      return signedXdr(await invokeStellarSnap("signTransaction", { transaction: xdr, testnet: true }));
    }
    const signed = await StellarWalletsKit.signTransaction(xdr, {
      networkPassphrase: STELLAR_NETWORK.passphrase,
      address,
    });
    return signed.signedTxXdr;
  } catch (error) {
    throw walletError(error, "The connected wallet");
  }
}

export async function signUsdcTrustline(xdr: string, address: string) {
  ensureKit();
  try {
    const signedTxXdr =
      isMetaMaskWallet()
        ? signedXdr(await invokeStellarSnap("signTransaction", { transaction: xdr, testnet: true }))
        : (await StellarWalletsKit.signTransaction(xdr, {
            networkPassphrase: STELLAR_NETWORK.passphrase,
            address,
          })).signedTxXdr;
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
  rememberModule("");
  if (!ready) return;
  await StellarWalletsKit.disconnect();
}
