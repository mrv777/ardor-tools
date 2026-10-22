/**
 * Dependency-free SVG charts built from a numeric series (AreaChart, BarChart,
 * Spark). Pure and deterministic — gradient ids are derived from the data so
 * server and client render identically. Swap for Recharts/visx later if richer
 * interaction is needed.
 */

function buildPath(
  data: number[],
  w: number,
  h: number,
  pad = 4,
  domain?: readonly [number, number],
) {
  if (data.length === 0) return { line: "", area: "", pts: [] };
  const min = domain ? domain[0] : Math.min(...data);
  const max = domain ? domain[1] : Math.max(...data);
  const rng = max - min || 1;
  const step = (w - pad * 2) / Math.max(data.length - 1, 1);
  const pts = data.map(
    (v, i) =>
      [pad + i * step, h - pad - ((v - min) / rng) * (h - pad * 2)] as const,
  );
  const line = pts
    .map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1))
    .join(" ");
  const last = pts[pts.length - 1];
  const area = `${line} L${last[0].toFixed(1)} ${h} L${pts[0][0].toFixed(1)} ${h} Z`;
  return { line, area, pts };
}

/** Stable, collision-resistant id from the series + color (no randomness). */
function seriesId(prefix: string, data: number[], color: string) {
  let h = 0;
  const s = color + "|" + data.join(",");
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return `${prefix}-${h.toString(36)}`;
}

export function AreaChart({
  data,
  w = 320,
  h = 90,
  color = "var(--brand-accent)",
  fill = true,
  className,
  gradientId,
  domain,
  pad = 6,
}: {
  data: number[];
  w?: number;
  h?: number;
  color?: string;
  fill?: boolean;
  className?: string;
  gradientId?: string;
  /** Pin the value range (e.g. [0, niceMax]) so an axis can align to it. */
  domain?: readonly [number, number];
  pad?: number;
}) {
  const { line, area } = buildPath(data, w, h, pad, domain);
  const id = gradientId ?? seriesId("area", data, color);
  return (
    <svg
      width="100%"
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className={className}
      style={{ display: "block", overflow: "visible" }}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.34" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill && <path d={area} fill={`url(#${id})`} />}
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Spark({
  data,
  w = 96,
  h = 28,
  color = "var(--brand-accent)",
  className,
}: {
  data: number[];
  w?: number;
  h?: number;
  color?: string;
  className?: string;
}) {
  const { line } = buildPath(data, w, h, 2);
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className={className}
      style={{ display: "block" }}
    >
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BarChart({
  data,
  w = 320,
  h = 90,
  color = "var(--brand-accent)",
  className,
  max: maxProp,
  pad = 6,
}: {
  data: number[];
  w?: number;
  h?: number;
  color?: string;
  className?: string;
  /** Pin the top of the scale (e.g. niceMax) so an axis can align to it. */
  max?: number;
  pad?: number;
}) {
  const max = maxProp ?? (Math.max(...data) || 1);
  const bw = (w / data.length) * 0.62;
  const gap = (w / data.length) * 0.38;
  return (
    <svg
      width="100%"
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className={className}
      style={{ display: "block" }}
    >
      {data.map((v, i) => {
        const bh = (v / max) * (h - pad);
        const isLast = i === data.length - 1;
        return (
          <rect
            key={i}
            x={i * (bw + gap) + gap / 2}
            y={h - bh}
            width={bw}
            height={bh}
            rx="1.5"
            fill={color}
            opacity={isLast ? 1 : 0.42}
          />
        );
      })}
    </svg>
  );
}
