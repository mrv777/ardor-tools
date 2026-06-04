import { notFound } from "next/navigation";
import {
  HashLink,
  KeyValue,
  KeyValueList,
  Mono,
  Panel,
  TimeAgo,
} from "@/components/ardor";
import { CopyButton } from "@/components/ardor/copy-button";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import {
  ArdorApiError,
  getAsset,
  getAskOrders,
  getAssetAccounts,
  getBidOrders,
  getTrades,
} from "@/lib/ardor/node";
import { chainDecimals } from "@/lib/ardor/chains";
import { fmt, formatAmount, requestNow } from "@/lib/ardor/format";
import type { Order } from "@/lib/ardor/types";

export const revalidate = 30;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const title = `Asset #${id}`;
  return { title, openGraph: { title }, twitter: { title } };
}

export default async function AssetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let asset;
  try {
    asset = await getAsset({ asset: id, includeCounts: true });
  } catch (err) {
    if (err instanceof ArdorApiError) notFound();
    throw err;
  }

  const [asks, bids, trades, holders] = await Promise.all([
    getAskOrders({ asset: id, firstIndex: 0, lastIndex: 9 }).catch(() => []),
    getBidOrders({ asset: id, firstIndex: 0, lastIndex: 9 }).catch(() => []),
    getTrades({ asset: id, firstIndex: 0, lastIndex: 14 }).catch(() => []),
    getAssetAccounts({ asset: id, firstIndex: 0, lastIndex: 14 }).catch(() => []),
  ]);

  const nowMs = requestNow();
  const dec = asset.decimals;
  // settlement chain decimals (price is per-share in chain units); orders/trades carry the chain
  const priceDec = chainDecimals(asks[0]?.chain ?? bids[0]?.chain ?? trades[0]?.chain ?? 2);

  return (
    <PageContainer>
      <PageTitle eyebrow="Asset" title={<Mono className="text-lg">{asset.name}</Mono>} />

      <Panel padded>
        <KeyValueList>
          <KeyValue label="Asset ID">
            <span className="inline-flex items-center">
              <Mono className="break-all text-text-mid">{asset.asset}</Mono>
              <CopyButton value={asset.asset} />
            </span>
          </KeyValue>
          <KeyValue label="Issuer">
            <HashLink value={asset.accountRS} href={`/account/${asset.accountRS}`} head={16} tail={6} copy />
          </KeyValue>
          {asset.description && <KeyValue label="Description">{asset.description}</KeyValue>}
          <KeyValue label="Quantity">
            <Mono>{formatAmount(asset.quantityQNT, dec)}</Mono>
          </KeyValue>
          <KeyValue label="Decimals">
            <Mono>{dec}</Mono>
          </KeyValue>
          {asset.numberOfAccounts != null && (
            <KeyValue label="Holders">
              <Mono>{fmt(asset.numberOfAccounts)}</Mono>
            </KeyValue>
          )}
          {asset.numberOfTrades != null && (
            <KeyValue label="Trades">
              <Mono>{fmt(asset.numberOfTrades)}</Mono>
            </KeyValue>
          )}
          {asset.numberOfTransfers != null && (
            <KeyValue label="Transfers">
              <Mono>{fmt(asset.numberOfTransfers)}</Mono>
            </KeyValue>
          )}
        </KeyValueList>
      </Panel>

      {/* order book */}
      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-2">
        <OrderBook title="Sell Orders (Asks)" orders={asks} dec={dec} priceDec={priceDec} tone="bad" />
        <OrderBook title="Buy Orders (Bids)" orders={bids} dec={dec} priceDec={priceDec} tone="ok" />
      </div>

      {/* recent trades */}
      <Panel title="Recent Trades" icon="⇄">
        {trades.length === 0 ? (
          <div className="px-3.5 py-8 text-center text-sm text-text-low">No trades yet</div>
        ) : (
          <div className="flex flex-col">
            <div className="grid grid-cols-3 gap-3 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-text-low">
              <span>Price</span>
              <span className="text-right">Quantity</span>
              <span className="text-right">Age</span>
            </div>
            {trades.map((t) => (
              <div
                key={`${t.askOrder}-${t.bidOrder}-${t.height}`}
                className="grid grid-cols-3 gap-3 px-3.5 py-2 hover:bg-raised"
              >
                <Mono className="text-[13px]">{formatAmount(t.priceNQTPerShare, priceDec)}</Mono>
                <Mono className="text-right text-[13px]">{formatAmount(t.quantityQNT, dec)}</Mono>
                <TimeAgo
                  ts={t.timestamp}
                  nowMs={nowMs}
                  className="text-right text-[12px] text-text-low"
                />
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* holders */}
      <Panel title="Top Holders" icon="◈">
        {holders.length === 0 ? (
          <div className="px-3.5 py-8 text-center text-sm text-text-low">No holders</div>
        ) : (
          <div className="flex flex-col">
            {holders.map((h) => (
              <div
                key={h.accountRS ?? h.account}
                className="flex items-center justify-between px-3.5 py-2.5 hover:bg-raised"
              >
                <HashLink
                  value={h.accountRS ?? h.account ?? ""}
                  href={`/account/${h.accountRS ?? h.account}`}
                  head={16}
                  tail={6}
                  size={13}
                  className="font-normal text-text-mid"
                />
                <Mono className="text-[13px]">{formatAmount(h.quantityQNT, dec)}</Mono>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </PageContainer>
  );
}

function OrderBook({
  title,
  orders,
  dec,
  priceDec,
  tone,
}: {
  title: string;
  orders: Order[];
  dec: number;
  priceDec: number;
  tone: "ok" | "bad";
}) {
  return (
    <Panel title={title} icon="▤">
      {orders.length === 0 ? (
        <div className="px-3.5 py-6 text-center text-sm text-text-low">No open orders</div>
      ) : (
        <div className="flex flex-col">
          <div className="grid grid-cols-2 gap-3 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-text-low">
            <span>Price</span>
            <span className="text-right">Quantity</span>
          </div>
          {orders.map((o) => (
            <div key={o.order} className="grid grid-cols-2 gap-3 px-3.5 py-2 hover:bg-raised">
              <Mono className="text-[13px]" style={{ color: tone === "ok" ? "var(--ok)" : "var(--bad)" }}>
                {formatAmount(o.priceNQTPerShare, priceDec)}
              </Mono>
              <Mono className="text-right text-[13px]">{formatAmount(o.quantityQNT, dec)}</Mono>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
