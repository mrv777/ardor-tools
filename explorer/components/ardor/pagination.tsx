import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Simple prev/next pagination as links (SSR-friendly). `makeHref(page)` builds
 * the URL for a 0-based page; `hasNext` is usually `rows.length === pageSize`
 * since the node caps pages at 100 and gives no total count.
 */
export function Pagination({
  page,
  hasNext,
  makeHref,
  className,
}: {
  page: number;
  hasNext: boolean;
  makeHref: (page: number) => string;
  className?: string;
}) {
  const btn =
    "inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium text-text-hi hover:border-line-strong";
  const disabled = "pointer-events-none opacity-40";

  return (
    <div className={cn("flex items-center justify-between", className)}>
      <Link
        href={makeHref(Math.max(page - 1, 0))}
        className={cn(btn, page <= 0 && disabled)}
        aria-disabled={page <= 0}
      >
        <ChevronLeft size={15} /> Prev
      </Link>
      <span className="text-[12.5px] text-text-low">Page {page + 1}</span>
      <Link
        href={makeHref(page + 1)}
        className={cn(btn, !hasNext && disabled)}
        aria-disabled={!hasNext}
      >
        Next <ChevronRight size={15} />
      </Link>
    </div>
  );
}
