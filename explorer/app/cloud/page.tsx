import {
  ChainTag,
  DataTable,
  FeatureUnavailable,
  HashLink,
  InlineSearch,
  Pagination,
  Panel,
  type Column,
} from "@/components/ardor";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import { getAllTaggedData, getCachedConstants, searchTaggedData } from "@/lib/ardor/node";
import {
  chainById,
  chainProperties,
  chainSupports,
  isPermissioned,
} from "@/lib/ardor/chains";
import type { TaggedData } from "@/lib/ardor/types";

export const metadata = { title: "Cloud Data" };
export const revalidate = 30;

const PAGE_SIZE = 25;
const DEFAULT_CHAIN = 2; // IGNIS

export default async function CloudPage({
  searchParams,
}: {
  searchParams: Promise<{ chain?: string; page?: string; q?: string }>;
}) {
  const { chain: chainParam, page: pageParam, q } = await searchParams;
  const chainId = chainParam ? Number(chainParam) : DEFAULT_CHAIN;
  const query = q?.trim() || undefined;
  const page = query ? 0 : Math.max(Number(pageParam) || 0, 0);
  const firstIndex = page * PAGE_SIZE;

  const constants = await getCachedConstants().catch(() => undefined);
  const props = chainProperties(constants, chainId);
  const chain = chainById(chainId);
  const supported = chainSupports("data", props, chainId);

  const data = !supported
    ? []
    : query
      ? await searchTaggedData({
          chain: chainId,
          query,
          firstIndex,
          lastIndex: firstIndex + PAGE_SIZE - 1,
        }).catch(() => [])
      : await getAllTaggedData({
          chain: chainId,
          firstIndex,
          lastIndex: firstIndex + PAGE_SIZE - 1,
        }).catch(() => []);

  const columns: Column<TaggedData>[] = [
    {
      key: "name",
      header: "Name",
      cell: (d) => (
        <HashLink
          value={d.name || d.transactionFullHash}
          href={`/cloud/${chainId}/${d.transactionFullHash}`}
          head={32}
          tail={0}
        />
      ),
    },
    {
      key: "channel",
      header: "Channel",
      cell: (d) => <span className="text-text-mid">{d.channel || "—"}</span>,
    },
    {
      key: "type",
      header: "Type",
      cell: (d) => <span className="text-text-low">{d.type || "—"}</span>,
    },
    {
      key: "account",
      header: "Uploader",
      cell: (d) =>
        d.accountRS ? (
          <HashLink
            value={d.accountRS}
            href={`/account/${d.accountRS}`}
            head={10}
            tail={5}
            size={13}
            className="font-normal text-text-mid"
          />
        ) : (
          <span className="text-text-low">—</span>
        ),
    },
  ];

  return (
    <PageContainer>
      <PageTitle
        eyebrow="Explorer"
        title="Cloud Data"
        actions={chain && <ChainTag chain={chain} permissioned={isPermissioned(props)} />}
      />

      {!supported ? (
        <FeatureUnavailable feature="data" chainId={chainId} />
      ) : (
        <>
          <InlineSearch
            basePath="/cloud"
            chainId={chainId}
            initialQuery={query ?? ""}
            placeholder="Search cloud data by name or tag…"
          />
          <Panel>
            <DataTable
              columns={columns}
              rows={data}
              getRowKey={(d) => d.transactionFullHash}
              empty={query ? `No cloud data matching “${query}”` : "No tagged data on this chain"}
            />
          </Panel>
          {!query && (
            <Pagination
              page={page}
              hasNext={data.length === PAGE_SIZE}
              makeHref={(p) => `/cloud?chain=${chainId}&page=${p}`}
            />
          )}
        </>
      )}
    </PageContainer>
  );
}
