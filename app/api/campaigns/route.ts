import { NextResponse } from "next/server";
import { createCampaignRecord, ledgerError, listCampaigns } from "@/lib/ledger";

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
      requiresGithub?: boolean;
      requiresBadge?: string;
    };
    const project = body.project?.trim() ?? "";
    const name = body.name?.trim() ?? "";
    const summary = body.summary?.trim() ?? "";
    const minScore = Number(body.minScore);
    const voucherValue = Number(body.voucherValue);
    const supply = Number(body.supply);
    if (project.length < 2) return NextResponse.json({ error: "Project name needs at least 2 characters." }, { status: 400 });
    if (name.length < 3) return NextResponse.json({ error: "Campaign name needs at least 3 characters." }, { status: 400 });
    if (summary.length < 12) return NextResponse.json({ error: "Describe who the voucher is for." }, { status: 400 });
    if (!Number.isFinite(minScore) || minScore < 0 || minScore > 100) {
      return NextResponse.json({ error: "Passport score gate must be between 0 and 100." }, { status: 400 });
    }
    if (!Number.isFinite(voucherValue) || voucherValue < 1 || voucherValue > 500) {
      return NextResponse.json({ error: "Voucher value must be between 1 and 500 USDC." }, { status: 400 });
    }
    if (!Number.isInteger(supply) || supply < 1 || supply > 500) {
      return NextResponse.json({ error: "Supply must be a whole number from 1 to 500." }, { status: 400 });
    }

    const campaign = await createCampaignRecord({
      project,
      name,
      summary,
      minScore,
      voucherValue,
      supply,
      requiresGithub: Boolean(body.requiresGithub),
      requiresBadge: body.requiresBadge?.trim() ?? "",
    });
    return NextResponse.json(campaign, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: ledgerError(error) }, { status: 400 });
  }
}
