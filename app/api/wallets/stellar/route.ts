import { NextResponse } from "next/server";
import { Keypair } from "@stellar/stellar-sdk";
import { ledgerError, upsertWallet } from "@/lib/ledger";
import { STELLAR_NETWORK } from "@/lib/network";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { label?: string; address?: string };
    const label = body.label?.trim() ?? "";
    const address = body.address?.trim() ?? "";
    if (label.length < 2) {
      return NextResponse.json({ error: "Name the wallet that just connected." }, { status: 400 });
    }
    try {
      Keypair.fromPublicKey(address);
    } catch {
      return NextResponse.json({ error: "That is not a Stellar account address." }, { status: 400 });
    }
    const wallet = await upsertWallet({
      label,
      mode: "stellar",
      contractId: address,
      network: STELLAR_NETWORK.name,
    });
    return NextResponse.json(wallet);
  } catch (error) {
    return NextResponse.json({ error: ledgerError(error) }, { status: 400 });
  }
}
