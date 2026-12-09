import type { Metadata } from "next";
import { WalletPanel } from "@/components/app/WalletPanel";

export const metadata: Metadata = {
  title: "Passkey wallet — PassportPerks",
  description: "Create a Stellar smart wallet with a passkey and hold claimed vouchers.",
};

export default function WalletPage() {
  return <WalletPanel />;
}
