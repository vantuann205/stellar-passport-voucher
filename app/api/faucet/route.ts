import { NextResponse } from "next/server";
import { dripFaucet, ledgerError } from "@/lib/ledger";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { contractId?: string };
    const contractId = body.contractId?.trim() ?? "";
    if (!contractId.startsWith("G") && !contractId.startsWith("C")) {
      return NextResponse.json({ error: "Connect a wallet before using the faucet." }, { status: 400 });
    }
    const drip = await dripFaucet(contractId);
    return NextResponse.json({ ok: true, ...drip });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: ledgerError(error) }, { status: 400 });
  }
}
