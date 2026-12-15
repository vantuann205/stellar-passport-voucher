import { NextResponse } from "next/server";
import { assertWallet, ledgerError, redeemRecord } from "@/lib/ledger";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { contractId?: string; voucherId?: string; signature?: string };
    const contractId = body.contractId?.trim() ?? "";
    const voucherId = body.voucherId?.trim() ?? "";
    const signature = body.signature?.trim() ?? "";
    if (!contractId || !voucherId) {
      return NextResponse.json({ error: "Redeem needs a wallet and a voucher." }, { status: 400 });
    }
    await assertWallet(contractId, signature ? { action: "redeem", subject: voucherId, signature } : undefined);
    const paid = await redeemRecord(contractId, voucherId);
    return NextResponse.json({ ok: true, amount: paid.amount, txHash: paid.txHash });
  } catch (error) {
    return NextResponse.json({ ok: false, error: ledgerError(error) }, { status: 400 });
  }
}
