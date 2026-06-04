"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";
import { PageContainer, PageTitle } from "@/components/layout/page-container";

/**
 * Root error boundary. Catches unexpected runtime errors below the root layout
 * (a node timeout, a malformed API response, a render throw) and shows branded
 * fallback UI instead of an unstyled crash. The site header/layout stay mounted.
 * `unstable_retry` (Next 16.2+) re-fetches and re-renders the segment — the right
 * recovery for an explorer whose failures are usually transient upstream blips.
 */
export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <PageContainer>
      <PageTitle eyebrow="Error" title="Something went wrong" />
      <div className="rounded-[18px] border border-line bg-surface p-6 text-[14px] text-text-mid">
        <p>
          This page couldn&apos;t load — the Ardor node or market API may be
          temporarily unavailable. This is usually transient.
        </p>
        <div className="mt-4 flex items-center gap-4">
          <button
            type="button"
            onClick={() => unstable_retry()}
            className="rounded-full border border-line-strong bg-header px-4 py-2 text-[13px] font-semibold text-text-hi transition-colors hover:border-line"
          >
            Try again
          </button>
          <Link
            href="/"
            className="text-[13px] font-semibold text-brand-accent hover:text-brand-accent-hi"
          >
            ← Back to dashboard
          </Link>
        </div>
        {error.digest && (
          <p className="mt-4 font-mono text-[11px] text-text-low">
            Reference: {error.digest}
          </p>
        )}
      </div>
    </PageContainer>
  );
}
