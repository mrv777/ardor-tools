import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Brand mark variant. Swap this single constant to compare the two artwork
 * options (both magenta-removed → transparent, under /public):
 *   "flat" → logo-flat.png  (flat gradient wrench + A)
 *   "glow" → logo-glow.png  (same mark with a neon glow)
 */
const LOGO_VARIANT = "flat" as "flat" | "glow";
const LOGO_SRC = LOGO_VARIANT === "glow" ? "/logo-glow.png" : "/logo-flat.png";

/** Wrench + "A" tools mark. */
export function ArdorMark({
  size = 28,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <Image
      src={LOGO_SRC}
      width={size}
      height={size}
      alt="Ardor"
      priority
      className={cn("block shrink-0", className)}
    />
  );
}

/** Logo + wordmark: **ardor** (600) + .tools (300, 62% opacity). */
export function Wordmark({
  size = 20,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span className={cn("flex items-center gap-[9px]", className)}>
      <ArdorMark size={size * 1.35} />
      {/* wordmark text is dropped below sm to give the search field room on phones */}
      <span
        className="hidden font-sans leading-none tracking-[-0.01em] text-text-hi sm:inline"
        style={{ fontSize: size, fontWeight: 300 }}
      >
        <b className="font-semibold">ardor</b>
        <span className="font-light opacity-[0.62]">.tools</span>
      </span>
    </span>
  );
}
