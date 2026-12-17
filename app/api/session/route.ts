import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/ledger";
import { jsonCached } from "@/lib/http";

export async function GET(request: NextRequest) {
  try {
    const contractId = request.nextUrl.searchParams.get("contractId");
    const session = await getSession(contractId);
    return jsonCached(session, 4);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The ledger did not respond.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
