import Link from "next/link";
import {
  DataTable,
  HashLink,
  InfoTip,
  Mono,
  Panel,
  StatTile,
  TimeAgo,
  type Column,
} from "@/components/ardor";
import { PriceHero } from "@/components/dashboard/price-hero";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import {
  getCoinExchangeOrders,
  getCoinExchangeTrades,
} from "@/lib/ardor/node";
import {
  getMarketSummary,
  getPriceSeries,
  type QuoteCurrency,
} from "@/lib/ardor/markets";
import { chainById, chainDecimals } from "@/lib/ardor/chains";
import { fmt, formatAmount, nqtToCoins, requestNow } from "@/lib/ardor/format";
import type { CoinExchangeOrder, CoinExchangeTrade, MarketSummary } from "@/lib/ardor/types";

export const metadata = { title: "Markets" };
export const revalidate = 30;

const CURRENCIES: QuoteCurrency[] = ["usd", "btc", "eur", "cny"];
const SYMBOL: Record<string, string> = { usd: "$", eur: "€", cny: "¥", btc: "₿" };

// Coin-exchange pairs to offer (childChain sells for ARDR). First = default.
const PAIRS = [
  { key: "2-1", a: 2, b: 1 },
  { key: "4-1", a: 4, b: 1 },
  { key: "7-1", a: 7, b: 1 },
  { key: "2-7", a: 2, b: 7 },
];

function fmtPrice(n: number, currency: string) {
  const sym = SYMBOL[currency] ?? "";
  if (currency === "btc") return `${sym}${n.toFixed(8)}`;
  return `${sym}${n.toLocaleString("en-US", { minimumFractionDigits: currency === "usd" ? 4 : 5, maximumFractionDigits: 5 })}`;
}

