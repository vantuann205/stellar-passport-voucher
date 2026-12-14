"use client";

import type { ReactNode } from "react";
import { Nav } from "@/components/perks/Nav";
import { PerksStyles } from "@/components/perks/ui";

export function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="kt-root min-h-screen bg-(--paper)">
      <PerksStyles />
      <Nav />
      <main className="mx-auto max-w-6xl px-5 pt-32 pb-16 sm:pt-36">{children}</main>
    </div>
  );
}

export function PageTitle({ kicker, title, body }: { kicker: string; title: string; body: string }) {
  return (
    <header className="max-w-2xl">
      <p className="text-sm font-extrabold tracking-[0.14em] uppercase opacity-60">{kicker}</p>
      <h1 className="kt-display mt-3 text-[clamp(2.6rem,6vw,4.6rem)] leading-[0.9]">{title}</h1>
      <p className="mt-4 text-lg font-medium opacity-80">{body}</p>
    </header>
  );
}
