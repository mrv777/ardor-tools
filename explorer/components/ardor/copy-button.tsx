"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Copy-to-clipboard icon button. Swaps to a green check for ~900ms on copy.
 */
export function CopyButton({
  value,
  className,
  size = 13,
  label = "Copy",
}: {
  value: string;
  className?: string;
  size?: number;
  label?: string;
}) {
  const [done, setDone] = useState(false);

  function copy(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    navigator.clipboard?.writeText(value).then(() => {
      setDone(true);
      setTimeout(() => setDone(false), 900);
    });
  }

  return (
    <button
      type="button"
      onClick={copy}
      title={label}
      aria-label={label}
      className={cn(
        "ml-1 inline-flex cursor-pointer items-center p-0.5 align-middle opacity-80 transition-colors hover:opacity-100",
        done ? "text-ok" : "text-text-low hover:text-text-mid",
        className,
      )}
    >
      {done ? <Check size={size} strokeWidth={3} /> : <Copy size={size} strokeWidth={2} />}
    </button>
  );
}
