"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { NAV_ITEMS, activeNavHref } from "./nav-items";
import { ChainSelector, isChainScopedPath } from "./chain-selector";
import { cn } from "@/lib/utils";

/**
 * Mobile navigation (shown under `lg`). A hamburger button opens a dropdown
 * panel of the primary nav links. Closes on route change, Escape, or backdrop
 * tap. The desktop inline nav remains the source of truth at `lg+`.
 */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const activeHref = activeNavHref(pathname);

  // Links close the menu via their onClick; this also closes it on Escape.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // Close on navigation (incl. browser back/forward, which onClick doesn't catch).
  // Syncing menu UI to a route change is the intended use; only fires when open.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) setOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <div className="relative xl:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        className="grid size-9 place-items-center rounded-full border border-line-strong bg-header text-text-mid transition-colors hover:text-text-hi"
      >
        {open ? <X size={18} /> : <Menu size={18} />}
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-hidden
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default"
          />
          <nav className="absolute right-0 top-[calc(100%+10px)] z-50 w-52 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-xl">
            {NAV_ITEMS.map((n) => {
              const active = activeHref === n.href;
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "block rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-raised text-text-hi"
                      : "text-text-mid hover:bg-raised hover:text-text-hi",
                  )}
                >
                  {n.label}
                </Link>
              );
            })}
            {isChainScopedPath(pathname) && (
              <div className="mt-1.5 border-t border-line px-3 pb-1 pt-2.5">
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-text-low">
                  Active chain
                </div>
                <Suspense fallback={null}>
                  <ChainSelector />
                </Suspense>
              </div>
            )}
          </nav>
        </>
      )}
    </div>
  );
}
