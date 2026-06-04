"use client";

import { HelpCircle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * A small "?" icon that reveals a plain-language definition on hover/focus.
 * Used to explain native Ardor terms (Forgers, Bundlers, FXT, "100 blocks")
 * without cluttering the label. Pair with an inline caption for touch users,
 * since tooltips don't open on touch.
 */
export function InfoTip({
  text,
  size = 13,
  className,
}: {
  text: React.ReactNode;
  size?: number;
  className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        aria-label="More information"
        className={cn(
          "inline-flex items-center align-middle text-text-low transition-colors hover:text-text-mid focus-visible:text-text-mid focus-visible:outline-none",
          className,
        )}
      >
        <HelpCircle size={size} strokeWidth={2} />
      </TooltipTrigger>
      <TooltipContent className="max-w-[15rem] leading-snug">{text}</TooltipContent>
    </Tooltip>
  );
}
