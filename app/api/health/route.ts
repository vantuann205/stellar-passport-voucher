import { NextResponse } from "next/server";
import { healthCounts } from "@/lib/ledger";

export async function GET() {
  try {
    const counts = await healthCounts();
    return NextResponse.json({ ok: true, database: "neon", counts });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The ledger did not respond.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
