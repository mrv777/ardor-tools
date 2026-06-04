import {
  DataTable,
  HashLink,
  Mono,
  Pagination,
  Panel,
  TimeAgo,
  type Column,
} from "@/components/ardor";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import { getBlocks } from "@/lib/ardor/node";
import { fmt, formatAmount, requestNow } from "@/lib/ardor/format";
import type { Block } from "@/lib/ardor/types";

export const metadata = { title: "Blocks" };
export const revalidate = 10;

const PAGE_SIZE = 25;

export default async function BlocksPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const page = Math.max(Number(pageParam) || 0, 0);
  const firstIndex = page * PAGE_SIZE;

  const blocks = await getBlocks({
    firstIndex,
    lastIndex: firstIndex + PAGE_SIZE - 1,
  });
  const nowMs = requestNow();

  const columns: Column<Block>[] = [
    {
      key: "height",
      header: "Height",
      cell: (b) => (
        <HashLink value={String(b.height)} href={`/block/${b.height}`}>
          {fmt(b.height)}
        </HashLink>
      ),
    },
    {
      key: "age",
      header: "Age",
      cell: (b) => <TimeAgo ts={b.timestamp} nowMs={nowMs} className="text-text-mid" />,
    },
    {
      key: "txns",
      header: "Transactions",
      align: "right",
      cell: (b) =>
        b.numberOfTransactions > 0 ? (
          <Mono>{fmt(b.numberOfTransactions)}</Mono>
        ) : (
          <span className="text-text-low">0</span>
        ),
    },
    {
      key: "generator",
      header: "Generator",
      cell: (b) => (
        <HashLink
          value={b.generatorRS}
          href={`/account/${b.generatorRS}`}
          head={10}
          tail={5}
          size={13}
          className="font-normal text-text-mid"
        />
      ),
    },
    {
      key: "fee",
      header: "Fee (ARDR)",
      align: "right",
      cell: (b) => <Mono>{formatAmount(b.totalFeeFQT ?? "0", 8, 4)}</Mono>,
    },
  ];

  return (
    <PageContainer>
      <PageTitle eyebrow="Explorer" title="Blocks" />
      <Panel>
        <DataTable
          columns={columns}
          rows={blocks}
          getRowKey={(b) => String(b.height)}
          empty="No blocks"
        />
      </Panel>
      <Pagination
        page={page}
        hasNext={blocks.length === PAGE_SIZE}
        makeHref={(p) => `/blocks?page=${p}`}
      />
    </PageContainer>
  );
}
