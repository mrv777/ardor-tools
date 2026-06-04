import "server-only";

import {
  getAccount,
  getAsset,
  getBlockchainStatus,
  getTransaction,
} from "./node";

const RS_RE = /^ARDOR-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{5}$/i;
const HEX64_RE = /^[0-9a-f]{64}$/i;
const DIGITS_RE = /^\d+$/;

/**
 * Detect what a search query refers to and return the detail-page path
 * (unified search). Order:
 *   ARDOR-… address → account
 *   64-hex          → transaction (probe chains for the one that has it)
 *   digits ≤ height → block height
 *   large digits    → asset, else numeric account id
 * Returns null when nothing resolves. Server-only (probes the node).
 */
export async function resolveSearch(
  query: string,
  selectedChain?: number,
): Promise<string | null> {
  const q = query.trim();
  if (!q) return null;

  if (RS_RE.test(q)) return `/account/${q.toUpperCase()}`;

  if (HEX64_RE.test(q)) {
    const hash = q.toLowerCase();
    const order = [...new Set(
      [selectedChain, 2, 1, 7, 4, 3, 5, 6].filter((c): c is number => typeof c === "number"),
    )];
    // Probe every chain in parallel and take the first that resolves — one round
    // trip instead of up to seven sequential ones. `order` is the tie-break order
    // for the (rare) case a hash exists on more than one chain.
    const settled = await Promise.allSettled(
      order.map((chain) => getTransaction({ chain, fullHash: hash }).then(() => chain)),
    );
    for (let i = 0; i < settled.length; i++) {
      const r = settled[i];
      if (r.status === "fulfilled") return `/transaction/${order[i]}/${hash}`;
    }
    return null;
  }

  if (DIGITS_RE.test(q)) {
    if (q.length <= 9) {
      try {
        const status = await getBlockchainStatus();
        if (Number(q) <= status.numberOfBlocks) return `/block/${q}`;
      } catch {
        /* fall through */
      }
    }
    try {
      const asset = await getAsset({ asset: q });
      if (asset?.asset) return `/asset/${q}`;
    } catch {
      /* not an asset */
    }
    try {
      const account = await getAccount({ account: q });
      if (account?.accountRS) return `/account/${account.accountRS}`;
    } catch {
      /* not an account */
    }
  }

  return null;
}
