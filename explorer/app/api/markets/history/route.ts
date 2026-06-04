import { NextRequest, NextResponse } from "next/server";
import { getPriceSeries, type QuoteCurrency } from "@/lib/ardor/markets";

const CURRENCIES: QuoteCurrency[] = ["usd", "btc", "eur", "cny"];

/** ARDR price series for the dashboard hero's range control (24H/7D/30D/1Y). */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const days = Math.min(Math.max(Number(sp.get("days")) || 7, 1), 365);
  const currencyParam = (sp.get("currency") ?? "usd") as QuoteCurrency;
  const currency = CURRENCIES.includes(currencyParam) ? currencyParam : "usd";

  try {
    const series = await getPriceSeries(days, currency);
    return NextResponse.json({ days, currency, series });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "history unavailable" },
      { status: 502 },
    );
  }
}
