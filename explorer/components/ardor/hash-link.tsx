import Link from "next/link";
import { cn } from "@/lib/utils";
import { trunc } from "@/lib/ardor/format";
import { CopyButton } from "./copy-button";

/**
 * A truncated (head…tail) mono link to a detail page, with the full value in a
 * native tooltip and an optional copy button. Mono links use the accent blue
 * and brighten on hover (design interaction spec).
 */
export function HashLink({
  value,
  href,
  head = 8,
  tail = 6,
  copy = false,
  className,
  size,
  children,
}: {
  value: string;
  href: string;
  head?: number;
  tail?: number;
  copy?: boolean;
  className?: string;
  /** font-size in px; defaults to the design's 13.5 */
  size?: number;
  /** explicit label; defaults to the head…tail truncation of `value` */
  children?: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center">
      <Link
        href={href}
        title={value}
        className={cn(
          "font-mono font-semibold tracking-[-0.01em] text-brand-accent transition-colors hover:text-brand-accent-hi hover:underline",
          className,
        )}
        style={{ fontSize: size ?? 13.5 }}
      >
        {children ?? trunc(value, head, tail)}
      </Link>
      {copy && <CopyButton value={value} />}
    </span>
  );
}
