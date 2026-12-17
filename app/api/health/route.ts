import { NextResponse } from "next/server";
import { healthCounts } from "@/lib/ledger";
import { reflectorQuotes } from "@/lib/reflector";
import { trustlessConfigured } from "@/lib/trustless";
import { jsonCached } from "@/lib/http";

export async function GET() {
  try {
    const [counts, quotes, trustlessWork] = await Promise.all([
      healthCounts(),
      reflectorQuotes().catch(() => null),
      trustlessConfigured(),
    ]);
    return jsonCached({
      ok: true,
      database: "neon",
      counts,
      reflector: quotes
        ? { xlmUsd: quotes.xlm.usd, usdcUsd: quotes.usdc.usd, contract: quotes.xlm.contractId }
        : null,
      trustlessWork,
    }, 8);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The ledger did not respond.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
