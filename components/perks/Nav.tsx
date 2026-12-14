"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { EASE_OUT, NAV_LINKS } from "./data";
import { Magnetic, PassportMark } from "./ui";

const VIEWS = ["product", "sponsors", "escrow", "flow", "plans", "notes"];

function hashView() {
  const hash = window.location.hash.replace("#", "");
  return VIEWS.includes(hash) ? hash : "product";
}

export function Nav() {
  const pathname = usePathname();
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [view, setView] = useState("product");
  useMotionValueEvent(scrollY, "change", (v) => setScrolled(v > 40));

  useEffect(() => {
    const read = () => setView(hashView());
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [pathname]);

  const current = (href: string) => pathname === "/" && href.endsWith(`#${view}`);

  return (
    <motion.header
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.1 }}
      className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5"
    >
      <nav
        aria-label="Main"
        className={`mx-auto max-w-6xl rounded-[22px] px-3 py-2.5 transition-[background-color,box-shadow,border-color] duration-300 sm:px-4 ${
          scrolled ? "kt-sticker bg-(--paper)" : "border-[2.5px] border-transparent"
        }`}
      >
        <div className="flex items-center justify-between">
          <a href="/" className="group flex items-center gap-2" aria-label="PassportPerks home">
            <PassportMark className="h-8 w-8 transition-transform duration-500 group-hover:-translate-y-1 group-hover:rotate-[-14deg]" />
            <span className="kt-display text-[1.7rem] leading-none">perks</span>
          </a>

          <ul className="hidden items-center gap-0.5 lg:flex" onPointerLeave={() => setHovered(null)}>
            {NAV_LINKS.map((link) => (
              <li key={link.href} className="relative">
                {(hovered === link.href || current(link.href)) && (
                  <motion.span
                    layoutId={hovered === link.href ? "kt-nav-hover" : "kt-nav-current"}
                    className="absolute inset-0 rounded-full border-2 border-(--ink) bg-(--butter)"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  />
                )}
                <a
                  href={link.href}
                  aria-current={current(link.href) ? "page" : undefined}
                  onPointerEnter={() => setHovered(link.href)}
                  className="relative block rounded-full px-3 py-2 text-sm font-bold"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            <a href="/wallet" className="hidden rounded-full px-4 py-2 text-[15px] font-bold underline-offset-4 hover:underline sm:block">
              Passkey
            </a>
            <Magnetic>
              <a href="/campaigns" className="kt-btn rounded-full bg-(--ink) px-5 py-2.5 text-[15px] font-extrabold text-(--paper)">
                Open drops
              </a>
            </Magnetic>
          </div>
        </div>

        <ul className="mt-2 flex gap-2 overflow-x-auto pb-1 lg:hidden">
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                aria-current={current(link.href) ? "page" : undefined}
                className={`kt-sticker-sm inline-block rounded-full px-3 py-1.5 text-sm font-extrabold whitespace-nowrap ${
                  current(link.href) ? "bg-(--butter)" : "bg-(--paper)"
                }`}
              >
                {link.label}
              </a>
            </li>
          ))}
          <li>
            <a href="/redeem" className="kt-sticker-sm inline-block rounded-full bg-(--butter) px-3 py-1.5 text-sm font-extrabold whitespace-nowrap">
              Redeem
            </a>
          </li>
        </ul>
      </nav>
    </motion.header>
  );
}
