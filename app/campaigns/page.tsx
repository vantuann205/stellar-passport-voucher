import type { Metadata } from "next";
import { CampaignBoard } from "@/components/app/CampaignBoard";

export const metadata: Metadata = {
  title: "Campaigns — PassportPerks",
  description: "Stellar Passport voucher campaigns with escrowed USDC budgets.",
};

export default function CampaignsPage() {
  return <CampaignBoard />;
}
