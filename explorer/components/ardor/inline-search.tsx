"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

/**
 * Compact in-page search box for list pages (cloud, marketplace). Navigates to
 * `basePath` with `?q=` (and a preserved `chain`), letting the server component
 * run the matching search endpoint. Clearing returns to the unfiltered list.
 */
export function InlineSearch({
  basePath,
  chainId,
  initialQuery = "",
  placeholder = "Search…",
}: {
  basePath: string;
  chainId?: number;
  initialQuery?: string;
  placeholder?: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState(initialQuery);

  function go(query: string) {
    const sp = new URLSearchParams();
    if (chainId != null) sp.set("chain", String(chainId));
    if (query.trim()) sp.set("q", query.trim());
    const qs = sp.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        go(q);
      }}
      className="flex h-[38px] w-full max-w-sm items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-text-low focus-within:border-line-strong"
    >
      <Search size={15} className="shrink-0" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 bg-transparent text-[13px] text-text-hi outline-none placeholder:text-text-low"
      />
      {q && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setQ("");
            go("");
          }}
          className="shrink-0 text-text-low hover:text-text-hi"
        >
          <X size={14} />
        </button>
      )}
    </form>
  );
}
