"use client";

import { useState } from "react";

const CARDS = [
  {
    id: "bridge",
    name: "Build Your Bridge",
    role: "Hackathon",
    tint: "var(--tang)",
    line: "Payments and remittances track.",
    detail:
      "A project funds the drop, an on-chain score decides who can claim, and USDC waits in Trustless Work until redeem. Stellar Passport stamps are the next gate, not this demo.",
  },
  {
    id: "passport",
    name: "Stellar Passport",
    role: "Eligibility",
    tint: "var(--butter)",
    line: "Next: stamps and points.",
    detail:
      "Today a claim checks Horizon activity (or a fixed Passkey score). Next we read Stellar Passport stamps and points. A fresh G account with no history stays outside a high gate.",
  },
  {
    id: "passkey",
    name: "Passkey Kit",
    role: "Wallet",
    tint: "var(--lilac)",
    line: "PIN, fingerprint, or Face ID.",
    detail:
      "The smart wallet is a Soroban contract. Windows Hello PIN is enough when the machine has no biometric sensor. A testnet relayer pays the fee.",
  },
  {
    id: "escrow",
    name: "Trustless Work",
    role: "Budget",
    tint: "var(--mint)",
    line: "Locked until redeem.",
    detail:
      "The campaign budget is the voucher value times the supply. Redeem releases that one amount. What nobody claims can return to the issuer.",
  },
] as const;

export function Sponsors() {
  const [open, setOpen] = useState<string>("bridge");

  return (
    <section id="sponsors" className="bg-(--paper) px-5 pt-28 pb-16 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-6xl">
        <h1 className="kt-display text-[clamp(2.8rem,7vw,5.5rem)] leading-[0.88]">Who is in the drop.</h1>
        <p className="mt-4 max-w-xl text-lg font-medium opacity-80">Open a card for the track, the gate, the wallet, or the escrow.</p>
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {CARDS.map((card) => {
            const on = open === card.id;
            return (
              <li key={card.id}>
                <button
                  type="button"
                  aria-expanded={on}
                  onClick={() => setOpen(card.id)}
                  className="kt-sticker w-full rounded-[28px] p-5 text-left"
                  style={{ background: card.tint }}
                >
                  <span className="text-sm font-extrabold tracking-[0.14em] uppercase opacity-60">{card.role}</span>
                  <span className="mt-1 block text-3xl font-black">{card.name}</span>
                  <span className="mt-2 block font-semibold">{card.line}</span>
                  {on && <span className="mt-3 block max-w-prose font-medium">{card.detail}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
