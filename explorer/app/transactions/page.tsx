import { Panel, TxRow } from "@/components/ardor";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import {
  getCachedConstants,
  getLatestTransactions,
  getUnconfirmedTransactions,
} from "@/lib/ardor/node";
import { chainById } from "@/lib/ardor/chains";
import { requestNow } from "@/lib/ardor/format";
import type { Transaction } from "@/lib/ardor/types";

export const metadata = { title: "Transactions" };
export const revalidate = 10;

// When no chain is selected, poll the unconfirmed pool of every chain so pending
// txs on AEUR/MPG/GPS (3/5/6) aren't silently dropped from the All-chains view.
const PENDING_CHAINS = [1, 2, 3, 4, 5, 6, 7];

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ chain?: string }>;
}) {
  const { chain: chainParam } = await searchParams;
  const chain = chainParam ? Number(chainParam) : undefined;

  const pendingChains = chain ? [chain] : PENDING_CHAINS;

  const [txs, pendingSettled, constants] = await Promise.all([
    getLatestTransactions(50, 100),
    Promise.allSettled(pendingChains.map((c) => getUnconfirmedTransactions({ chain: c }))),
    getCachedConstants().catch(() => undefined),
  ]);
  const nowMs = requestNow();

  const filtered: Transaction[] = chain
    ? txs.filter(
        (t) => t.chain === chain || (t.attachment?.chain as number | undefined) === chain,
      )
    : txs;

  const pending: Transaction[] = pendingSettled
    .filter((r): r is PromiseFulfilledResult<Transaction[]> => r.status === "fulfilled")
    .flatMap((r) => r.value)
    .sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0));

  const scope = chain ? chainById(chain)?.name ?? `Chain ${chain}` : "All chains";

  return (
    <PageContainer>
      <PageTitle eyebrow="Explorer" title="Latest Transactions" />
      <p className="-mt-2 text-[13px] text-text-low">
        The most recent transactions across the latest blocks ({scope}).
      </p>

      <Panel
        icon="◔"
        title="Pending"
        action={
          <span className="text-[12px] text-text-low">
            {pending.length === 0 ? "mempool clear" : `${pending.length} unconfirmed`}
          </span>
        }
      >
        {pending.length === 0 ? (
          <div className="px-3.5 py-6 text-center text-sm text-text-low">
            No pending transactions — the mempool is clear.
          </div>
        ) : (
          pending.map((tx) => (
            <TxRow key={tx.fullHash} tx={tx} nowMs={nowMs} constants={constants} />
          ))
        )}
      </Panel>

      <Panel icon="⇄" title={`${filtered.length} recent`}>
        {filtered.length === 0 ? (
          <div className="px-3.5 py-8 text-center text-sm text-text-low">
            No recent transactions{chain ? " for this chain" : ""}
          </div>
        ) : (
          filtered.map((tx) => (
            <TxRow key={tx.fullHash} tx={tx} nowMs={nowMs} constants={constants} />
          ))
        )}
      </Panel>
    </PageContainer>
  );
}
