import { cn } from "@/lib/utils";

export type TxStatus = "confirmed" | "unconfirmed" | "failed";

const STATUS = {
  confirmed: { color: "var(--ok)", bg: "rgba(34,197,94,.12)", label: "Confirmed" },
  unconfirmed: { color: "var(--warn)", bg: "rgba(245,158,11,.12)", label: "Pending" },
  failed: { color: "var(--bad)", bg: "rgba(239,68,68,.12)", label: "Failed" },
} as const;

/**
 * Status pill with a glowing dot (confirmed / pending / failed). Tinted bg at
 * 12% alpha, 6px dot with a matching glow.
 */
export function StatusChip({
  status,
  size = "md",
  label,
  className,
}: {
  status: TxStatus;
  size?: "sm" | "md";
  label?: string;
  className?: string;
}) {
  const s = STATUS[status] ?? STATUS.confirmed;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold leading-[1.4]",
        size === "sm" ? "px-[7px] py-px text-[11px]" : "px-[9px] py-[3px] text-[12px]",
        className,
      )}
      style={{ background: s.bg, color: s.color }}
    >
      <span
        className="size-1.5 rounded-full"
        style={{ background: s.color, boxShadow: `0 0 6px ${s.color}` }}
      />
      {label ?? s.label}
    </span>
  );
}
