import { AreaChart, BarChart } from "./charts";

/**
 * Adds a value axis (left-gutter tick labels + horizontal gridlines) and
 * optional x-axis end labels around the bare SVG charts, so a reader gets
 * actual magnitudes instead of just a trend. Pure/deterministic — safe in
 * server components. The gridlines are pinned to the same value domain passed
 * to the chart, so they line up exactly.
 *
 *   baseline="zero" — counts (transactions, accounts): scale starts at 0.
 *   baseline="fit"  — price/ratios: scale fits the data's own min..max.
 */
const PAD = 6;

function niceCeil(v: number): number {
  if (v <= 0) return 1;
  const exp = Math.floor(Math.log10(v));
  const base = 10 ** exp;
  const f = v / base;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * base;
}

function compactNum(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e9) return `${(n / 1e9).toFixed(1).replace(/\.0$/, "")}B`;
  if (a >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
  if (a >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.0$/, "")}k`;
  return String(Math.round(n));
}

export function AxisChart({
  data,
  type,
  baseline = "zero",
  color = "var(--brand-accent)",
  h = 150,
  format = compactNum,
  xLabels,
  gutter = 46,
  tickColor = "var(--text-low)",
  gridColor = "var(--line)",
  className,
}: {
  data: number[];
  type: "bar" | "area";
  baseline?: "zero" | "fit";
  color?: string;
  h?: number;
  format?: (n: number) => string;
  xLabels?: [string, string];
  gutter?: number;
  /** Axis label + gridline colors — override on dark/gradient backgrounds. */
  tickColor?: string;
  gridColor?: string;
  className?: string;
}) {
  const dataMax = data.length ? Math.max(...data) : 0;
  const dataMin = data.length ? Math.min(...data) : 0;

  let domMin: number;
  let domMax: number;
  if (baseline === "fit") {
    domMin = dataMin;
    domMax = dataMax === dataMin ? dataMin + 1 : dataMax;
  } else {
    domMin = 0;
    domMax = niceCeil(dataMax);
  }
  const mid = (domMin + domMax) / 2;
  const ticks = [domMax, mid, domMin];

  // value → pixel y, matching each chart's own mapping so gridlines align.
  const yPx = (t: number) =>
    type === "bar"
      ? h - (domMax > 0 ? (t / domMax) * (h - PAD) : 0)
      : h - PAD - ((t - domMin) / (domMax - domMin || 1)) * (h - 2 * PAD);

  return (
    <div className={className}>
      <div className="flex" style={{ height: h }}>
        <div className="relative shrink-0" style={{ width: gutter }}>
          {ticks.map((t, i) => (
            <span
              key={i}
              className="absolute right-2 font-mono text-[10px] tabular-nums"
              style={{
                top: yPx(t),
                color: tickColor,
                transform:
                  i === 0 ? "translateY(0)" : i === ticks.length - 1 ? "translateY(-100%)" : "translateY(-50%)",
              }}
            >
              {format(t)}
            </span>
          ))}
        </div>

        <div className="relative min-w-0 flex-1">
          {ticks.map((t, i) => (
            <div
              key={i}
              className="absolute inset-x-0 border-t"
              style={{ top: Math.min(yPx(t), h - 0.5), borderTopColor: gridColor }}
            />
          ))}
          {type === "bar" ? (
            <BarChart data={data} h={h} color={color} max={domMax} pad={PAD} />
          ) : (
            <AreaChart data={data} h={h} color={color} domain={[domMin, domMax]} pad={PAD} />
          )}
        </div>
      </div>

      {xLabels && (
        <div
          className="mt-1 flex justify-between font-mono text-[10px] text-text-low"
          style={{ paddingLeft: gutter }}
        >
          <span>{xLabels[0]}</span>
          <span>{xLabels[1]}</span>
        </div>
      )}
    </div>
  );
}
