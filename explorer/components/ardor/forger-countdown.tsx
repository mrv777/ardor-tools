"use client";

import { ARDOR_EPOCH_MS, fmt } from "@/lib/ardor/format";
import { useNow } from "@/lib/ardor/use-now";
import { Mono } from "./mono";

/** Live remaining time for a node prediction expressed as an Ardor hit time. */
export function ForgerCountdown({
  hitTime,
  serverNow,
}: {
  hitTime: number;
  serverNow: number;
}) {
  const now = useNow(serverNow);
  const seconds = Math.ceil((ARDOR_EPOCH_MS + hitTime * 1000 - now) / 1000);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return (
      <Mono className="text-text-low" title="Predicted hit time passed; waiting for the next block">
        due
      </Mono>
    );
  }
  return <Mono className="text-text-mid">{fmt(seconds)}</Mono>;
}
