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
        <footer className="px-5 pb-8 text-sm font-semibold opacity-60 sm:px-8">
          <p className="mx-auto max-w-6xl">PassportPerks · Stellar testnet passkey wallet · budget ledger in Neon</p>
        </footer>
        <StringTrail rootRef={rootRef} />
        <DemoNote />
      </div>
    </MotionConfig>
  );
}
