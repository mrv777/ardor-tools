import {
  AccountLabelBadge,
  ChainTag,
  DataTable,
  HashLink,
  InfoTip,
  Mono,
  Panel,
  type Column,
} from "@/components/ardor";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import { chainById } from "@/lib/ardor/chains";
import { fmt, formatAmountExact } from "@/lib/ardor/format";
import { getRichList, type RichListEntry } from "@/lib/ardor/rich-list";
import { redirect } from "next/navigation";

export const metadata = { title: "Rich List" };
export const revalidate = 60;

const DEFAULT_CHAIN = 1;

export default async function TopAccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ chain?: string }>;
}) {
  const { chain: chainParam } = await searchParams;
  // A rich list is always chain-specific; keep the global selector and URL
  // honest instead of showing “All Chains” while silently rendering ARDR.
  if (!chainParam) redirect(`/top-accounts?chain=${DEFAULT_CHAIN}`);
  const chainId = chainParam ? Number(chainParam) : DEFAULT_CHAIN;
  const chain = chainById(chainId);

  const result = await getRichList(chainId, 100);
  const rows = result?.rows ?? [];
  const decimals = result?.chain.decimals ?? chain?.decimals ?? 8;

  const columns: Column<RichListEntry & { rank: number }>[] = [
    {
      key: "rank",
      header: "#",
      cell: (r) => <Mono className="text-text-low">{r.rank}</Mono>,
    },
    {
      key: "account",
      header: "Account",
      cell: (r) => (
        <span className="inline-flex items-center gap-2">
          <HashLink value={r.accountRS} href={`/account/${r.accountRS}`} head={20} tail={6} />
          <AccountLabelBadge accountRS={r.accountRS} onChainName={r.name} />
        </span>
      ),
    },
    {
      key: "balance",
      header: (
        <span className="inline-flex items-center gap-1">
          Balance ({result?.chain.name ?? chain?.name ?? ""})
          <InfoTip text="Confirmed on-chain balance from this explorer's Ardor node. Unconfirmed transactions are not included." />
        </span>
      ),
      align: "right",
      cell: (r) => <Mono>{formatAmountExact(r.balanceNQT, decimals)}</Mono>,
    },
  ];

  const ranked = rows.map((r, i) => ({ ...r, rank: i + 1 }));

  return (
    <PageContainer>
      <PageTitle
        eyebrow="Explorer"
        title="Rich List"
        actions={chain && <ChainTag chain={chain} />}
      />

      {!result ? (
        <Panel padded>
          <div className="py-10 text-center text-sm text-text-low">
            The canonical balance snapshot is temporarily unavailable. Please check back shortly.
          </div>
        </Panel>
      ) : ranked.length === 0 ? (
        <Panel padded>
          <div className="py-10 text-center text-sm text-text-low">
            No accounts have a positive confirmed balance on this chain.
          </div>
        </Panel>
      ) : (
        <Panel>
          <DataTable
            columns={columns}
            rows={ranked}
            getRowKey={(r) => r.accountRS}
            empty="No accounts indexed"
          />
        </Panel>
      )}

      {result && (
        <p className="text-[12px] text-text-low">
          Canonical confirmed balances at block{" "}
          <HashLink
            value={result.block}
            href={`/block/${result.height}`}
            head={8}
            tail={6}
            size={12}
          />{" "}
          (<Mono className="text-text-mid">#{fmt(result.height)}</Mono>). Snapshot generated{" "}
          <time dateTime={new Date(result.generatedAt).toISOString()}>
            {new Date(result.generatedAt).toISOString().replace("T", " ").replace(/\.\d+Z$/, " UTC")}
          </time>.
        </p>
      )}
    </PageContainer>
  );
}
