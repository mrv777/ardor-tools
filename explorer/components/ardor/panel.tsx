import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Rounded surface panel matching the Editorial layout: a header row with an
 * icon tile + title and an optional action (e.g. a "View all" link), over a
 * body. Used for the dashboard tables and the detail-page sections.
 */
export function Panel({
  title,
  icon,
  action,
  actionHref,
  padded = false,
  className,
  bodyClassName,
  children,
}: {
  title?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  actionHref?: string;
  /** add inner padding for prose/KV content (tables manage their own) */
  padded?: boolean;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn("rounded-[18px] border border-line bg-surface p-2", className)}
    >
      {(title || action) && (
        <div className="flex items-center justify-between px-3.5 py-3">
          <div className="flex items-center gap-2.5 text-[14.5px] font-semibold">
            {icon && (
              <span className="grid size-[26px] place-items-center rounded-lg bg-header text-brand-accent-hi">
                {icon}
              </span>
            )}
            {title}
          </div>
          {actionHref ? (
            <Link
              href={actionHref}
              className="cursor-pointer text-[12.5px] font-semibold text-brand-accent hover:text-brand-accent-hi"
            >
              {action ?? "View all"}
            </Link>
          ) : (
            action
          )}
        </div>
      )}
      <div className={cn(padded && "px-3.5 pb-3", bodyClassName)}>{children}</div>
    </section>
  );
}
