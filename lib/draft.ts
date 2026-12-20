import { createHmac } from "node:crypto";
import { envVar } from "@/lib/cf-env";

export interface CampaignDraft {
  escrowId: string;
  issuer: string;
  held: number;
  budget: number;
  engagementId: string;
  resolver: string;
  receiver: string;
  project: string;
  name: string;
  summary: string;
  minScore: number;
  voucherValue: number;
  supply: number;
}

function secret() {
  const value = envVar("PLATFORM_SECRET");
  if (!value) throw new Error("PLATFORM_SECRET is not set.");
  return value;
}

export function sealDraft(draft: CampaignDraft) {
  const body = JSON.stringify(draft);
  const sig = createHmac("sha256", secret()).update(body).digest("hex");
  return Buffer.from(JSON.stringify({ body, sig }), "utf8").toString("base64url");
}

export function openDraft(token: string): CampaignDraft {
  let parsed: { body?: string; sig?: string };
  try {
    parsed = JSON.parse(Buffer.from(token, "base64url").toString("utf8")) as { body?: string; sig?: string };
  } catch {
    throw new Error("The fund session expired. Publish again.");
  }
  if (!parsed.body || !parsed.sig) throw new Error("The fund session expired. Publish again.");
  const expect = createHmac("sha256", secret()).update(parsed.body).digest("hex");
  if (expect !== parsed.sig) throw new Error("The fund session expired. Publish again.");
  return JSON.parse(parsed.body) as CampaignDraft;
}
