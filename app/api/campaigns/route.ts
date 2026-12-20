import { NextResponse } from "next/server";
import { assertWallet, finishCampaignRecord, listCampaigns, startCampaignRecord } from "@/lib/ledger";
import { apiFail, guardMutate, jsonCached } from "@/lib/http";
import { edgeDrop, edgeMatch, edgePut } from "@/lib/edge-cache";

export const maxDuration = 60;

const LIST_PATH = "/api/campaigns";

export async function GET(request: Request) {
  try {
    const live = new URL(request.url).searchParams.get("live") === "1";
    if (!live) {
      const hit = await edgeMatch(request, LIST_PATH);
      if (hit) return hit;
    }
    const response = jsonCached(await listCampaigns({ live }), live ? 5 : 30, live ? "private" : "public");
    if (!live) await edgePut(request, LIST_PATH, response);
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "The ledger did not respond.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    guardMutate(request, "campaigns", 12, 60 * 60 * 1000);
    const body = (await request.json()) as {
      project?: string;
      name?: string;
      summary?: string;
      minScore?: number;
      voucherValue?: number;
      supply?: number;
      contractId?: string;
      signature?: string;
      draft?: string;
      signedFundXdr?: string;
      paid?: boolean;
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
    if (!Number.isFinite(voucherValue) || voucherValue < 0.1 || voucherValue > 2) {
      return NextResponse.json({ error: "Voucher value must be between 0.1 and 2 USDC on testnet." }, { status: 400 });
    }
    if (!Number.isInteger(supply) || supply < 1) {
      return NextResponse.json({ error: "Supply must be a whole number of at least 1." }, { status: 400 });
    }

    const contractId = body.contractId?.trim() ?? "";
    if (!contractId) return NextResponse.json({ error: "Connect a wallet with USDC before funding a drop." }, { status: 400 });
    const signature = body.signature?.trim() ?? "";
    const draft = body.draft?.trim() ?? "";
    if (draft) {
      const campaign = await finishCampaignRecord({
        draft,
        signedFundXdr: body.signedFundXdr,
        paid: body.paid === true,
      });
      await edgeDrop(request, LIST_PATH);
      return NextResponse.json(campaign, { status: 201 });
    }
    await assertWallet(
      contractId,
      contractId.startsWith("G") ? { action: "fund", subject: `${name}:${supply}`, signature } : undefined,
    );
    const started = await startCampaignRecord({
      project,
      name,
      summary,
      minScore,
      voucherValue,
      supply,
      contractId,
    });
    return NextResponse.json(started);
  } catch (error) {
    console.error(error);
    return apiFail(error);
  }
}
