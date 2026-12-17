"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { AppLink } from "@/components/AppLink";
import { EASE_OUT } from "./data";

const DISMISS_KEY = "passport-perks-note-dismissed";

export function DemoNote() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(DISMISS_KEY)) return;
    } catch {
      // Storage can be blocked. The note still shows.
    }
    setVisible(true);
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Dismissal then lasts until reload.
    }
  }

  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed right-3 bottom-4 z-30 flex justify-end sm:right-6 sm:bottom-6">
      <motion.div
        className="kt-sticker-sm pointer-events-auto flex max-w-[17rem] items-center gap-1 rounded-full bg-(--butter) py-1 pr-1 pl-4 text-[14px] font-semibold text-(--ink) sm:max-w-sm"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 1.4, ease: EASE_OUT }}
      >
        <AppLink href="/campaigns" className="group flex items-center gap-2 rounded-full py-1.5 pr-1">
          <span>Testnet faucet is on /wallet. Escrow is Trustless Work.</span>
          <span aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-0.5">
            &rarr;
          </span>
        </AppLink>
        <button
          type="button"
          aria-label="Dismiss demo note"
          onClick={dismiss}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors hover:bg-(--ink)/10"
        >
          <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true">
            <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </motion.div>
    </div>
  );
}
