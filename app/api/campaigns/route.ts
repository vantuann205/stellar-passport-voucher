import { NextResponse } from "next/server";
import { createCampaignRecord, ledgerError, listCampaigns } from "@/lib/ledger";

export const maxDuration = 60;

export async function GET() {
  try {
    return NextResponse.json(await listCampaigns());
  } catch (error) {
    const message = error instanceof Error ? error.message : "The ledger did not respond.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      project?: string;
      name?: string;
      summary?: string;
      minScore?: number;
      voucherValue?: number;
      supply?: number;
      receiver?: string;
    };
    const project = body.project?.trim() ?? "";
    const name = body.name?.trim() ?? "";
    const summary = body.summary?.trim() ?? "";
    const minScore = Number(body.minScore);
    const voucherValue = Number(body.voucherValue);
    const supply = Number(body.supply);
    const receiver = body.receiver?.trim() ?? "";
    if (project.length < 2) return NextResponse.json({ error: "Project name needs at least 2 characters." }, { status: 400 });
    if (name.length < 3) return NextResponse.json({ error: "Campaign name needs at least 3 characters." }, { status: 400 });
    if (summary.length < 12) return NextResponse.json({ error: "Describe who the voucher is for." }, { status: 400 });
    if (!Number.isFinite(minScore) || minScore < 0 || minScore > 100) {
      return NextResponse.json({ error: "Passport score gate must be between 0 and 100." }, { status: 400 });
    }
    if (!Number.isFinite(voucherValue) || voucherValue < 0.1 || voucherValue > 2) {
      return NextResponse.json({ error: "Voucher value must be between 0.1 and 2 USDC on testnet." }, { status: 400 });
    }
    if (!Number.isInteger(supply) || supply < 1 || supply > 5) {
      return NextResponse.json({ error: "Supply must be a whole number from 1 to 5." }, { status: 400 });
    }
    if (!/^G[A-Z2-7]{55}$/.test(receiver)) {
      return NextResponse.json({ error: "Payout must be a 56-character Stellar G account." }, { status: 400 });
    }

    const campaign = await createCampaignRecord({
      project,
      name,
      summary,
      minScore,
      voucherValue,
      supply,
      receiver,
    });
    return NextResponse.json(campaign, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: ledgerError(error) }, { status: 400 });
  }
}
