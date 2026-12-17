import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/ledger";
import { jsonCached } from "@/lib/http";

export async function GET(request: NextRequest) {
  try {
    const contractId = request.nextUrl.searchParams.get("contractId");
    const live = request.nextUrl.searchParams.get("live") === "1";
    const session = await getSession(contractId, live);
    return jsonCached(session, live ? 4 : 12);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The ledger did not respond.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
