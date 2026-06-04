import { cn } from "@/lib/utils";
import { Mono } from "./mono";
import { InfoTip } from "./info-tip";

type Tone = "ok" | "warn" | "bad" | "neutral";

const TONE: Record<Tone, { color: string; bg: string }> = {
  ok: { color: "var(--ok)", bg: "rgba(34,197,94,.1)" },
  warn: { color: "var(--warn)", bg: "rgba(245,158,11,.1)" },
  bad: { color: "var(--bad)", bg: "rgba(239,68,68,.1)" },
  neutral: { color: "var(--text-mid)", bg: "var(--raised)" },
};

/**
 * Editorial stat tile. Three distinct trailing
 * affordances, used for what each actually means — don't conflate them:
 *  - `delta` / `deltaUp`: a genuine trend (green ↑ / red ↓), e.g. price change.
 *  - `status`: a state pill with a dot and NO arrow (e.g. "Synced"). Tone-colored.
 *  - `caption`: neutral, always-visible subtext explaining the value
 *    (e.g. "avg over last 100 blocks"). Works on touch where tooltips don't.
 * `info` adds a "?" tooltip next to the label for the fuller definition.
 */
export function StatTile({
  label,
  value,
  delta,
  deltaUp,
  status,
  caption,
  info,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  delta?: React.ReactNode;
  deltaUp?: boolean;
  status?: { label: React.ReactNode; tone?: Tone };
  caption?: React.ReactNode;
  info?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col justify-center rounded-2xl border border-line bg-surface px-[17px] py-4",
        className,
      )}
    >
      <span className="inline-flex items-center gap-1 text-xs font-medium text-text-mid">
        {label}
        {info != null && <InfoTip text={info} size={12} />}
      </span>

      <Mono className="mt-2 text-[23px] font-semibold tracking-[-0.02em]">{value}</Mono>

      {status != null && (
        <span
          className="mt-[9px] inline-flex items-center gap-1.5 self-start rounded-full px-2 py-0.5 text-[11px] font-semibold"
          style={{
            color: TONE[status.tone ?? "neutral"].color,
            background: TONE[status.tone ?? "neutral"].bg,
          }}
        >
          <span
            className="size-1.5 rounded-full"
            style={{ background: TONE[status.tone ?? "neutral"].color }}
          />
          {status.label}
        </span>
      )}

      {delta != null && (
        <span
          className="mt-[9px] self-start rounded-full px-2 py-0.5 text-[11px] font-semibold"
          style={{
            color: deltaUp ? "var(--ok)" : "var(--bad)",
            background: deltaUp ? "rgba(34,197,94,.1)" : "rgba(239,68,68,.1)",
          }}
        >
          {deltaUp ? "↑" : "↓"} {delta}
        </span>
      )}

      {caption != null && (
        <span className="mt-[7px] text-[11.5px] leading-snug text-text-low">{caption}</span>
      )}
    </div>
  );
}
