import { contract } from "@stellar/stellar-sdk";
import { STELLAR_NETWORK } from "./network";

export const REFLECTOR_ORACLE = STELLAR_NETWORK.reflectorOracle;

interface PriceData {
  price: bigint;
  timestamp: bigint;
}

interface ReflectorContract {
  lastprice: (args: { asset: { tag: "Other"; values: [string] } }, options?: { simulate?: boolean }) => Promise<{ result: PriceData | null }>;
  decimals: (args?: Record<string, never>, options?: { simulate?: boolean }) => Promise<{ result: number }>;
}

export interface OracleQuote {
  asset: string;
  usd: number;
  timestamp: number;
  decimals: number;
  contractId: string;
}

async function client() {
  return contract.Client.from({
    contractId: REFLECTOR_ORACLE,
    networkPassphrase: STELLAR_NETWORK.passphrase,
    rpcUrl: STELLAR_NETWORK.rpcUrl,
  }) as Promise<contract.Client & ReflectorContract>;
}

async function lastUsd(symbol: string): Promise<OracleQuote> {
  const oracle = await client();
  const decimalsCall = await oracle.decimals({}, { simulate: true });
  const priceCall = await oracle.lastprice({ asset: { tag: "Other", values: [symbol] } }, { simulate: true });
  const decimals = Number(decimalsCall.result);
  const quote = priceCall.result;
  if (!quote) throw new Error(`Reflector has no ${symbol} quote on testnet.`);
  const usd = Number(quote.price) / 10 ** decimals;
  if (!Number.isFinite(usd) || usd <= 0) throw new Error(`Reflector returned a bad ${symbol} price.`);
  return {
    asset: symbol,
    usd,
    timestamp: Number(quote.timestamp),
    decimals,
    contractId: REFLECTOR_ORACLE,
  };
}

export async function reflectorQuotes() {
  const [xlm, usdc] = await Promise.all([lastUsd("XLM"), lastUsd("USDC")]);
  return { xlm, usdc, xlmPerUsdc: usdc.usd / xlm.usd };
}

export function xlmToCoverUsdc(usdcAmount: number, xlmUsd: number, cushion = 2.4) {
  if (xlmUsd <= 0) throw new Error("XLM quote is missing.");
  return Math.max(3, (usdcAmount / xlmUsd) * cushion);
}
