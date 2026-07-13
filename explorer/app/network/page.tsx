import {
  ChainTag,
  DataTable,
  ForgerCountdown,
  HashLink,
  InfoTip,
  Mono,
  Panel,
  StatTile,
  type Column,
} from "@/components/ardor";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import {
  getBlockchainStatus,
  getBundlerRates,
  getNextBlockGenerators,
  getPeers,
} from "@/lib/ardor/node";
import { chainState, fmt, formatAmount, requestNow } from "@/lib/ardor/format";
import type { BundlerRate, NextGenerator, Peer } from "@/lib/ardor/types";
import { Archive, Server } from "lucide-react";

export const metadata = { title: "Network" };
export const revalidate = 10;

const PEER_STATE: Record<number, { label: string; color: string }> = {
  0: { label: "Disconnected", color: "var(--text-low)" },
  1: { label: "Connected", color: "var(--ok)" },
  2: { label: "Disconnected", color: "var(--text-low)" },
};

/** A peer is worth listing if it's connected or we at least know something about it. */
function peerHasInfo(p: Peer): boolean {
  return Boolean(p.version || p.platform || p.blockchainState);
}

/**
 * Sort peers for humans: connected first, then synced ones, then newest node
 * version, then by address. Disconnected peers we know nothing about are
 * dropped entirely rather than padding the top of the list.
 */
function sortPeers(peers: Peer[]): Peer[] {
  return peers
    .filter((p) => p.state === 1 || peerHasInfo(p))
    .sort((a, b) => {
      if ((a.state === 1) !== (b.state === 1)) return a.state === 1 ? -1 : 1;
      const aSynced = a.blockchainState === "UP_TO_DATE" ? 0 : 1;
      const bSynced = b.blockchainState === "UP_TO_DATE" ? 0 : 1;
      if (aSynced !== bSynced) return aSynced - bSynced;
      const v = (b.version ?? "").localeCompare(a.version ?? "", undefined, { numeric: true });
      if (v !== 0) return v;
      return (a.announcedAddress || a.address).localeCompare(b.announcedAddress || b.address);
    });
}

const hasService = (p: Peer, s: string) => (p.services ?? []).includes(s);

/**
 * Capability counts. Derived ONLY from currently-connected peers: a known peer's
 * advertised services are last-heard and may be stale (the node could be offline),
 * whereas a live connection means the flags are current and the node is reachable.
 */
function peerCapabilities(connectedPeers: Peer[]) {
  return {
    api: connectedPeers.filter((p) => hasService(p, "API") || hasService(p, "API_SSL")).length,
    archival: connectedPeers.filter((p) => hasService(p, "PRUNABLE")).length,
  };
}

/**
 * A clickable URL for a peer's open API — but ONLY when the node actually
 * published its API port. We never guess the default (27876): a peer can
 * advertise the API service yet run it on a port it never announced, so a
 * guessed link would mostly refuse. http (apiPort) is preferred over https
 * (apiSSLPort) because those SSL endpoints commonly lack a valid certificate.
 */
function apiUrl(p: Peer): string | null {
  const host = (p.announcedAddress || p.address || "").replace(/:\d+$/, "");
  if (!host) return null;
  if (p.apiPort) return `http://${host}:${p.apiPort}/`;
  if (p.apiSSLPort) return `https://${host}:${p.apiSSLPort}/`;
  return null;
}

