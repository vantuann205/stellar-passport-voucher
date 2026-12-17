import { contract } from "@stellar/stellar-sdk";
import { STELLAR_NETWORK } from "./network";
import { memo } from "./memo";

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
  return memo("reflector:client", 10 * 60_000, () =>
    contract.Client.from({
      contractId: REFLECTOR_ORACLE,
      networkPassphrase: STELLAR_NETWORK.passphrase,
      rpcUrl: STELLAR_NETWORK.rpcUrl,
    }) as Promise<contract.Client & ReflectorContract>,
  );
}

export async function reflectorQuotes() {
  return memo("reflector:quotes", 45_000, async () => {
    const oracle = await client();
    const decimalsCall = await oracle.decimals({}, { simulate: true });
    const decimals = Number(decimalsCall.result);
    const [xlmCall, usdcCall] = await Promise.all([
      oracle.lastprice({ asset: { tag: "Other", values: ["XLM"] } }, { simulate: true }),
      oracle.lastprice({ asset: { tag: "Other", values: ["USDC"] } }, { simulate: true }),
    ]);
    function quote(symbol: string, priceCall: { result: PriceData | null }): OracleQuote {
      const row = priceCall.result;
      if (!row) throw new Error(`Reflector has no ${symbol} quote on testnet.`);
      const usd = Number(row.price) / 10 ** decimals;
      if (!Number.isFinite(usd) || usd <= 0) throw new Error(`Reflector returned a bad ${symbol} price.`);
      return { asset: symbol, usd, timestamp: Number(row.timestamp), decimals, contractId: REFLECTOR_ORACLE };
    }
    const xlm = quote("XLM", xlmCall);
    const usdc = quote("USDC", usdcCall);
    return { xlm, usdc, xlmPerUsdc: usdc.usd / xlm.usd };
  });
}

export function xlmToCoverUsdc(usdcAmount: number, xlmUsd: number, cushion = 2.4) {
  if (xlmUsd <= 0) throw new Error("XLM quote is missing.");
  return Math.max(3, (usdcAmount / xlmUsd) * cushion);
}
