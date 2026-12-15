import { NextResponse } from "next/server";
import { assertWallet, claimRecord, ledgerError } from "@/lib/ledger";

export async function POST(request: Request) {
  try {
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
    return NextResponse.json({ ok: true, voucher });
  } catch (error) {
    return NextResponse.json({ ok: false, error: ledgerError(error) }, { status: 400 });
  }
}
