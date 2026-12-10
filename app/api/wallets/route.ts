import { NextResponse } from "next/server";
import { ledgerError, upsertWallet } from "@/lib/ledger";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      label?: string;
      mode?: string;
      contractId?: string;
      credentialId?: string;
    };
    const label = body.label?.trim() ?? "";
    const contractId = body.contractId?.trim() ?? "";
    const mode = body.mode === "passkey" ? "passkey" : body.mode === "demo" ? "demo" : null;
    if (label.length < 2 || !contractId.startsWith("C") || contractId.length < 20 || !mode) {
      return NextResponse.json({ error: "The passkey wallet is missing a contract id." }, { status: 400 });
    }
    const wallet = await upsertWallet({
      label,
      mode,
      contractId,
      credentialId: body.credentialId?.trim() || undefined,
    });
    return NextResponse.json(wallet);
  } catch (error) {
    return NextResponse.json({ error: ledgerError(error) }, { status: 400 });
  }
}
