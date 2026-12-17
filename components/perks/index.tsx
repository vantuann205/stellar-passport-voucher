"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { MotionConfig } from "motion/react";
import { Footer } from "./Footer";
import { DemoNote } from "./DemoNote";

const EscrowDemo = dynamic(() => import("./EscrowDemo").then((mod) => mod.EscrowDemo), {
  loading: () => <p className="px-5 py-16 font-bold">Loading the drop…</p>,
});
const Sponsors = dynamic(() => import("./Sponsors").then((mod) => mod.Sponsors));
const EscrowPot = dynamic(() => import("./EscrowPot").then((mod) => mod.EscrowPot));
const PhoneTour = dynamic(() => import("./PhoneTour").then((mod) => mod.PhoneTour));
const Pricing = dynamic(() => import("./Pricing").then((mod) => mod.Pricing));
const Notes = dynamic(() => import("./Notes").then((mod) => mod.Notes));
const StringTrail = dynamic(() => import("./StringTrail").then((mod) => mod.StringTrail), { ssr: false });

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
    window.addEventListener("popstate", read);
    return () => {
      window.removeEventListener("hashchange", read);
      window.removeEventListener("popstate", read);
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div ref={rootRef} className="relative min-h-screen overflow-x-clip">
        <main>
          {view === "product" && (
            <>
              <section className="bg-(--tang) px-5 pt-28 pb-6 sm:px-8">
                <div className="mx-auto max-w-6xl">
                  <h1 className="kt-display text-[clamp(2.4rem,5vw,4.2rem)] leading-[0.9]">Score it. Claim it. Spend it.</h1>
                  <p className="mt-3 max-w-xl text-lg font-medium">Passport opens the voucher. One redeem pays it from escrow.</p>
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
