"use client";

import type { ReactNode } from "react";

export function Frame({ children }: { children: ReactNode }) {
  return <main className="mx-auto max-w-6xl px-5 pt-32 pb-16 sm:pt-36">{children}</main>;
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
