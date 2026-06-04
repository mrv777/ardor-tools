import { cn } from "@/lib/utils";
import { chainById, chainColor, type ChainMeta } from "@/lib/ardor/chains";

/** A small colored square dot for a chain. */
export function ChainDot({
  chain,
  className,
  rounded = "square",
}: {
  chain: number | string;
  className?: string;
  rounded?: "square" | "full";
}) {
  return (
    <span
      className={cn(
        "inline-block size-1.5 shrink-0",
        rounded === "full" ? "rounded-full" : "rounded-[2px]",
        className,
      )}
      style={{ background: chainColor(chain) }}
    />
  );
}

/**
 * Bordered chain pill with a leading color dot.
 * Accepts a chain id, name string, or resolved meta.
 */
export function ChainTag({
  chain,
  dot = true,
  permissioned,
  className,
}: {
  chain: number | string | ChainMeta;
  dot?: boolean;
  /** override the auto permissioned badge */
  permissioned?: boolean;
  className?: string;
}) {
  const meta =
    typeof chain === "object" ? chain : chainById(chain);
  const label = meta?.name ?? String(chain);
  const isPermissioned = permissioned ?? meta?.permissioned ?? false;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-raised px-2 py-0.5 text-[11.5px] font-semibold text-text-mid",
        className,
      )}
    >
      {dot && (
        <span
          className="inline-block size-1.5 rounded-[2px]"
          style={{ background: meta?.color ?? "var(--text-low)" }}
        />
      )}
      {label}
      {isPermissioned && (
        <span className="text-[9.5px] font-semibold uppercase tracking-[0.04em] text-text-low">
          ·&nbsp;perm
        </span>
      )}
    </span>
  );
}
