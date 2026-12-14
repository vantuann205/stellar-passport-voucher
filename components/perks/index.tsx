"use client";

import { useEffect, useRef, useState } from "react";
import { MotionConfig } from "motion/react";
import { PerksStyles } from "./ui";
import { Nav } from "./Nav";
import { EscrowDemo } from "./EscrowDemo";
import { Sponsors } from "./Sponsors";
import { EscrowPot } from "./EscrowPot";
import { PhoneTour } from "./PhoneTour";
import { Pricing } from "./Pricing";
import { Notes } from "./Notes";
import { STORY_LINKS } from "./data";
import { Footer } from "./Footer";
import { StringTrail } from "./StringTrail";
import { DemoNote } from "./DemoNote";

type HomeView = "product" | "sponsors" | "escrow" | "flow" | "plans" | "notes";

function viewFromHash(): HomeView {
  const hash = window.location.hash.replace("#", "");
  if (hash === "sponsors" || hash === "escrow" || hash === "flow" || hash === "plans" || hash === "notes") return hash;
  return "product";
}

export default function PassportPerks() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<HomeView>("product");

  useEffect(() => {
    const read = () => {
      setView(viewFromHash());
      window.scrollTo(0, 0);
    };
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
          {view === "product" && (
            <>
              <section className="bg-(--tang) px-5 pt-28 pb-6 sm:px-8">
                <div className="mx-auto max-w-6xl">
                  <h1 className="kt-display text-[clamp(2.4rem,5vw,4.2rem)] leading-[0.9]">Score it. Claim it. Spend it.</h1>
                  <p className="mt-3 max-w-xl text-lg font-medium">Passport opens the voucher. One redeem pays it from escrow.</p>
                  <nav aria-label="Story" className="mt-5 flex flex-wrap gap-2">
                    {STORY_LINKS.map((link) => {
                      const on = link.href.endsWith(`#${view}`);
                      return (
                        <a
                          key={link.href}
                          href={link.href}
                          aria-current={on ? "page" : undefined}
                          className={`rounded-full border-2 border-(--ink) px-4 py-1.5 text-sm font-extrabold ${on ? "bg-(--ink) text-(--paper)" : "bg-(--paper)"}`}
                        >
                          {link.label}
                        </a>
                      );
                    })}
                  </nav>
                </div>
              </section>
              <EscrowDemo />
            </>
          )}
          {view === "sponsors" && <Sponsors />}
          {view === "escrow" && <EscrowPot />}
          {view === "flow" && <PhoneTour />}
          {view === "plans" && <Pricing />}
          {view === "notes" && <Notes />}
        </main>
        <Footer />
        <StringTrail rootRef={rootRef} />
        <DemoNote />
      </div>
    </MotionConfig>
  );
}
