import { NextResponse } from "next/server";
import { assertWallet, redeemRecord } from "@/lib/ledger";
import { failParts, guardMutate } from "@/lib/http";
import { edgeDrop } from "@/lib/edge-cache";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    guardMutate(request, "redeems", 20, 60 * 60 * 1000);
    const body = (await request.json()) as { contractId?: string; voucherId?: string; signature?: string };
    const contractId = body.contractId?.trim() ?? "";
    const voucherId = body.voucherId?.trim() ?? "";
    const signature = body.signature?.trim() ?? "";
    if (!contractId || !voucherId) {
      return NextResponse.json({ error: "Redeem needs a wallet and a voucher." }, { status: 400 });
    }
    await assertWallet(contractId, signature ? { action: "redeem", subject: voucherId, signature } : undefined);
    const paid = await redeemRecord(contractId, voucherId);
    await edgeDrop(request, "/api/campaigns");
    return NextResponse.json({ ok: true, amount: paid.amount, txHash: paid.txHash });
  } catch (error) {
    const parts = failParts(error);
    return NextResponse.json({ ok: false, error: parts.error }, { status: parts.status });
  }
}
