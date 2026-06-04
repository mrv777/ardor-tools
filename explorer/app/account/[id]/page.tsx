import { notFound } from "next/navigation";
import {
  AccountLabelBadge,
  ChainTag,
  HashLink,
  InfoTip,
  Mono,
  Panel,
  TxRow,
} from "@/components/ardor";
import { CopyButton } from "@/components/ardor/copy-button";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import {
  ArdorApiError,
  getAccount,
  getAccountAssets,
  getAsset,
  getBalance,
  getBlockchainTransactions,
  getCachedConstants,
} from "@/lib/ardor/node";
import { CHAIN_LIST, chainById } from "@/lib/ardor/chains";
import { formatAmount, requestNow } from "@/lib/ardor/format";

export const revalidate = 15;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const title = `Account ${id}`;
  return { title, openGraph: { title }, twitter: { title } };
}

const HISTORY_CHAIN_DEFAULT = 2; // IGNIS — most active child chain

export default async function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ chain?: string }>;
}) {
  const { id } = await params;
  const { chain: chainParam } = await searchParams;
  const historyChain = chainParam ? Number(chainParam) : HISTORY_CHAIN_DEFAULT;

  let account;
  try {
    account = await getAccount({ account: id });
  } catch (err) {
    if (err instanceof ArdorApiError) notFound();
    throw err;
  }

  const rs = account.accountRS ?? id;

  const [balancesSettled, assets, history, constants] = await Promise.all([
    Promise.allSettled(
      CHAIN_LIST.map((c) =>
        getBalance({ chain: c.id, account: rs }).then((b) => ({ chain: c, balance: b })),
      ),
    ),
    getAccountAssets({ account: rs }).catch(() => []),
    getBlockchainTransactions({ chain: historyChain, account: rs, firstIndex: 0, lastIndex: 24 }).catch(
      () => [],
    ),
    getCachedConstants().catch(() => undefined),
  ]);

  const nowMs = requestNow();
  const balances = balancesSettled
    .filter((r) => r.status === "fulfilled")
    .map((r) => (r as PromiseFulfilledResult<{ chain: (typeof CHAIN_LIST)[number]; balance: { balanceNQT: string } }>).value)
    .filter((b) => b.balance.balanceNQT && b.balance.balanceNQT !== "0");

  // getAccountAssets omits name/decimals — enrich from getAsset for correct display
  const enrichedAssets = await Promise.all(
    assets.slice(0, 20).map(async (a) => {
      if (a.decimals != null && a.name) return a;
      try {
        const full = await getAsset({ asset: a.asset });
        return { ...a, name: a.name ?? full.name, decimals: a.decimals ?? full.decimals ?? 0 };
      } catch {
        return { ...a, decimals: a.decimals ?? 0 };
      }
    }),
  );

  const historyChainName = chainById(historyChain)?.name ?? `Chain ${historyChain}`;

  return (
    <PageContainer>
      <PageTitle
        eyebrow="Account"
        title={
          <span className="inline-flex items-center">
            <Mono className="text-lg">{rs}</Mono>
            <CopyButton value={rs} size={15} />
          </span>
        }
        actions={<AccountLabelBadge accountRS={rs} onChainName={account.name} />}
      />

      {/* balances */}
      <Panel title="Balances" icon="◈" padded>
        {balances.length === 0 ? (
          <div className="py-4 text-sm text-text-low">No chain balances held.</div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {balances.map(({ chain, balance }) => (
              <div key={chain.id} className="rounded-xl border border-line bg-page px-4 py-3">
                <ChainTag chain={chain} />
                <Mono className="mt-2 block text-[17px] font-semibold">
                  {formatAmount(balance.balanceNQT, chain.decimals)}
                </Mono>
              </div>
            ))}
          </div>
        )}
        {account.forgedBalanceFQT && account.forgedBalanceFQT !== "0" && (
          <div className="mt-3 inline-flex items-center gap-1 text-[12.5px] text-text-low">
            Total forged
            <InfoTip text="The total ARDR this account has earned in block rewards from forging (Ardor's proof-of-stake equivalent of mining)." />
            : <Mono className="text-text-mid">{formatAmount(account.forgedBalanceFQT, 8)} ARDR</Mono>
          </div>
        )}
      </Panel>

      {/* assets */}
      {enrichedAssets.length > 0 && (
        <Panel title={`Asset Holdings (${enrichedAssets.length})`} icon="◇">
          <div className="flex flex-col">
            {enrichedAssets.map((a) => (
              <div
                key={a.asset}
                className="flex items-center justify-between px-3.5 py-2.5 hover:bg-raised"
              >
                <HashLink value={a.name ?? a.asset} href={`/asset/${a.asset}`} head={20} tail={0} />
                <Mono className="text-[13px]">{formatAmount(a.quantityQNT, a.decimals)}</Mono>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* tx history */}
      <Panel
        title={`Transactions · ${historyChainName}`}
        icon="⇄"
        action={<span className="text-[12px] text-text-low">use the chain selector to switch</span>}
      >
        {history.length === 0 ? (
          <div className="px-3.5 py-8 text-center text-sm text-text-low">
            No {historyChainName} transactions for this account
          </div>
        ) : (
          history.map((tx) => (
            <TxRow key={tx.fullHash} tx={tx} nowMs={nowMs} constants={constants} />
          ))
        )}
      </Panel>
    </PageContainer>
  );
}
