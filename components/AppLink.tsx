"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ComponentProps, MouseEvent, ReactNode } from "react";

export function AppLink({ href, prefetch = true, onClick, ...props }: ComponentProps<typeof Link>) {
  const pathname = usePathname();
  const router = useRouter();
  const target = typeof href === "string" ? href : href.pathname ?? "";

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!target.startsWith("/#")) return;
    event.preventDefault();
    if (pathname === "/") {
      window.history.pushState(null, "", target);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      return;
    }
    router.push(target);
  }

  return <Link href={href} prefetch={prefetch} onClick={handleClick} {...props} />;
}

export function OutLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}
