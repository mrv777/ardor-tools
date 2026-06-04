import { redirect } from "next/navigation";
import { Mono } from "@/components/ardor";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import { resolveSearch } from "@/lib/ardor/search";

export const metadata = { title: "Search" };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; chain?: string }>;
}) {
  const { q, chain } = await searchParams;
  const query = (q ?? "").trim();

  const target = query
    ? await resolveSearch(query, chain ? Number(chain) : undefined)
    : null;

  if (target) redirect(target);

  return (
    <PageContainer>
      <PageTitle eyebrow="Search" title="No match found" />
      <div className="rounded-[18px] border border-line bg-surface p-6 text-[14px] text-text-mid">
        <p>
          Nothing resolved for{" "}
          <Mono className="text-text-hi">{query || "(empty query)"}</Mono>.
        </p>
        <ul className="mt-4 list-disc pl-5 text-[13px] text-text-low">
          <li>Block height — a number up to the current height</li>
          <li>Transaction or block hash — 64 hex characters</li>
          <li>Account — an <Mono>ARDOR-XXXX-XXXX-XXXX-XXXXX</Mono> address</li>
          <li>Asset — its numeric asset ID</li>
        </ul>
        <p className="mt-4 text-[13px] text-text-low">
          For a 64-hex transaction hash, selecting the chain first helps it resolve faster.
        </p>
      </div>
    </PageContainer>
  );
}
