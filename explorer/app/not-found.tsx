import Link from "next/link";
import { PageContainer, PageTitle } from "@/components/layout/page-container";

export default function NotFound() {
  return (
    <PageContainer>
      <PageTitle eyebrow="404" title="Not found" />
      <div className="rounded-[18px] border border-line bg-surface p-6 text-[14px] text-text-mid">
        <p>That block, transaction, account, or asset could not be found.</p>
        <Link
          href="/"
          className="mt-4 inline-block text-[13px] font-semibold text-brand-accent hover:text-brand-accent-hi"
        >
          ← Back to dashboard
        </Link>
      </div>
    </PageContainer>
  );
}
