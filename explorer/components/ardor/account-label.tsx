import { cn } from "@/lib/utils";
import { getAccountLabel, labelClass } from "@/lib/ardor/labels";

/**
 * Identity badge for an account: a curated label (e.g. an exchange) takes
 * priority; otherwise the account's self-declared on-chain name is shown.
 * Renders nothing when neither is known.
 */
export function AccountLabelBadge({
  accountRS,
  onChainName,
  className,
}: {
  accountRS?: string;
  onChainName?: string | null;
  className?: string;
}) {
  const curated = getAccountLabel(accountRS);

  if (curated) {
    return (
      <span
        className={cn(
          "inline-flex items-center rounded-md border bg-raised px-2 py-0.5 text-[11.5px] font-semibold",
          labelClass(curated.kind),
          className,
        )}
        title={`${curated.label} (${curated.kind})`}
      >
        {curated.label}
      </span>
    );
  }

  if (onChainName) {
    return (
      <span
        className={cn(
          "inline-flex items-center rounded-md border border-line bg-raised px-2 py-0.5 text-[11.5px] font-medium text-text-mid",
          className,
        )}
        title="Self-declared account name"
      >
        {onChainName}
      </span>
    );
  }

  return null;
}
