import type { CampaignRules, PassportProfile } from "@/lib/rules";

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

export const BUILDER_PASSPORT: PassportProfile = {
  handle: "vantuann205",
  score: 72,
  githubVerified: true,
  badges: ["Hackathon builder", "Soroban quest"],
};

export const FRESH_PASSPORT: PassportProfile = {
  handle: "fresh-wallet",
  score: 12,
  githubVerified: false,
  badges: [],
};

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
  asset: "USDC";
}

export const SEED_CAMPAIGNS: Campaign[] = [
  {
    id: "soroban-sprint",
    project: "Soroban Sprint",
    name: "Hackathon grant",
    summary: "10 USDC for builders with a hackathon badge and at least 50 Passport points.",
    minScore: 50,
    requiresGithub: false,
    requiresBadge: "Hackathon builder",
    voucherValue: 10,
    supply: 50,
    claimed: 18,
    redeemed: 11,
    escrowId: "CDEMOESCROWSOROBANSPRINTGRANTLOCKED0000000000000001",
    asset: "USDC",
  },
  {
    id: "meridian-scholarship",
    project: "Meridian",
    name: "Dev scholarship",
    summary: "25 USDC scholarship. Needs 80 Passport points and a verified GitHub profile.",
    minScore: 80,
    requiresGithub: true,
    requiresBadge: null,
    voucherValue: 25,
    supply: 20,
    claimed: 4,
    redeemed: 1,
    escrowId: "CDEMOESCROWMERIDIANSCHOLARSHIPLOCKED000000000000002",
    asset: "USDC",
  },
  {
    id: "horizon-drop",
    project: "Horizon",
    name: "Builder drop",
    summary: "5 USDC thank-you for active builders with 30 points and GitHub verified.",
    minScore: 30,
    requiresGithub: true,
    requiresBadge: null,
    voucherValue: 5,
    supply: 100,
    claimed: 40,
    redeemed: 22,
    escrowId: "CDEMOESCROWHORIZONBUILDERDROPLOCKED0000000000000003",
    asset: "USDC",
  },
];

export const PHONE_STEPS = [
  {
    id: "home",
    kicker: "Passport",
    title: "A score, not a spreadsheet.",
    body: "Stellar Passport points, hackathon badges, and a verified GitHub profile decide who can claim. A fresh wallet with no history stays outside.",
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
    body: "Trustless Work holds the full campaign budget. You can see what is still locked and what has already been released.",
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
    a: "Yes. When an issuer creates a campaign, the full budget (voucher value times supply) is deposited into a Trustless Work escrow. Redeem releases one milestone. Anything left when the campaign ends returns to the issuer.",
  },
  {
    q: "Who can claim?",
    a: "A builder signs in with a passkey wallet and connects a Stellar Passport profile. The campaign checks score, hackathon badges, and GitHub verification. A fresh wallet that fails those gates cannot claim.",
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
    q: "What is live in this demo?",
    a: "This build runs the full issuer, claim, and redeem flow in your browser so you can judge the product without mainnet keys. Wallet contracts and escrow ids use the same shapes Passkey Kit and Trustless Work expect. Swap the demo adapters for those SDKs when keys are connected.",
  },
];

export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
