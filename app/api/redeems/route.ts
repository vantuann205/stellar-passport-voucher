import { NextResponse } from "next/server";
import { assertPasskeyWallet, ledgerError, redeemRecord } from "@/lib/ledger";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { contractId?: string; voucherId?: string };
    const contractId = body.contractId?.trim() ?? "";
    const voucherId = body.voucherId?.trim() ?? "";
    if (!contractId || !voucherId) {
      return NextResponse.json({ error: "Redeem needs a wallet and a voucher." }, { status: 400 });
    }
    await assertPasskeyWallet(contractId);
    const amount = await redeemRecord(contractId, voucherId);
    return NextResponse.json({ ok: true, amount });
  } catch (error) {
    return NextResponse.json({ ok: false, error: ledgerError(error) }, { status: 400 });
  }
}
