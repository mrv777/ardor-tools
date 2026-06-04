import {
  ChainTag,
  FeatureUnavailable,
  HashLink,
  Mono,
  Pagination,
  Panel,
} from "@/components/ardor";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import { getCachedConstants, getPolls } from "@/lib/ardor/node";
import {
  chainById,
  chainProperties,
  chainSupports,
  isPermissioned,
} from "@/lib/ardor/chains";
import { fmt } from "@/lib/ardor/format";

export const metadata = { title: "Polls" };
export const revalidate = 30;

const PAGE_SIZE = 25;
const DEFAULT_CHAIN = 2; // IGNIS

export default async function PollsPage({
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
  const supported = chainSupports("voting", props, chainId);

  const polls = supported
    ? await getPolls({ chain: chainId, firstIndex, lastIndex: firstIndex + PAGE_SIZE - 1 }).catch(
        () => [],
      )
    : [];

  return (
    <PageContainer>
      <PageTitle
        eyebrow="Explorer"
        title="Polls"
        actions={chain && <ChainTag chain={chain} permissioned={isPermissioned(props)} />}
      />

      {!supported ? (
        <FeatureUnavailable feature="voting" chainId={chainId} />
      ) : (
        <>
          <Panel>
            {polls.length === 0 ? (
              <div className="px-3.5 py-10 text-center text-sm text-text-low">
                No polls on this chain.
              </div>
            ) : (
              <div className="flex flex-col">
                {polls.map((p) => (
                  <div
                    key={p.poll}
                    className="flex items-center justify-between gap-4 px-3.5 py-3 hover:bg-raised"
                  >
                    <div className="min-w-0">
                      <HashLink value={p.name} href={`/poll/${chainId}/${p.poll}`} head={48} tail={0} />
                      {p.description && (
                        <div className="mt-0.5 line-clamp-1 text-[12.5px] text-text-low">
                          {p.description}
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-[12px] text-text-low">
                      <span>{p.options?.length ?? 0} options</span>
                      <span className="text-text-mid">
                        ends <Mono>#{fmt(p.finishHeight)}</Mono>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
          <Pagination
            page={page}
            hasNext={polls.length === PAGE_SIZE}
            makeHref={(p) => `/polls?chain=${chainId}&page=${p}`}
          />
        </>
      )}
    </PageContainer>
  );
}
