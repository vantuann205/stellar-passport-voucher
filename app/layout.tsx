import type { Metadata, Viewport } from "next";
import { Bagel_Fat_One, Gabarito } from "next/font/google";
import { Nav } from "@/components/perks/Nav";
import { PerksStyles } from "@/components/perks/ui";
import "./globals.css";

const gabarito = Gabarito({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  display: "swap",
  variable: "--font-body",
});

const bagel = Bagel_Fat_One({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  variable: "--font-display",
});

const title = "PassportPerks — Stellar Passport vouchers";
const description =
  "Projects on Stellar fund reward vouchers for verified Passport builders. Passkey Kit signs the claim. Trustless Work holds the budget until redeem.";

export const metadata: Metadata = {
  metadataBase: new URL("https://perks.dpaii.id.vn"),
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
    <html lang="en" className={`${gabarito.variable} ${bagel.variable}`}>
      <body className={`${gabarito.className} kt-root min-h-screen bg-(--paper)`}>
        <PerksStyles />
        <Nav />
        {children}
      </body>
    </html>
  );
}
