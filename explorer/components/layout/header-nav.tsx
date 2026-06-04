"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { NAV_ITEMS, activeNavHref } from "./nav-items";
import { cn } from "@/lib/utils";

/**
 * Desktop inline nav (xl+). Highlights the active item — including when on its
 * detail routes (e.g. /block/123 lights up "Blocks") — with an accent underline
 * that lines up with the header's bottom border.
 */
export function HeaderNav() {
  const active = activeNavHref(usePathname());

  return (
    <nav className="hidden items-center gap-4 xl:flex">
      {NAV_ITEMS.map((n) => {
        const isActive = active === n.href;
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "relative whitespace-nowrap py-1 text-[13.5px] font-medium transition-colors",
              isActive
                ? "text-text-hi after:absolute after:inset-x-0 after:-bottom-[5px] after:h-[2px] after:rounded-full after:bg-brand-accent"
                : "text-text-mid hover:text-text-hi",
            )}
          >
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
