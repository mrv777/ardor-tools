"use client";

import { useNow } from "@/lib/ardor/use-now";
import { agoFromTs } from "@/lib/ardor/format";

/**
 * Self-ticking relative age ("12s ago"). Renders identically to the server's
 * one-shot `agoFromTs(ts, nowMs)` on first paint, then counts live off the
 * shared 1s clock (see use-now). `nowMs` is the server render time, used only
 * to seed the first render so hydration matches.
 */
export function TimeAgo({
  ts,
  nowMs,
  className,
}: {
  ts: number;
  nowMs: number;
  className?: string;
}) {
  const now = useNow(nowMs);
  return (
    <span className={className} suppressHydrationWarning>
      {agoFromTs(ts, now)}
    </span>
  );
}
