import {
  ChainTag,
  DataTable,
  HashLink,
  Mono,
  Pagination,
  Panel,
  type Column,
} from "@/components/ardor";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import { getAllAssets, getCachedConstants } from "@/lib/ardor/node";
import {
  chainById,
  chainProperties,
  chainSupports,
  isPermissioned,
} from "@/lib/ardor/chains";
import { formatAmount, trunc } from "@/lib/ardor/format";
import type { Asset } from "@/lib/ardor/types";

export const metadata = { title: "Assets" };
export const revalidate = 30;

const PAGE_SIZE = 25;
const DEFAULT_CHAIN = 2; // IGNIS

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ chain?: string; page?: string }>;
}) {
  const { chain: chainParam, page: pageParam } = await searchParams;
  const chainId = chainParam ? Number(chainParam) : DEFAULT_CHAIN;
  const page = Math.max(Number(pageParam) || 0, 0);
  const firstIndex = page * PAGE_SIZE;

  const constants = await getCachedConstants().catch(() => undefined);
  const props = chainProperties(constants, chainId);
  const chain = chainById(chainId);
  const supportsAssets = chainSupports("assets", props, chainId);

  return (
    <PageContainer>
      <PageTitle
        eyebrow="Explorer"
        title="Assets"
        actions={
          chain && (
            <ChainTag chain={chain} permissioned={isPermissioned(props)} />
          )
        }
      />

      {!supportsAssets ? (
        <Panel padded>
          <div className="py-10 text-center text-sm text-text-low">
            The asset exchange is not enabled on{" "}
            <span className="text-text-mid">{chain?.name ?? `chain ${chainId}`}</span>. Switch
            to a chain with assets (e.g. IGNIS, NXT) using the chain selector.
          </div>
        </Panel>
      ) : (
        <AssetTable chainId={chainId} firstIndex={firstIndex} page={page} />
      )}
    </PageContainer>
  );
}

async function AssetTable({
  chainId,
  firstIndex,
  page,
}: {
  chainId: number;
  firstIndex: number;
  page: number;
}) {
  const assets = await getAllAssets({
    chain: chainId,
    firstIndex,
    lastIndex: firstIndex + PAGE_SIZE - 1,
  });

  const columns: Column<Asset>[] = [
    {
      key: "name",
      header: "Name",
      cell: (a) => (
        <HashLink value={a.name || a.asset} href={`/asset/${a.asset}`} head={24} tail={0} />
      ),
    },
    {
      key: "asset",
      header: "Asset ID",
      cell: (a) => <Mono className="text-text-mid">{trunc(a.asset, 8, 6)}</Mono>,
    },
    {
      key: "decimals",
      header: "Dec",
      align: "right",
      cell: (a) => <Mono className="text-text-mid">{a.decimals}</Mono>,
    },
    {
      key: "quantity",
      header: "Quantity",
      align: "right",
      cell: (a) => <Mono>{formatAmount(a.quantityQNT, a.decimals)}</Mono>,
    },
    {
      key: "issuer",
      header: "Issuer",
      cell: (a) => (
        <HashLink
          value={a.accountRS}
          href={`/account/${a.accountRS}`}
          head={10}
          tail={5}
          size={13}
          className="font-normal text-text-mid"
        />
      ),
    },
  ];

  return (
    <>
      <Panel>
        <DataTable
          columns={columns}
          rows={assets}
          getRowKey={(a) => a.asset}
          empty="No assets on this chain"
        />
      </Panel>
      <Pagination
        page={page}
        hasNext={assets.length === PAGE_SIZE}
        makeHref={(p) => `/assets?chain=${chainId}&page=${p}`}
      />
    </>
  );
}
