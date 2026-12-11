import { NextResponse } from "next/server";
import { assertPasskeyWallet, claimRecord, ledgerError } from "@/lib/ledger";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      contractId?: string;
      campaignId?: string;
      passportHandle?: string;
    };
    const contractId = body.contractId?.trim() ?? "";
    const campaignId = body.campaignId?.trim() ?? "";
    const passportHandle = body.passportHandle?.trim() ?? "";
    if (!contractId || !campaignId || !passportHandle) {
      return NextResponse.json({ error: "Claim needs a wallet, a campaign, and a Passport handle." }, { status: 400 });
    }
    await assertPasskeyWallet(contractId);
    const voucher = await claimRecord(contractId, campaignId, passportHandle);
    return NextResponse.json({ ok: true, voucher });
  } catch (error) {
    return NextResponse.json({ ok: false, error: ledgerError(error) }, { status: 400 });
  }
}
