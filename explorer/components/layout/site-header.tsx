import { Suspense } from "react";
import Link from "next/link";
import { Wordmark } from "@/components/ardor/logo";
import { SearchBar } from "./search-bar";
import { HeaderChainSelector } from "./chain-selector";
import { ThemeToggle } from "./theme-toggle";
import { MobileNav } from "./mobile-nav";
import { HeaderNav } from "./header-nav";

/**
 * Global app shell header: logo, compact nav, unified search, chain selector,
 * theme toggle. Sticky. The search + selector read `?chain=` so they live in a
 * Suspense boundary (Next 16 requires it for useSearchParams). Below `xl` the
 * inline nav + chain selector collapse into a hamburger (MobileNav) — with 9
 * nav items they only fit alongside the search + selector at xl (1280px+).
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-page/90 px-3 py-3 backdrop-blur sm:gap-3 sm:px-6 xl:gap-[18px]">
      <Link href="/" className="shrink-0">
        <Wordmark size={20} />
      </Link>
      <HeaderNav />
      <Suspense
        fallback={
          <div className="mx-auto h-[42px] min-w-0 max-w-[460px] flex-1 rounded-full border border-line bg-surface" />
        }
      >
        <SearchBar />
      </Suspense>
      <div className="flex shrink-0 items-center gap-2.5">
        <HeaderChainSelector />
        <ThemeToggle />
        <MobileNav />
      </div>
    </header>
  );
}
