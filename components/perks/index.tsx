"use client";

import { useEffect, useRef, useState } from "react";
import { MotionConfig } from "motion/react";
import { PerksStyles } from "./ui";
import { Nav } from "./Nav";
import { EscrowDemo } from "./EscrowDemo";
import { Sponsors } from "./Sponsors";
import { Notes } from "./Notes";
import { StringTrail } from "./StringTrail";
import { DemoNote } from "./DemoNote";

type HomeView = "product" | "sponsors" | "notes";

function viewFromHash(): HomeView {
  const hash = window.location.hash.replace("#", "");
  if (hash === "sponsors" || hash === "notes") return hash;
  return "product";
}

export default function PassportPerks() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<HomeView>("product");

  useEffect(() => {
    const read = () => setView(viewFromHash());
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div ref={rootRef} className="kt-root relative min-h-screen overflow-x-clip">
        <PerksStyles />
        <Nav />
        <main>
          {view === "product" && <EscrowDemo />}
          {view === "sponsors" && <Sponsors />}
          {view === "notes" && <Notes />}
        </main>
        <footer className="border-t-[2.5px] border-(--ink)/15 px-5 py-5 text-sm font-semibold sm:px-8">
          <p className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <span>Stellar testnet · passkey wallet</span>
            <a href="/campaigns" className="underline-offset-4 hover:underline">
              Open the live drops
            </a>
          </p>
        </footer>
        <StringTrail rootRef={rootRef} />
        <DemoNote />
      </div>
    </MotionConfig>
  );
}
