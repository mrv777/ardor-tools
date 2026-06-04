import { cn } from "@/lib/utils";

/**
 * Monospace span for blockchain primitives (hashes, IDs, heights, amounts,
 * fees, prices). Every such value renders in mono — the design rule.
 */
export function Mono({
  children,
  className,
  ...props
}: React.ComponentPropsWithoutRef<"span">) {
  return (
    <span className={cn("font-mono tracking-[-0.01em]", className)} {...props}>
      {children}
    </span>
  );
}
