import { HashLink } from "./hash-link";
import { Mono } from "./mono";
import { TimeAgo } from "./time-ago";
import { cn } from "@/lib/utils";
import type { Block } from "@/lib/ardor/types";
import { fmt, formatAmount } from "@/lib/ardor/format";

/**
 * Editorial-style block row: badge + height link + age, generator, and a txn
 * pill + fee. Reused on the dashboard and the blocks list. `nowMs` is passed in
 * from the server so age is computed once (no per-row clock / hydration drift).
 */
export function BlockRow({
  block,
  nowMs,
  pending = false,
  className,
}: {
  block: Block;
  nowMs: number;
  pending?: boolean;
  className?: string;
}) {
  const tx = block.numberOfTransactions ?? 0;
  return (
    <div
      className={cn(
        // fixed last column so the variable-width tx pill doesn't reflow the
        // 1fr/1.2fr columns row-to-row (each row is its own grid → the Generator
        // column would otherwise shift between empty and non-empty blocks)
        "grid grid-cols-[1fr_1.2fr_150px] items-center gap-3 rounded-xl px-3.5 py-[11px] hover:bg-raised",
        pending && "bg-warn/[0.06]",
        className,
      )}
    >
      <div className="flex items-center gap-[11px]">
        <div className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-brand-accent/[0.12] text-[15px] text-brand-accent-hi">
          ▦
        </div>
        <div className="min-w-0">
          <HashLink value={String(block.height)} href={`/block/${block.height}`}>
            {fmt(block.height)}
          </HashLink>
          <TimeAgo
            ts={block.timestamp}
            nowMs={nowMs}
            className="mt-0.5 block text-[11.5px] text-text-low"
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-[3px]">
        <span className="text-xs text-text-low">Generator</span>
        <HashLink
          value={block.generatorRS}
          href={`/account/${block.generatorRS}`}
          head={12}
          tail={5}
          size={12.5}
          className="font-normal text-text-mid"
        />
      </div>
      <div className="flex flex-col items-end gap-1">
        {/* Both states are same-sized pills so the fee line below never shifts. */}
        {tx > 0 ? (
          <span className="rounded-full bg-brand-accent/[0.12] px-[9px] py-0.5 text-[11.5px] font-semibold text-brand-accent-hi">
            {tx} {tx === 1 ? "transaction" : "transactions"}
          </span>
        ) : (
          <span className="rounded-full bg-raised px-[9px] py-0.5 text-[11.5px] font-semibold text-text-low">
            Empty
          </span>
        )}
        <Mono
          className="text-[12.5px]"
          style={{ color: block.totalFeeFQT !== "0" ? "var(--text-hi)" : "var(--text-low)" }}
        >
          {formatAmount(block.totalFeeFQT ?? "0", 8, 4)} Ⱥ
        </Mono>
      </div>
    </div>
  );
}
