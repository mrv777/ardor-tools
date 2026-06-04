/**
 * Deterministic 2-tone geometric identicon from a hash seed. Hash the seed →
 * 32-bit int; hue = h % 360;
 * c1 = hsl(hue 55% 52%), c2 = hsl((hue+40) 60% 38%); fill a 2×2 grid where each
 * cell is c1 if a corresponding bit is set, over a c2 background.
 *
 * Pure + deterministic, so it renders identically on server and client.
 */
export function Identicon({
  seed,
  size = 26,
  className,
}: {
  seed: string;
  size?: number;
  className?: string;
}) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  const c1 = `hsl(${hue} 55% 52%)`;
  const c2 = `hsl(${(hue + 40) % 360} 60% 38%)`;
  const bit = (n: number) => (h >> n) & 1;

  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius: 8,
        overflow: "hidden",
        flex: "none",
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gridTemplateRows: "1fr 1fr",
        background: c2,
      }}
      aria-hidden
    >
      {[0, 2, 4, 6].map((n, i) => (
        <div key={i} style={{ background: bit(n) ? c1 : "transparent" }} />
      ))}
    </div>
  );
}
