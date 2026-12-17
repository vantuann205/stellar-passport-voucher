import { NextResponse } from "next/server";
import { healthCounts } from "@/lib/ledger";
import { reflectorQuotes } from "@/lib/reflector";
import { trustlessConfigured } from "@/lib/trustless";

export async function GET() {
  try {
    const counts = await healthCounts();
    const quotes = await reflectorQuotes().catch(() => null);
    return NextResponse.json({
      ok: true,
      database: "neon",
      counts,
      reflector: quotes
        ? { xlmUsd: quotes.xlm.usd, usdcUsd: quotes.usdc.usd, contract: quotes.xlm.contractId }
        : null,
      trustlessWork: await trustlessConfigured(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The ledger did not respond.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
