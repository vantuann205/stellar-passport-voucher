import { NextResponse } from "next/server";
import { reflectorQuotes, xlmToCoverUsdc } from "@/lib/reflector";
import { jsonCached } from "@/lib/http";

export async function GET() {
  try {
    const quotes = await reflectorQuotes();
    return jsonCached({
      xlmUsd: quotes.xlm.usd,
      usdcUsd: quotes.usdc.usd,
      xlmPerUsdc: quotes.xlmPerUsdc,
      xlmForOneUsdc: xlmToCoverUsdc(1, quotes.xlm.usd),
      contract: quotes.xlm.contractId,
      timestamp: quotes.xlm.timestamp,
    }, 30);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Reflector did not respond.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
