"use client";

import { useRef } from "react";
import { MotionConfig } from "motion/react";
import { PerksStyles } from "./ui";
import { Nav } from "./Nav";
import { Hero } from "./Hero";
import { EscrowDemo } from "./EscrowDemo";
import { Sponsors } from "./Sponsors";
import { Notes } from "./Notes";
import { Assets } from "./Assets";
import { EscrowPot } from "./EscrowPot";
import { PhoneTour } from "./PhoneTour";
import { StickerWall } from "./StickerWall";
import { Pricing } from "./Pricing";
import { Faq } from "./Faq";
import { Footer } from "./Footer";
import { StringTrail } from "./StringTrail";
import { DemoNote } from "./DemoNote";

export default function PassportPerks() {
  const rootRef = useRef<HTMLDivElement>(null);

  return (
    <MotionConfig reducedMotion="user">
      <div ref={rootRef} className="kt-root relative min-h-screen overflow-x-clip">
        <PerksStyles />
        <Nav />
        <main>
          <Hero />
          <EscrowDemo />
          <Sponsors />
          <Notes />
          <Assets />
          <EscrowPot />
          <PhoneTour />
          <StickerWall />
          <Pricing />
          <Faq />
        </main>
        <Footer />
        <StringTrail rootRef={rootRef} />
        <DemoNote />
      </div>
    </MotionConfig>
  );
}
