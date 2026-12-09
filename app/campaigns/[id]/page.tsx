import type { Metadata } from "next";
import { ClaimPanel } from "@/components/app/ClaimPanel";

export const metadata: Metadata = {
  title: "Claim a voucher — PassportPerks",
  description: "Check a Stellar Passport profile and claim a voucher into a passkey wallet.",
};

export default async function ClaimPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ClaimPanel campaignId={id} />;
}
