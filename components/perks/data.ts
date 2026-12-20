import type { CampaignRules } from "@/lib/rules";

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;
export const SPRING_POP = { type: "spring", stiffness: 420, damping: 18, mass: 0.7 } as const;

export const COLORS = {
  paper: "#FFF5EA",
  ink: "#141217",
  tang: "#FF6A13",
  tangDeep: "#E2520A",
  lilac: "#C6B0FF",
  lilacSoft: "#ECE3FF",
  mint: "#93EDC3",
  mintSoft: "#DDFAEB",
  butter: "#FFE15A",
  pink: "#FF9CC5",
};

export const NAV_LINKS = [
  { href: "/campaigns", label: "Campaigns" },
  { href: "/wallet", label: "Wallet" },
  { href: "/redeem", label: "Redeem" },
];

export const STORY_LINKS = [
  { href: "/#sponsors", label: "Sponsors" },
  { href: "/#escrow", label: "Escrow" },
  { href: "/#flow", label: "How it works" },
  { href: "/#plans", label: "Pricing" },
  { href: "/#notes", label: "FAQ" },
];

export interface DisplayAsset {
  code: string;
  name: string;
  rate: number;
  decimals: number;
  color: string;
}

// Demo treasury is denominated in USDC. Rates are display-only, not a quote.
export const BASE_TREASURY = 12840;
export const ASSETS: DisplayAsset[] = [
  { code: "USDC", name: "USD Coin", rate: 1, decimals: 2, color: COLORS.mint },
  { code: "XLM", name: "Stellar Lumens", rate: 8.4, decimals: 2, color: COLORS.lilac },
  { code: "EURC", name: "Euro Coin", rate: 0.92, decimals: 2, color: COLORS.pink },
  { code: "AQUA", name: "Aquarius", rate: 420, decimals: 0, color: COLORS.butter },
  { code: "BTC", name: "Bitcoin display", rate: 0.000011, decimals: 6, color: COLORS.tang },
  { code: "ETH", name: "Ether display", rate: 0.00031, decimals: 5, color: COLORS.mint },
];

export function formatAmount(value: number, code: string, decimals = 2) {
  const digits = value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${digits} ${code}`;
}

export interface Campaign extends CampaignRules {
  id: string;
  project: string;
  name: string;
  summary: string;
  voucherValue: number;
  supply: number;
  claimed: number;
  redeemed: number;
  escrowId: string;
  fundTx: string;
  locked: number;
  asset: "USDC";
  xlmUsd?: number;
  funderWallet?: string;
}


export const PHONE_STEPS = [
  {
    id: "home",
    kicker: "Passport",
    title: "A score, not a spreadsheet.",
    body: "The score is read from the Stellar account: age, payments, a USDC trustline, and XLM. A brand-new account with no history stays under the gate.",
  },
  {
    id: "claim",
    kicker: "Claim",
    title: "The voucher lands in your passkey wallet.",
    body: "One Face ID or fingerprint signs the claim. A relayer sponsors the fee, so a new builder does not need XLM sitting in the account.",
  },
  {
    id: "escrow",
    kicker: "Escrow",
    title: "The budget is already locked.",
    body: "The campaign budget is USDC in a Trustless Work escrow contract. Reflector prices the XLM used to fund it.",
  },
  {
    id: "passkey",
    kicker: "Redeem",
    title: "Spend it once. The milestone pays.",
    body: "Redeem marks the voucher used, then the matching escrow milestone releases that exact amount. The same voucher cannot pay twice.",
  },
] as const;

export type PhoneScreenId = (typeof PHONE_STEPS)[number]["id"];

export const STICKERS = [
  {
    quote: "I claimed a 10 USDC voucher with Face ID. No extension and no seed phrase on a cafe laptop.",
    name: "Linh Tran",
    role: "Soroban builder",
    color: "#FFFFFF",
    shape: "rect",
    rotate: -6,
    pos: { left: "3%", top: "6%" },
  },
  {
    quote: "The escrow balance was on the campaign page before I wrote a line of the quest.",
    name: "Diego Alves",
    role: "Hackathon mentor",
    color: COLORS.lilac,
    shape: "circle",
    rotate: 8,
    pos: { left: "34%", top: "0%" },
  },
  {
    quote: "A second wallet with 12 Passport points got nothing. That is the sybil check I wanted.",
    name: "Amina Diallo",
    role: "Protocol reviewer",
    color: COLORS.mint,
    shape: "rect",
    rotate: 4,
    pos: { left: "67%", top: "8%" },
  },
  {
    quote: "We funded 50 vouchers on Monday. Unused budget came back when the drop closed.",
    name: "Kenji Sato",
    role: "Campaign issuer",
    color: COLORS.pink,
    shape: "rect",
    rotate: -3,
    pos: { left: "10%", top: "52%" },
  },
  {
    quote: "Redeem fired one milestone. The voucher flipped to used in the same tap.",
    name: "Mara Okonkwo",
    role: "Workshop lead",
    color: COLORS.paper,
    shape: "rect",
    rotate: 7,
    pos: { left: "44%", top: "50%" },
  },
  {
    quote: "Sponsored fees meant the new cohort never had to buy XLM just to receive a grant.",
    name: "Jonah Becker",
    role: "Community ops",
    color: COLORS.tang,
    shape: "circle",
    rotate: -9,
    pos: { left: "74%", top: "50%" },
  },
] as const;

export const PLANS = [
  {
    name: "Spark",
    monthly: 0,
    yearly: 0,
    pitch: "One drop for a hackathon weekend.",
    features: ["1 live campaign", "Passport score gate", "Passkey claims", "Escrow refund of leftovers"],
    cta: "Start a drop",
    tone: "paper",
  },
  {
    name: "Orbit",
    monthly: 12,
    yearly: 9,
    pitch: "For a program that runs all season.",
    features: ["5 live campaigns", "GitHub and badge gates", "Milestone release per redeem", "Sponsored claim fees"],
    cta: "Open Orbit",
    tone: "tang",
  },
  {
    name: "Constellation",
    monthly: 29,
    yearly: 23,
    pitch: "For foundations with several cohorts.",
    features: ["Unlimited campaigns", "Custom badge rules", "Issuer and builder wallets", "Unused budget returned on close"],
    cta: "Go Constellation",
    tone: "lilac",
  },
] as const;

export const FAQS = [
  {
    q: "Is the reward already funded?",
    a: "Yes. Publishing deploys a Trustless Work escrow and locks USDC from the issuer wallet that is connected. If that wallet does not hold the full budget, the drop is not created. Redeem releases that USDC and pays the wallet that claimed.",
  },
  {
    q: "Who can claim?",
    a: "Connect Windows Hello (Passkey Kit smart wallet) or a Stellar G account. Passkey wallets get a deployed-contract score. G accounts are scored from Horizon. Redeem pays that same wallet.",
  },
  {
    q: "Do I need XLM or a browser extension?",
    a: "No. Passkey Kit creates a smart wallet in the browser with Face ID, fingerprint, or a device PIN. Claim and redeem are signed with that passkey. A relayer sponsors the network fee.",
  },
  {
    q: "Can the same voucher be spent twice?",
    a: "No. Redeem marks the voucher used before the escrow milestone is released. A second attempt sees the used flag and stops.",
  },
  {
    q: "What is live?",
    a: "Testnet only. Campaign USDC sits in a Trustless Work contract, claim records a voucher on Passkey Kit or a G wallet, and redeem is a milestone release you can open on stellar.expert.",
  },
];

export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
