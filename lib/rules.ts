export interface PassportProfile {
  handle: string;
  score: number;
  githubVerified: boolean;
  badges: string[];
}

export interface CampaignRules {
  minScore: number;
  requiresGithub: boolean;
  requiresBadge: string | null;
}

export interface Eligibility {
  ok: boolean;
  reasons: string[];
}

export function checkEligibility(passport: PassportProfile, rules: CampaignRules): Eligibility {
  const reasons: string[] = [];
  if (passport.score < rules.minScore) {
    reasons.push(`Passport score ${passport.score} is below ${rules.minScore}.`);
  }
  if (rules.requiresGithub && !passport.githubVerified) {
    reasons.push("This drop needs a verified GitHub profile on Stellar Passport.");
  }
  if (rules.requiresBadge && !passport.badges.includes(rules.requiresBadge)) {
    reasons.push(`Missing badge: ${rules.requiresBadge}.`);
  }
  return { ok: reasons.length === 0, reasons };
}

export function escrowTotals(supply: number, redeemed: number, value: number) {
  const safeSupply = Math.max(0, supply);
  const safeRedeemed = Math.min(Math.max(0, redeemed), safeSupply);
  const locked = (safeSupply - safeRedeemed) * value;
  const released = safeRedeemed * value;
  return { locked, released, budget: safeSupply * value };
}
