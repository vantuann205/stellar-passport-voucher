"use client";

import { useState } from "react";
import { FAQS } from "./data";

const FACTS = [
  { title: "Passport gate", body: "Score, a badge, and GitHub decide who can claim." },
  { title: "Passkey wallet", body: "One PIN or biometric signs the wallet. No seed phrase." },
  { title: "One redeem", body: "The voucher flips to used, then that amount leaves escrow." },
];

export function Notes() {
  const [open, setOpen] = useState(0);

  return (
    <section id="notes" className="bg-(--lilac-soft) px-5 py-24 sm:px-8 sm:py-32 lg:px-12">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <h1 className="kt-display text-[clamp(2.8rem,7vw,5.5rem)] leading-[0.88]">The whole loop.</h1>
          <ul className="mt-6 grid gap-3">
            {FACTS.map((fact) => (
              <li key={fact.title} className="kt-sticker rounded-[24px] bg-white px-5 py-4">
                <p className="text-xl font-black">{fact.title}</p>
                <p className="mt-1 font-medium opacity-80">{fact.body}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="kt-sticker rounded-[28px] bg-(--lilac-soft) p-3 sm:p-4">
          {FAQS.slice(0, 4).map((item, index) => {
            const on = open === index;
            return (
              <button
                key={item.q}
                type="button"
                aria-expanded={on}
                onClick={() => setOpen(index)}
                className="block w-full border-b border-(--ink)/15 px-3 py-4 text-left last:border-b-0"
              >
                <span className="text-lg font-black">{item.q}</span>
                {on && <span className="mt-2 block font-medium opacity-80">{item.a}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
