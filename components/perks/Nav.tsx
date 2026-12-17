"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AppLink } from "@/components/AppLink";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { EASE_OUT, NAV_LINKS, STORY_LINKS } from "./data";
import { Magnetic, PassportMark } from "./ui";

export function Nav() {
  const pathname = usePathname();
  const onHome = pathname === "/";
  const links = onHome ? STORY_LINKS : NAV_LINKS;
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [hash, setHash] = useState("");
  useMotionValueEvent(scrollY, "change", (v) => setScrolled(v > 40));

  useEffect(() => {
    const read = () => setHash(window.location.hash);
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [pathname]);

  const current = (href: string) => {
    if (onHome) return href === `/${hash}`;
    if (href === "/campaigns") return pathname.startsWith("/campaigns");
    return pathname === href;
  };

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
          <AppLink href="/" className="group flex items-center gap-2" aria-label="PassportPerks home">
            <PassportMark className="h-8 w-8 transition-transform duration-500 group-hover:-translate-y-1 group-hover:rotate-[-14deg]" />
            <span className="kt-display text-[1.7rem] leading-none">perks</span>
          </AppLink>

          <ul className={`hidden items-center gap-0.5 ${onHome ? "lg:flex" : "md:flex"}`} onPointerLeave={() => setHovered(null)}>
            {links.map((link) => (
              <li key={link.href} className="relative">
                {(hovered === link.href || current(link.href)) && (
                  <motion.span
                    layoutId={hovered === link.href ? "kt-nav-hover" : "kt-nav-current"}
                    className="absolute inset-0 rounded-full border-2 border-(--ink) bg-(--butter)"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  />
                )}
                <AppLink
                  href={link.href}
                  aria-current={current(link.href) ? "page" : undefined}
                  onPointerEnter={() => setHovered(link.href)}
                  className="relative block rounded-full px-3 py-2 text-sm font-bold"
                >
                  {link.label}
                </AppLink>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            <Magnetic>
              <AppLink
                href={onHome ? "/campaigns" : "/campaigns/new"}
                className="kt-btn rounded-full bg-(--ink) px-5 py-2.5 text-[15px] font-extrabold text-(--paper)"
              >
                {onHome ? "Launch app" : "Fund a campaign"}
              </AppLink>
            </Magnetic>
          </div>
        </div>

        <ul className={`mt-2 flex gap-2 overflow-x-auto pb-1 ${onHome ? "lg:hidden" : "md:hidden"}`}>
          {links.map((link) => (
            <li key={link.href}>
              <AppLink
                href={link.href}
                aria-current={current(link.href) ? "page" : undefined}
                className={`kt-sticker-sm inline-block rounded-full px-3 py-1.5 text-sm font-extrabold whitespace-nowrap ${
                  current(link.href) ? "bg-(--butter)" : "bg-(--paper)"
                }`}
              >
                {link.label}
              </AppLink>
            </li>
          ))}
        </ul>
      </nav>
    </motion.header>
  );
}
