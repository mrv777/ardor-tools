"use client";

import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CHAIN_LIST, chainById } from "@/lib/ardor/chains";
import { startNavProgress } from "./nav-progress";

/**
 * Chain selector. Writes the choice to the `?chain=<id>` URL param (absent =
 * All Chains) so server components can scope their data from searchParams.
 * Navigates within the current pathname, preserving other params.
 */
export function ChainSelector() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const current = params.get("chain");
  const currentMeta = current ? chainById(current) : undefined;

  function select(chainId?: number) {
    const next = chainId == null ? null : String(chainId);
    if (next === current) return; // already on this chain — no navigation
    const sp = new URLSearchParams(params.toString());
    if (next == null) sp.delete("chain");
    else sp.set("chain", next);
    const qs = sp.toString();
    startNavProgress();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex h-[38px] items-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface px-3.5 text-[13px] font-medium text-text-hi hover:border-line-strong"
      >
        <span
          className="size-[7px] rounded-full"
          style={{ background: currentMeta?.color ?? "var(--brand-accent)" }}
        />
        {currentMeta?.name ?? "All Chains"}
        <ChevronDown size={12} strokeWidth={2.4} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[180px]">
        <DropdownMenuItem onClick={() => select(undefined)}>
          <span
            className="size-[7px] rounded-full"
            style={{ background: "var(--brand-accent)" }}
          />
          All Chains
        </DropdownMenuItem>
        {CHAIN_LIST.map((c) => (
          <DropdownMenuItem key={c.id} onClick={() => select(c.id)}>
            <span
              className="size-[7px] rounded-full"
              style={{ background: c.color }}
            />
            {c.name}
            {c.permissioned && (
              <span className="ml-auto text-[10px] uppercase tracking-[0.04em] text-text-low">
                perm
              </span>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Pages whose data is actually scoped by `?chain=`. The selector is hidden
 * everywhere else (dashboard, network, blocks, and all detail pages show
 * network-wide or path-fixed data and ignore the param), so it never looks
 * like a no-op control.
 */
const CHAIN_SCOPED_EXACT = new Set([
  "/transactions",
  "/assets",
  "/markets",
  "/marketplace",
  "/cloud",
  "/polls",
  "/top-accounts",
  "/search",
]);

export function isChainScopedPath(pathname: string): boolean {
  return CHAIN_SCOPED_EXACT.has(pathname) || pathname.startsWith("/account/");
}

/**
 * Header slot for the chain selector: renders it only on chain-scoped pages
 * (hidden below `xl`, where it lives in the mobile menu instead).
 */
export function HeaderChainSelector() {
  const pathname = usePathname();
  if (!isChainScopedPath(pathname)) return null;
  return (
    <div className="hidden xl:block">
      <Suspense
        fallback={
          <div className="h-[38px] w-[120px] rounded-full border border-line bg-surface" />
        }
      >
        <ChainSelector />
      </Suspense>
    </div>
  );
}
