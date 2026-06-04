import Link from "next/link";
import { cn } from "@/lib/utils";

/** Consistent page width + padding for all routes. */
export function PageContainer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto flex max-w-[1280px] flex-col gap-5 px-4 py-6 sm:px-6", className)}>
      {children}
    </div>
  );
}

/** Page heading row: an eyebrow (entity type), a mono/sans title, and actions. */
export function PageTitle({
  eyebrow,
  title,
  actions,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && (
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-low">
            {eyebrow}
          </div>
        )}
        <h1 className="min-w-0 break-all text-xl font-semibold text-text-hi">{title}</h1>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

/** A small back/related link rendered under a title. */
export function CrumbLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-[13px] text-brand-accent hover:text-brand-accent-hi">
      {children}
    </Link>
  );
}
