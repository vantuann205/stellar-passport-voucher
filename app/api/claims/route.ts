import { NextResponse } from "next/server";
import { assertWallet, claimRecord } from "@/lib/ledger";
import { failParts, guardMutate } from "@/lib/http";
import { edgeDrop } from "@/lib/edge-cache";

export async function POST(request: Request) {
  try {
    guardMutate(request, "claims", 30, 60 * 60 * 1000);
    const body = (await request.json()) as {
      contractId?: string;
      campaignId?: string;
      signature?: string;
    };
    const contractId = body.contractId?.trim() ?? "";
    const campaignId = body.campaignId?.trim() ?? "";
    const signature = body.signature?.trim() ?? "";
    if (!contractId || !campaignId) {
      return NextResponse.json({ error: "Claim needs a wallet and a campaign." }, { status: 400 });
    }
    await assertWallet(contractId, signature ? { action: "claim", subject: campaignId, signature } : undefined);
    const voucher = await claimRecord(contractId, campaignId);
    await edgeDrop(request, "/api/campaigns");
    return NextResponse.json({ ok: true, voucher });
  } catch (error) {
    const parts = failParts(error);
    return NextResponse.json({ ok: false, error: parts.error }, { status: parts.status });
  }
}
