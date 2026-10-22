# ardor.tools explorer (rebuild)

Next.js rebuild of the Ardor blockchain explorer — a multi-chain explorer
rendered with React Server Components against a live Ardor node and the
ardor.tools markets API.

## Stack

- **Next.js 16** App Router + React Server Components, TypeScript, Turbopack
- **Tailwind CSS v4** + **shadcn/ui** (Base UI primitives, `lucide-react`)
- **IBM Plex Sans / Mono** via `next/font` — dark-mode-first
- **pnpm**

## Getting started

```bash
pnpm install
cp .env.example .env.local   # defaults already point at the live ardor.tools proxies
pnpm dev                     # http://localhost:3000
```

Scripts: `pnpm dev` · `pnpm build` · `pnpm start` (port 3010) · `pnpm lint` · `pnpm typecheck` · `pnpm test`.

The indexer stores per-height contributions and advances its cursor only after
all analytics writes succeed. Its first run after upgrading rebuilds the last
14 UTC days; a detected chain reorganization triggers the same repair. Older
analytics are retained. `INDEXER_ONCE=1` performs one update cycle and exits.
To include Mongo integration tests, set `INDEXER_TEST_MONGO_URL`; they use and
remove uniquely named temporary collections in `INDEXER_TEST_DB` (default `ardor`).

## Environment

Two server-side base URLs (never sent to the browser) — see `.env.example`:

| Var             | Dev (default)               | Self-hosted (local node)     |
| --------------- | --------------------------- | ---------------------------- |
| `ARDOR_NODE_URL`| `https://ardor.tools/ardor` | `http://127.0.0.1:27876`     |
| `ARDOR_API_URL` | `https://ardor.tools/api`   | `http://127.0.0.1:3003/api`  |

The node client requests `${ARDOR_NODE_URL}/nxt?requestType=…`; the markets
client requests `${ARDOR_API_URL}/markets/…`.

## Layout

```
app/                 App Router routes (page.tsx = live dashboard)
  globals.css        Ardor design tokens (dark-first) layered over shadcn
  layout.tsx         IBM Plex fonts, dark theme, metadata, TooltipProvider
components/
  ui/                shadcn/ui primitives
  ardor/             design primitives (Logo, Mono, StatusChip, ChainTag,
                     CopyButton, HashLink, Identicon, charts, DataTable, StatTile)
lib/
  ardor/             data layer
    config.ts        env base URLs, MAX_API_RECORDS, revalidate windows
    types.ts         typed node + markets response shapes
    node.ts          server-only node client (:27876) + typed wrappers
    markets.ts       server-only ardorApi markets client (:3003)
    chains.ts        chain catalog (per-chain decimals) + feature gating
    format.ts        trunc / ago / Ardor-epoch timestamps / NQT→coin
```

`lib/ardor/node.ts` and `markets.ts` are `server-only`; import them directly
from server code. The barrel `@/lib/ardor` re-exports only client-safe modules
(types, chains, format).

## Features

- **Dashboard** — live chain tip, recent blocks and transactions, market summary
- **Explorer core** — blocks, transactions, accounts, assets and asset detail,
  with a unified search and a dynamic multi-chain selector (per-chain feature
  gating + permissioned-chain badges) and a realtime tip
- **Markets / DEX** — ARDR price (4 quote pairs + history) and the on-chain Coin
  Exchange (child-chain DEX) order books and recent trades per pair
- **Network** — peers (with API/archival service flags and a node-version
  distribution), forging, and bundler rates
- **Marketplace, polls, cloud** — DGS goods + purchase history, polls, and
  tagged-data (cloud) with in-page search and validated downloads
- **Analytics** — transactions-per-chain and forger distribution, plus
  daily-transactions / active-accounts charts powered by an optional MongoDB
  indexer (`indexer/index.mjs`)
- **Messages** — public on-chain messages decoded on transaction detail
  (encrypted messages are noted as unreadable)

Dark-mode-first, with copy-to-clipboard, mobile nav, and SEO (metadata,
sitemap, robots, dynamic titles).

## Deployment

A standard Next.js app: `pnpm build` then `pnpm start` (serves on port 3010).
Run it behind a reverse proxy and point `ARDOR_NODE_URL` / `ARDOR_API_URL` at an
Ardor node and a markets API it can reach (e.g. over localhost). The optional
analytics charts additionally need a MongoDB that the `indexer/` process writes
to. Set `NEXT_PUBLIC_SITE_URL` to your public origin so canonical URLs, sitemap,
and social-card metadata resolve correctly.
