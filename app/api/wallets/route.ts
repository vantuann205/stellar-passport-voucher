import { NextResponse } from "next/server";
import { upsertWallet } from "@/lib/ledger";
import { STELLAR_NETWORK } from "@/lib/network";
import { assertWalletBirth } from "@/lib/passkey-server";
import { apiFail, guardMutate } from "@/lib/http";

export async function POST(request: Request) {
  try {
    guardMutate(request, "wallets", 20, 60 * 60 * 1000);
    const body = (await request.json()) as {
      label?: string;
      contractId?: string;
      credentialId?: string;
      creationTx?: string;
    };
    const label = body.label?.trim() ?? "";
    const contractId = body.contractId?.trim() ?? "";
    const credentialId = body.credentialId?.trim() ?? "";
    const creationTx = body.creationTx?.trim().toLowerCase() ?? "";
    if (label.length < 2 || !contractId.startsWith("C") || contractId.length < 20 || credentialId.length < 8) {
      return NextResponse.json({ error: "The passkey wallet is missing a contract id." }, { status: 400 });
    }
    if (!/^[0-9a-f]{64}$/.test(creationTx)) {
      return NextResponse.json({ error: "The wallet deployment transaction is missing." }, { status: 400 });
    }
    await assertWalletBirth(contractId, credentialId, creationTx);
    const wallet = await upsertWallet({
      label,
      mode: "passkey",
      contractId,
      credentialId,
      creationTx,
      network: STELLAR_NETWORK.name,
    });
    return NextResponse.json(wallet);
  } catch (error) {
    return apiFail(error);
  }
}
