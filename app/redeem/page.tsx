import type { Metadata } from "next";
import { RedeemPanel } from "@/components/app/RedeemPanel";

export const metadata: Metadata = {
  title: "Redeem — PassportPerks",
  description: "Redeem a Passport voucher once and release its escrow milestone.",
};

export default function RedeemPage() {
  return <RedeemPanel />;
}
