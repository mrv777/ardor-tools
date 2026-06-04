import { cn } from "@/lib/utils";

/**
 * Key/value detail rows for the block / tx / account / asset pages. Label sits
 * left in muted text; value flows right and may wrap (hashes use mono).
 */
export function KeyValueList({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <dl className={cn("divide-y divide-line", className)}>{children}</dl>;
}

export function KeyValue({
  label,
  children,
  className,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-1 py-3 sm:grid-cols-[200px_1fr] sm:gap-4",
        className,
      )}
    >
      <dt className="text-[13px] text-text-mid">{label}</dt>
      <dd className="min-w-0 break-words text-[13px] text-text-hi">{children}</dd>
    </div>
  );
}
