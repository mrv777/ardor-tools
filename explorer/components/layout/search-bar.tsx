"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { startNavProgress } from "./nav-progress";

/**
 * Unified search. Submits to /search, which detects the input type
 * (block height / tx or block hash / account address / asset id) server-side
 * and redirects to the right detail page. Preserves the selected chain so a
 * 64-hex tx hash can be resolved on that chain. `/` focuses the field.
 */
const FULL_PLACEHOLDER = "Search address, transaction, block, or asset";
const SHORT_PLACEHOLDER = "Search…";

export function SearchBar({ className }: { className?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  // Shorten the placeholder on phones so it doesn't clip mid-word. Starts on the
  // full text (matching SSR) and narrows after mount — no hydration mismatch.
  const [placeholder, setPlaceholder] = useState(FULL_PLACEHOLDER);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const apply = () => setPlaceholder(mq.matches ? SHORT_PLACEHOLDER : FULL_PLACEHOLDER);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = q.trim();
    if (!value) return;
    const sp = new URLSearchParams({ q: value });
    const chain = params.get("chain");
    if (chain) sp.set("chain", chain);
    startNavProgress();
    router.push(`/search?${sp.toString()}`);
  }

  return (
    <form
      onSubmit={onSubmit}
      className={`mx-auto flex h-[42px] min-w-0 max-w-[460px] flex-1 items-center gap-2 rounded-full border border-line bg-surface px-3 text-text-low focus-within:border-line-strong sm:gap-2.5 sm:px-4 ${className ?? ""}`}
    >
      <Search size={16} className="shrink-0" />
      <input
        ref={inputRef}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        aria-label="Search"
        className="flex-1 bg-transparent text-[13.5px] text-text-hi outline-none placeholder:text-text-low"
      />
      <kbd className="hidden rounded border border-line px-1.5 text-[11px] text-text-low sm:block">
        /
      </kbd>
    </form>
  );
}