export default async function MarketsPage({
  searchParams,
}: {
  searchParams: Promise<{ pair?: string }>;
}) {
  const { pair: pairParam } = await searchParams;
  const pair = PAIRS.find((p) => p.key === pairParam) ?? PAIRS[0];
  const sell = chainById(pair.a);
  const buy = chainById(pair.b);
  const sellName = sell?.name ?? `Chain ${pair.a}`;
  const buyName = buy?.name ?? `Chain ${pair.b}`;

  const [summaries, usdSeries, asksR, bidsR, tradesR] = await Promise.all([
    Promise.allSettled(CURRENCIES.map((c) => getMarketSummary(c))),
    getPriceSeries(7, "usd").catch(() => [] as number[]),
    // asks: orders selling `a` for `b`; bids: orders selling `b` for `a`
    getCoinExchangeOrders({ chain: pair.a, exchange: pair.b, firstIndex: 0, lastIndex: 9 }).catch(() => []),
    getCoinExchangeOrders({ chain: pair.b, exchange: pair.a, firstIndex: 0, lastIndex: 9 }).catch(() => []),
    getCoinExchangeTrades({ chain: pair.a, exchange: pair.b, firstIndex: 0, lastIndex: 24 }).catch(() => []),
  ]);

  const byCurrency = new Map<QuoteCurrency, MarketSummary>();
  summaries.forEach((r, i) => {
    if (r.status === "fulfilled") byCurrency.set(CURRENCIES[i], r.value);
  });
  const usd = byCurrency.get("usd") ?? null;
  const asks: CoinExchangeOrder[] = asksR;
  const bids: CoinExchangeOrder[] = bidsR;
  const trades: CoinExchangeTrade[] = tradesR;
  const nowMs = requestNow();

  const bDec = chainDecimals(pair.b);
  const aDec = chainDecimals(pair.a);

  const orderCols = (
    priceLabel: string,
    priceDec: number,
    qtyDec: number,
  ): Column<CoinExchangeOrder>[] => [
    {
      key: "price",
      header: priceLabel,
      cell: (o) => <Mono>{fmt(nqtToCoins(o.askNQTPerCoin, priceDec), Math.min(priceDec, 8))}</Mono>,
    },
    {
      key: "qty",
      header: "Quantity",
      align: "right",
      cell: (o) => <Mono className="text-text-mid">{formatAmount(o.quantityQNT, qtyDec, 4)}</Mono>,
    },
    {
      key: "acct",
      header: "Account",
      align: "right",
      cell: (o) => (
        <HashLink value={o.accountRS} href={`/account/${o.accountRS}`} head={10} tail={4} size={12.5} />
      ),
    },
  ];

  const tradeCols: Column<CoinExchangeTrade>[] = [
    {
      key: "rate",
      header: `Rate (${sellName}/${buyName})`,
      cell: (t) => <Mono>{t.exchangeRate}</Mono>,
    },
    {
      key: "qty",
      header: `Quantity (${sellName})`,
      align: "right",
      cell: (t) => <Mono className="text-text-mid">{formatAmount(t.quantityQNT, aDec, 4)}</Mono>,
    },
    {
      key: "acct",
      header: "Account",
      align: "right",
      cell: (t) => (
        <HashLink value={t.accountRS} href={`/account/${t.accountRS}`} head={10} tail={4} size={12.5} />
      ),
    },
    {
      key: "age",
      header: "Age",
      align: "right",
      cell: (t) => <TimeAgo ts={t.timestamp} nowMs={nowMs} className="text-[12.5px] text-text-low" />,
    },
  ];

  return (
    <PageContainer>
      <PageTitle eyebrow="Explorer" title="Markets" />

      {/* ARDR fiat price */}
      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-[1.55fr_1fr]">
        {usd ? (
          <PriceHero summary={usd} initialSeries={usdSeries} defaultDays={7} />
        ) : (
          <Panel padded className="flex items-center justify-center">
            <span className="py-16 text-sm text-text-low">
              ARDR market data is temporarily unavailable.
            </span>
          </Panel>
        )}
        <div className="grid grid-cols-2 gap-3.5">
          {CURRENCIES.map((c) => {
            const s = byCurrency.get(c);
            const up = (s?.change24h ?? 0) >= 0;
            return (
              <StatTile
                key={c}
                label={`ARDR · ${c.toUpperCase()}`}
                value={s ? fmtPrice(s.price, c) : "—"}
                delta={s?.change24h != null ? `${Math.abs(s.change24h).toFixed(2)}%` : undefined}
                deltaUp={up}
              />
            );
          })}
        </div>
      </div>

      {/* Coin exchange (on-chain DEX) */}
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-1 inline-flex items-center gap-1.5 text-[15px] font-semibold text-text-hi">
          Coin Exchange
          <InfoTip text="Ardor's built-in DEX: accounts trade one chain's coin directly for another's, on-chain. This is the source of child-chain prices (CoinMarketCap only tracks ARDR)." />
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {PAIRS.map((p) => {
            const active = p.key === pair.key;
            const a = chainById(p.a)?.name ?? p.a;
            const b = chainById(p.b)?.name ?? p.b;
            return (
              <Link
                key={p.key}
                href={`/markets?pair=${p.key}`}
                className={`rounded-full border px-3 py-1 text-[12.5px] font-medium transition-colors ${
                  active
                    ? "border-brand-accent bg-brand-accent/10 text-brand-accent"
                    : "border-line text-text-mid hover:border-line-strong hover:text-text-hi"
                }`}
              >
                {a}/{b}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-2">
        <Panel title={`Sell ${sellName} → ${buyName}`} icon="↗">
          <DataTable
            columns={orderCols(`Price (${buyName}/${sellName})`, bDec, aDec)}
            rows={asks}
            getRowKey={(o) => o.orderFullHash}
            empty={`No open ${sellName}→${buyName} orders`}
          />
        </Panel>
        <Panel title={`Sell ${buyName} → ${sellName}`} icon="↘">
          <DataTable
            columns={orderCols(`Price (${sellName}/${buyName})`, aDec, bDec)}
            rows={bids}
            getRowKey={(o) => o.orderFullHash}
            empty={`No open ${buyName}→${sellName} orders`}
          />
        </Panel>
      </div>

      <Panel title={`Recent ${sellName}/${buyName} Trades`} icon="⇄">
        <DataTable
          columns={tradeCols}
          rows={trades}
          getRowKey={(t, i) => `${t.matchFullHash}-${i}`}
          empty="No recent trades for this pair"
        />
      </Panel>
    </PageContainer>
  );
}
