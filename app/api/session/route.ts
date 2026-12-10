import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/ledger";

export async function GET(request: NextRequest) {
  try {
    const contractId = request.nextUrl.searchParams.get("contractId");
    const session = await getSession(contractId);
    return NextResponse.json(session);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The ledger did not respond.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
