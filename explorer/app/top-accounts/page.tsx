import {
  AccountLabelBadge,
  ChainTag,
  DataTable,
  HashLink,
  Mono,
  Panel,
  type Column,
} from "@/components/ardor";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import { getRichList, getIndexerHeight, type RichListEntry } from "@/lib/ardor/indexer-db";
import { chainById } from "@/lib/ardor/chains";
import { fmt } from "@/lib/ardor/format";

export const metadata = { title: "Rich List" };
export const revalidate = 60;

const DEFAULT_CHAIN = 1; // ARDR — populated immediately from forgers

export default async function TopAccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ chain?: string }>;
}) {
  const { chain: chainParam } = await searchParams;
  const chainId = chainParam ? Number(chainParam) : DEFAULT_CHAIN;
  const chain = chainById(chainId);

  const [rows, indexedHeight] = await Promise.all([
    getRichList(chainId, 100),
    getIndexerHeight(),
  ]);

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
      header: `Balance (${chain?.name ?? ""})`,
      align: "right",
      cell: (r) => (
        <Mono>{r.coins.toLocaleString("en-US", { maximumFractionDigits: chain?.decimals ?? 8 })}</Mono>
      ),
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

      {ranked.length === 0 ? (
        <Panel padded>
          <div className="py-10 text-center text-sm text-text-low">
            Balances for this chain aren&apos;t available yet. Check back shortly, or switch chains
            with the selector.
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

      {indexedHeight != null && (
        <p className="text-[12px] text-text-low">
          Balances updated through block <Mono className="text-text-mid">#{fmt(indexedHeight)}</Mono>.
        </p>
      )}
    </PageContainer>
  );
}
