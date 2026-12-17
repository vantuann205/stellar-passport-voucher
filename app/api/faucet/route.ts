import { NextResponse } from "next/server";
import { dripFaucet } from "@/lib/ledger";
import { apiFail, clientKey, guardMutate, rateLimit } from "@/lib/http";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    guardMutate(request, "faucet", 3, 60 * 60 * 1000);
    const body = (await request.json()) as { contractId?: string };
    const contractId = body.contractId?.trim() ?? "";
    if (!contractId.startsWith("G") && !contractId.startsWith("C")) {
      return NextResponse.json({ error: "Connect a wallet before using the faucet." }, { status: 400 });
    }
    rateLimit(`faucet-wallet:${contractId}`, 2, 30 * 60 * 1000);
    rateLimit(`faucet-ip-wallet:${clientKey(request)}:${contractId}`, 2, 30 * 60 * 1000);
    const drip = await dripFaucet(contractId);
    return NextResponse.json({ ok: true, ...drip });
  } catch (error) {
    console.error(error);
    return apiFail(error);
  }
}
