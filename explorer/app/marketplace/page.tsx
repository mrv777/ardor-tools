import {
  ChainTag,
  FeatureUnavailable,
  HashLink,
  InlineSearch,
  Mono,
  Pagination,
  Panel,
} from "@/components/ardor";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import { getCachedConstants, getDGSGoods, searchDGSGoods } from "@/lib/ardor/node";
import {
  chainById,
  chainDecimals,
  chainProperties,
  chainSupports,
  isPermissioned,
} from "@/lib/ardor/chains";
import { formatAmount } from "@/lib/ardor/format";

export const metadata = { title: "Marketplace" };
export const revalidate = 30;

const PAGE_SIZE = 24;
const DEFAULT_CHAIN = 2; // IGNIS

export default async function MarketplacePage({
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
  const supported = chainSupports("marketplace", props, chainId);

  return (
    <PageContainer>
      <PageTitle
        eyebrow="Explorer"
        title="Marketplace"
        actions={chain && <ChainTag chain={chain} permissioned={isPermissioned(props)} />}
      />

      {!supported ? (
        <FeatureUnavailable feature="marketplace" chainId={chainId} />
      ) : (
        <>
          <InlineSearch
            basePath="/marketplace"
            chainId={chainId}
            initialQuery={query ?? ""}
            placeholder="Search goods by name or tag…"
          />
          <Goods chainId={chainId} firstIndex={firstIndex} page={page} query={query} />
        </>
      )}
    </PageContainer>
  );
}

async function Goods({
  chainId,
  firstIndex,
  page,
  query,
}: {
  chainId: number;
  firstIndex: number;
  page: number;
  query?: string;
}) {
  const goods = query
    ? await searchDGSGoods({
        chain: chainId,
        query,
        firstIndex,
        lastIndex: firstIndex + PAGE_SIZE - 1,
      })
    : await getDGSGoods({
        chain: chainId,
        firstIndex,
        lastIndex: firstIndex + PAGE_SIZE - 1,
      });
  const dec = chainDecimals(chainId);

  return (
    <>
      {goods.length === 0 ? (
        <Panel padded>
          <div className="py-10 text-center text-sm text-text-low">
            {query ? `No goods matching “${query}”.` : "No goods listed on this chain."}
          </div>
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {goods.map((g) => (
            <div key={g.goods} className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
              <div className="flex items-start justify-between gap-2">
                <HashLink
                  value={g.name}
                  href={`/good/${chainId}/${g.goods}`}
                  head={40}
                  tail={0}
                  className="text-[14px]"
                />
                {g.delisted && (
                  <span className="rounded-full bg-bad/10 px-2 py-0.5 text-[10.5px] font-semibold text-bad">
                    delisted
                  </span>
                )}
              </div>
              {g.description && (
                <p className="line-clamp-2 text-[12.5px] text-text-low">{g.description}</p>
              )}
              <div className="mt-auto flex items-end justify-between pt-2">
                <Mono className="text-[15px] font-semibold">{formatAmount(g.priceNQT, dec)}</Mono>
                <span className="text-[12px] text-text-low">{g.quantity} in stock</span>
              </div>
            </div>
          ))}
        </div>
      )}
      {!query && (
        <Pagination
          page={page}
          hasNext={goods.length === PAGE_SIZE}
          makeHref={(p) => `/marketplace?chain=${chainId}&page=${p}`}
        />
      )}
    </>
  );
}
