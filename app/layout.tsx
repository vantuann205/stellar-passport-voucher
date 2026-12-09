import type { Metadata, Viewport } from "next";
import "./globals.css";

const title = "PassportPerks — Stellar Passport vouchers";
const description =
  "Projects on Stellar fund reward vouchers for verified Passport builders. Passkey Kit signs the claim. Trustless Work holds the budget until redeem.";

export const metadata: Metadata = {
  title,
  description,
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    type: "website",
    title,
    description,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export const viewport: Viewport = {
  themeColor: "#FFF5EA",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
