import type { Metadata } from "next";
import { CreateCampaignForm } from "@/components/app/CreateCampaignForm";

export const metadata: Metadata = {
  title: "Fund a campaign — PassportPerks",
  description: "Deposit a voucher budget into escrow and set Stellar Passport gates.",
};

export default function NewCampaignPage() {
  return <CreateCampaignForm />;
}
