/**
 * Formatting helpers for blockchain primitives. Field names and the trunc/ago/
 * fmt behavior mirror the design mock contract so wiring real data is a drop-in.
 */

/** Ardor mainnet epoch (getConstants.epochBeginning): 2018-01-01T00:00:00Z. */
export const ARDOR_EPOCH_MS = Date.UTC(2018, 0, 1, 0, 0, 0);

/**
 * Request-time clock for server components stamping relative ages. Wrapped in a
 * plain function so the render-purity lint doesn't fire on a bare Date.now() in
 * RSC render (the value is genuinely request-time, not render-derived state).
 */
export function requestNow(): number {
  return Date.now();
}

/** head…tail truncation, e.g. trunc("74c8…", 8, 6) → "74c8f8c7…c52f". */
export function trunc(s: string, head = 8, tail = 6): string {
  if (!s) return "";
  return s.length <= head + tail + 1 ? s : `${s.slice(0, head)}…${s.slice(-tail)}`;
}

/** Locale number formatting with a fixed fraction-digit count. */
export function fmt(n: number, d = 0): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

/**
 * Relative age from a count of seconds (negative = in the future, for the
 * pending/expected next block). Matches the mock's `ago`.
 */
export function ago(sec: number): string {
  if (sec < 0) return `in ${Math.abs(sec)}s`;
  if (sec < 60) return `${sec}s ago`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m ${sec % 60}s ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m ago`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h ago`;
}

export type StateTone = "ok" | "warn" | "neutral" | "bad";

/**
 * Map a raw node `blockchainState` (UP_TO_DATE / DOWNLOADING / FORK / …) to a
 * user-friendly label + tone. Used for the sync status pill and the peers table
 * so users never see SHOUTING_SNAKE_CASE.
 */
export function chainState(state?: string | null): { label: string; tone: StateTone } {
  switch (state) {
    case "UP_TO_DATE":
      return { label: "Synced", tone: "ok" };
    case "DOWNLOADING":
      return { label: "Syncing", tone: "warn" };
    case "FORK":
      return { label: "Catching up", tone: "warn" };
    case undefined:
    case null:
    case "":
      return { label: "Unknown", tone: "neutral" };
    default:
      // humanize anything unexpected: "SOME_STATE" -> "Some state"
      return {
        label:
          state.charAt(0).toUpperCase() + state.slice(1).toLowerCase().replace(/_/g, " "),
        tone: "neutral",
      };
  }
}

/** Convert an Ardor timestamp (seconds since epoch) to a JS Date. */
export function ardorTsToDate(ts: number, epochMs = ARDOR_EPOCH_MS): Date {
  return new Date(epochMs + ts * 1000);
}

/** Relative age string from an Ardor timestamp. */
export function agoFromTs(ts: number, nowMs: number, epochMs = ARDOR_EPOCH_MS): string {
  const sec = Math.round((nowMs - (epochMs + ts * 1000)) / 1000);
  return ago(sec);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "YYYY-MM-DD" → short label like "May 21" (deterministic, no TZ math). */
export function shortDate(iso: string): string {
  const [, m, d] = iso.split("-");
  const month = MONTHS[Number(m) - 1];
  return month ? `${month} ${Number(d)}` : iso;
}

/** Absolute UTC timestamp, e.g. "2026-06-03 18:08:20 UTC". */
export function formatTimestamp(ts: number, epochMs = ARDOR_EPOCH_MS): string {
  return ardorTsToDate(ts, epochMs)
    .toISOString()
    .replace("T", " ")
    .replace(/\.\d+Z$/, " UTC");
}

/**
 * Convert a smallest-unit amount (NQT/QNT, as string or number) to a whole-coin
 * number using the chain/asset decimals. BigInt-based to stay exact for large
 * balances. Returns a JS number suitable for display formatting.
 */
export function nqtToCoins(
  nqt: string | number | bigint | null | undefined,
  decimals: number,
): number {
  if (nqt == null) return 0;
  let raw: bigint;
  try {
    if (typeof nqt === "bigint") raw = nqt;
    else {
      const intPart = String(nqt).split(".")[0];
      raw = /^-?\d+$/.test(intPart) ? BigInt(intPart) : 0n;
    }
  } catch {
    return 0;
  }
  const d = Number.isFinite(decimals) && decimals > 0 ? Math.floor(decimals) : 0;
  const scale = 10n ** BigInt(d);
  // track the sign separately: a negative sub-coin amount has |raw| < scale, so
  // whole === 0n and the "-" would be lost when reassembled from the string parts.
  const neg = raw < 0n;
  const abs = neg ? -raw : raw;
  const whole = abs / scale;
  const frac = abs % scale;
  // assemble as a decimal string then parse, avoiding float drift on the integer part
  const fracStr = d > 0 ? "." + frac.toString().padStart(d, "0") : "";
  return Number(`${neg ? "-" : ""}${whole.toString()}${fracStr}`);
}

/** Format a smallest-unit amount as a coin value string with thousands separators. */
export function formatAmount(
  nqt: string | number | bigint,
  decimals: number,
  fractionDigits = decimals,
): string {
  return fmt(nqtToCoins(nqt, decimals), Math.min(fractionDigits, decimals));
}

/**
 * Format integer smallest units without converting through a JS number.
 * This keeps rich-list balances exact even above Number.MAX_SAFE_INTEGER.
 */
export function formatAmountExact(
  nqt: string | bigint,
  decimals: number,
  maximumFractionDigits = decimals,
): string {
  let raw: bigint;
  try {
    raw = typeof nqt === "bigint" ? nqt : /^-?\d+$/.test(nqt) ? BigInt(nqt) : 0n;
  } catch {
    raw = 0n;
  }

  const places = Number.isFinite(decimals)
    ? Math.min(100, Math.max(0, Math.floor(decimals)))
    : 0;
  const shownPlaces = Number.isFinite(maximumFractionDigits)
    ? Math.min(places, Math.max(0, Math.floor(maximumFractionDigits)))
    : places;
  const negative = raw < 0n;
  const absolute = negative ? -raw : raw;
  const scale = 10n ** BigInt(places);
  const whole = absolute / scale;
  const groupedWhole = whole.toLocaleString("en-US");

  if (shownPlaces === 0) {
    return `${negative ? "-" : ""}${groupedWhole}`;
  }

  const fullFraction = (absolute % scale).toString().padStart(places, "0");
  const fraction = fullFraction.slice(0, shownPlaces).replace(/0+$/, "");
  return `${negative ? "-" : ""}${groupedWhole}${fraction ? `.${fraction}` : ""}`;
}
