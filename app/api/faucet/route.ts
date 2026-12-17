import { NextResponse } from "next/server";
import { dripFaucet } from "@/lib/ledger";
import { apiFail, assertSameOrigin, clientKey, guardMutate, rateLimit } from "@/lib/http";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = (await request.json()) as { contractId?: string };
    const contractId = body.contractId?.trim() ?? "";
    if (!contractId.startsWith("G") && !contractId.startsWith("C")) {
      return NextResponse.json({ error: "Connect a wallet before using the faucet." }, { status: 400 });
    }
    const gate = await dripFaucet(contractId, "gate");
    if ("needTrustline" in gate && gate.needTrustline) {
      return NextResponse.json({ ok: false, ...gate }, { status: 409 });
    }
    if ("note" in gate && "usdc" in gate) {
      return NextResponse.json({ ok: true, ...gate });
    }
    guardMutate(request, "faucet", 8, 60 * 60 * 1000);
    rateLimit(`faucet-wallet:${contractId}`, 6, 30 * 60 * 1000);
    rateLimit(`faucet-ip-wallet:${clientKey(request)}:${contractId}`, 6, 30 * 60 * 1000);
    const drip = await dripFaucet(contractId, "pay");
    if ("needTrustline" in drip && drip.needTrustline) {
      return NextResponse.json({ ok: false, ...drip }, { status: 409 });
    }
    return NextResponse.json({ ok: true, ...drip });
  } catch (error) {
    console.error(error);
    return apiFail(error);
  }
}