/** Node-version histogram over peers that report a version (most common first). */
function versionDist(peers: Peer[]): { version: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const p of peers) {
    if (!p.version) continue;
    counts.set(p.version, (counts.get(p.version) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([version, count]) => ({ version, count }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.version.localeCompare(a.version, undefined, { numeric: true }),
    );
}

/** A labeled horizontal share-bar for the version distribution. */
function VersionRow({
  version,
  count,
  total,
  max,
}: {
  version: string;
  count: number;
  total: number;
  max: number;
}) {
  const widthPct = max > 0 ? (count / max) * 100 : 0;
  const sharePct = total > 0 ? (count / total) * 100 : 0;
  return (
    <div className="flex items-center gap-3 px-3.5 py-2">
      <Mono className="w-[64px] shrink-0 text-[13px] text-text-mid">{version}</Mono>
      <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-raised">
        <div
          className="absolute inset-y-0 left-0 rounded-full"
          style={{ width: `${Math.max(widthPct, 1.5)}%`, background: "var(--brand-accent)" }}
        />
      </div>
      <div className="w-[80px] shrink-0 text-right font-mono text-[12.5px] tabular-nums text-text-hi">
        {fmt(count)}
        <span className="ml-1.5 text-text-low">{sharePct.toFixed(0)}%</span>
      </div>
    </div>
  );
}

export default async function NetworkPage() {
  const serverNow = requestNow();
  const [statusR, gensR, ratesR, peersR] = await Promise.allSettled([
    getBlockchainStatus(),
    getNextBlockGenerators({ limit: 12 }),
    getBundlerRates(),
    getPeers({ includePeerInfo: true }),
  ]);

  const status = statusR.status === "fulfilled" ? statusR.value : null;
  const gens = gensR.status === "fulfilled" ? gensR.value : null;
  const rates: BundlerRate[] = ratesR.status === "fulfilled" ? ratesR.value : [];
  const peers: Peer[] = peersR.status === "fulfilled" ? peersR.value : [];
  // numberOfBlocks is a count including genesis; height is zero-based.
  const blockHeight = status ? Math.max(0, status.numberOfBlocks - 1) : null;

  const connectedPeers = peers.filter((p) => p.state === 1);
  const connected = connectedPeers.length;
  const visiblePeers = sortPeers(peers);

  const { api: apiNodes, archival: archivalNodes } = peerCapabilities(connectedPeers);
  const versions = versionDist(connectedPeers);
  const versionTotal = versions.reduce((s, v) => s + v.count, 0);
  const versionMax = versions[0]?.count ?? 0;

  const peerCols: Column<Peer>[] = [
    {
      key: "address",
      header: "Address",
      cell: (p) => <Mono className="text-text-mid">{p.announcedAddress || p.address}</Mono>,
    },
    {
      key: "services",
      header: "Services",
      align: "center",
      cell: (p) => {
        const isApi = hasService(p, "API") || hasService(p, "API_SSL");
        const isArchival = hasService(p, "PRUNABLE");
        const url = isApi ? apiUrl(p) : null;
        return (
          <span className="inline-flex items-center justify-center gap-3">
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                title={`Open this node's API — ${url} (may be offline)`}
                className="text-brand-accent transition-colors hover:text-brand-accent-hi"
              >
                <Server size={14} strokeWidth={2} aria-label="Open node API" />
              </a>
            ) : (
              <span
                title={
                  isApi
                    ? "Advertises an API, but the node didn't publish its port"
                    : "No public API"
                }
                className={isApi ? "text-text-mid" : "text-line"}
              >
                <Server size={14} strokeWidth={2} aria-label={isApi ? "Has API" : "No API"} />
              </span>
            )}
            <span
              title={isArchival ? "Archival — serves prunable history" : "Not archival"}
              className={isArchival ? "text-text-mid" : "text-line"}
            >
              <Archive
                size={14}
                strokeWidth={2}
                aria-label={isArchival ? "Archival node" : "Not archival"}
              />
            </span>
          </span>
        );
      },
    },
    {
      key: "state",
      header: "State",
      cell: (p) => {
        const s = PEER_STATE[p.state] ?? PEER_STATE[0];
        return (
          <span className="inline-flex items-center gap-1.5 text-[12.5px]" style={{ color: s.color }}>
            <span className="size-1.5 rounded-full" style={{ background: s.color }} />
            {s.label}
          </span>
        );
      },
    },
    {
      key: "chainstate",
      header: "Sync",
      cell: (p) => {
        if (!p.blockchainState) return <span className="text-text-low">—</span>;
        const s = chainState(p.blockchainState);
        const color =
          s.tone === "ok" ? "var(--ok)" : s.tone === "warn" ? "var(--warn)" : "var(--text-mid)";
        return <span style={{ color }}>{s.label}</span>;
      },
    },
    {
      key: "version",
      header: "Version",
      cell: (p) => <Mono className="text-text-mid">{p.version ?? "—"}</Mono>,
    },
    {
      key: "platform",
      header: "Platform",
      cell: (p) => <span className="truncate text-text-low">{p.platform ?? "—"}</span>,
    },
  ];

  const genCols: Column<NextGenerator>[] = [
    {
      key: "account",
      header: "Account",
      cell: (g) => (
        <HashLink value={g.accountRS} href={`/account/${g.accountRS}`} head={12} tail={5} size={13} />
      ),
    },
    {
      key: "balance",
      header: (
        <span className="inline-flex items-center gap-1">
          Forging Power (FXT)
          <InfoTip text="An account's effective forging balance in FXT (the parent ARDR forging token). The higher it is, the more often the account is eligible to forge a block." />
        </span>
      ),
      align: "right",
      cell: (g) => <Mono>{fmt(Math.round(g.effectiveBalanceFXT))}</Mono>,
    },
    {
      key: "deadline",
      header: (
        <span className="inline-flex items-center gap-1">
          Est. remaining (s)
          <InfoTip text="Live countdown to this node's predicted absolute hit time. “Due” means that time passed while the node is still waiting for a new block; predictions can change after every block." />
        </span>
      ),
      align: "right",
      cell: (g) => <ForgerCountdown hitTime={g.hitTime} serverNow={serverNow} />,
    },
  ];

  return (
    <PageContainer>
      <PageTitle eyebrow="Explorer" title="Network" />

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        <StatTile
          label="Block Height"
          value={blockHeight != null ? fmt(blockHeight) : "—"}
          status={status ? chainState(status.blockchainState) : undefined}
          info="The total number of blocks in the chain. “Synced” means this explorer's node is fully up to date with the network."
        />
        <StatTile
          label="Active Forgers"
          value={gens ? fmt(gens.activeCount) : "—"}
          caption="reported by this node"
          info="This node's in-memory set of accounts currently eligible to forge. Nodes can report different counts because they have observed different active generators; it is not a chain-wide consensus value."
        />
        <StatTile
          label="Connected Peers"
          value={fmt(connected)}
          caption={`of ${fmt(peers.length)} known`}
          info="Other Ardor nodes this node is actively connected to right now. “Known” includes peers it has heard about but isn't currently connected to."
        />
        <StatTile
          label="API Nodes"
          value={fmt(apiNodes)}
          caption={`of ${fmt(connected)} connected`}
          info="Currently-connected peers advertising the API service (plain or SSL) — nodes that answer API requests, the kind an explorer or wallet can query. Counted only among peers this node is connected to right now, so the capability is live and the node is known reachable (not a stale flag from an offline peer)."
        />
        <StatTile
          label="Archival Nodes"
          value={fmt(archivalNodes)}
          caption={`of ${fmt(connected)} connected`}
          info="Currently-connected peers advertising the PRUNABLE service — they retain and serve prunable data beyond the network's pruning window, the sources for older historical data. Counted only among peers connected right now, so the node is known reachable."
        />
        <StatTile label="Node Version" value={status?.version ?? "—"} caption="Ardor software release" />
      </div>

      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-2">
        <Panel
          title="Upcoming Forgers"
          icon="⛏"
          action={
            <InfoTip text="This node's local prediction of accounts most likely to forge next. The active-generator set is learned in memory, so another explorer or node can legitimately show a different order or count at the same block." />
          }
        >
          <DataTable
            columns={genCols}
            rows={gens?.generators ?? []}
            getRowKey={(g) => g.accountRS}
            empty="No upcoming forgers"
          />
        </Panel>

        <Panel
          title="Bundler Rates"
          icon="◷"
          action={
            <InfoTip text="Bundlers cover the parent-chain (ARDR) fee for child-chain transactions, so users can transact paying fees in the child chain's own coin. This lists the minimum rate each bundler accepts." />
          }
        >
          {rates.length === 0 ? (
            <div className="px-3.5 py-8 text-center text-sm text-text-low">No bundlers reporting</div>
          ) : (
            <div className="flex flex-col">
              <div className="grid grid-cols-[auto_1fr_auto] gap-3 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-text-low">
                <span>Chain</span>
                <span>Bundler account</span>
                <span className="text-right">Min rate / FXT</span>
              </div>
              {rates.map((r, i) => (
                <div
                  key={`${r.accountRS}-${r.chain}-${i}`}
                  className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-3.5 py-2.5 hover:bg-raised"
                >
                  <ChainTag chain={r.chain} />
                  <HashLink
                    value={r.accountRS}
                    href={`/account/${r.accountRS}`}
                    head={10}
                    tail={5}
                    size={13}
                    className="font-normal text-text-mid"
                  />
                  <Mono className="text-right text-[13px]">{formatAmount(r.minRateNQTPerFXT, 8)}</Mono>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <Panel
        title="Node Versions"
        icon="◷"
        action={
          <span className="text-[12.5px] text-text-low">
            {fmt(versionTotal)} connected {versionTotal === 1 ? "peer" : "peers"}
          </span>
        }
      >
        {versions.length === 0 ? (
          <div className="px-3.5 py-8 text-center text-sm text-text-low">
            No version data from connected peers
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-x-7 py-1 sm:grid-cols-2">
            {versions.map((v) => (
              <VersionRow
                key={v.version}
                version={v.version}
                count={v.count}
                total={versionTotal}
                max={versionMax}
              />
            ))}
          </div>
        )}
      </Panel>

      <Panel
        title="Peers"
        icon="◫"
        action={
          <span className="inline-flex items-center gap-2 text-[12.5px] text-text-low">
            {fmt(connected)} connected · {fmt(peers.length)} known
            <InfoTip text="The Services column flags each peer's capabilities: a server icon for a public API and an archive icon for an archival (prunable-history) node — dimmed when the peer lacks that service. The API icon links to the node when it published its API port (so we don't guess and send you to a dead link); a peer can run an API on an unannounced port, in which case the icon stays unlinked." />
          </span>
        }
      >
        <DataTable
          columns={peerCols}
          rows={visiblePeers.slice(0, 100)}
          getRowKey={(p, i) => `${p.address}-${i}`}
          empty="No peers"
        />
      </Panel>
    </PageContainer>
  );
}
