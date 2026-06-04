import { notFound } from "next/navigation";
import {
  ChainTag,
  HashLink,
  KeyValue,
  KeyValueList,
  Mono,
  Panel,
  StatusChip,
} from "@/components/ardor";
import { CopyButton } from "@/components/ardor/copy-button";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import { ArdorApiError, getDGSGood, getDGSGoodsPurchases } from "@/lib/ardor/node";
import { chainDecimals } from "@/lib/ardor/chains";
import { fmt, formatAmount, formatTimestamp } from "@/lib/ardor/format";

export const revalidate = 30;

export default async function GoodPage({
  params,
}: {
  params: Promise<{ chain: string; id: string }>;
}) {
  const { chain: chainParam, id } = await params;
  const chainId = Number(chainParam);

  let good;
  try {
    good = await getDGSGood({ chain: chainId, goods: id, includeCounts: true });
  } catch (err) {
    if (err instanceof ArdorApiError) notFound();
    throw err;
  }

  const [purchases, feedbackPurchases] = await Promise.all([
    getDGSGoodsPurchases({ chain: chainId, goods: id, firstIndex: 0, lastIndex: 24 }).catch(
      () => [],
    ),
    // Pagination-proof feedback: ask the node for only the purchases that carry
    // public feedback, so it shows regardless of where those sales fall.
    getDGSGoodsPurchases({
      chain: chainId,
      goods: id,
      completed: true,
      withPublicFeedbacksOnly: true,
      firstIndex: 0,
      lastIndex: 49,
    }).catch(() => []),
  ]);

  const feedback = feedbackPurchases.flatMap((p) =>
    (p.publicFeedbacks ?? []).map((text) => ({ buyerRS: p.buyerRS, purchase: p.purchase, text })),
  );

  const dec = chainDecimals(chainId);

  return (
    <PageContainer>
      <PageTitle
        eyebrow="Marketplace item"
        title={good.name}
        actions={
          good.delisted ? (
            <StatusChip status="failed" label="Delisted" />
          ) : (
            <StatusChip status="confirmed" label="Listed" />
          )
        }
      />

      <Panel padded>
        <KeyValueList>
          <KeyValue label="Price">
            <Mono className="text-[15px] font-semibold">{formatAmount(good.priceNQT, dec)}</Mono>
          </KeyValue>
          <KeyValue label="Quantity in stock">
            <Mono>{fmt(good.quantity)}</Mono>
          </KeyValue>
          <KeyValue label="Chain">
            <ChainTag chain={chainId} />
          </KeyValue>
          <KeyValue label="Seller">
            <HashLink value={good.sellerRS} href={`/account/${good.sellerRS}`} head={16} tail={6} copy />
          </KeyValue>
          {good.timestamp != null && (
            <KeyValue label="Listed">{formatTimestamp(good.timestamp)}</KeyValue>
          )}
          {good.numberOfPurchases != null && (
            <KeyValue label="Purchases">
              <Mono>{fmt(good.numberOfPurchases)}</Mono>
            </KeyValue>
          )}
          <KeyValue label="Goods ID">
            <span className="inline-flex items-center">
              <Mono className="break-all text-text-mid">{good.goods}</Mono>
              <CopyButton value={good.goods} />
            </span>
          </KeyValue>
        </KeyValueList>
      </Panel>

      {good.description && (
        <Panel title="Description" icon="❖" padded>
          <p className="whitespace-pre-wrap text-[13.5px] text-text-mid">{good.description}</p>
        </Panel>
      )}

      {feedback.length > 0 && (
        <Panel title={`Buyer Feedback (${feedback.length})`} icon="★">
          <div className="flex flex-col gap-3 px-3.5 py-3">
            {feedback.map((f, i) => (
              <div
                key={`${f.purchase}-${i}`}
                className="rounded-xl border border-line bg-raised/40 p-3.5"
              >
                <p className="whitespace-pre-wrap text-[13.5px] text-text-hi">“{f.text}”</p>
                <div className="mt-2">
                  <HashLink
                    value={f.buyerRS}
                    href={`/account/${f.buyerRS}`}
                    head={12}
                    tail={5}
                    size={12}
                    className="font-normal text-text-low"
                  />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {purchases.length > 0 && (
        <Panel title={`Purchases (${purchases.length})`} icon="🛒">
          <div className="flex flex-col">
            <div className="grid grid-cols-[1fr_auto_auto] gap-3 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-text-low">
              <span>Buyer</span>
              <span className="text-right">Qty × Price</span>
              <span className="text-right">Status</span>
            </div>
            {purchases.map((p) => (
              <div
                key={p.purchase}
                className="grid grid-cols-[1fr_auto_auto] items-center gap-3 px-3.5 py-2.5 hover:bg-raised"
              >
                <HashLink
                  value={p.buyerRS}
                  href={`/account/${p.buyerRS}`}
                  head={12}
                  tail={5}
                  size={13}
                  className="font-normal text-text-mid"
                />
                <Mono className="text-right text-[13px]">
                  {fmt(p.quantity)} × {formatAmount(p.priceNQT, dec)}
                </Mono>
                <span className="text-right">
                  <StatusChip
                    size="sm"
                    status={p.pending ? "unconfirmed" : "confirmed"}
                    label={p.pending ? "Pending" : "Complete"}
                  />
                </span>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </PageContainer>
  );
}
