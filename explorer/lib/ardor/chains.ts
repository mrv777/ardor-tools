import type { ChainProperties, Constants } from "./types";

/**
 * Chain catalog. The live set + decimals (from getConstants, 2026-06-03) is
 * captured here as the expected baseline, but the real selector should be
 * enumerated dynamically from getConstants at runtime since
 * decimals vary and feature support is gated per chain. `color` and `surfaced`
 * are presentation choices, not node data.
 */
export interface ChainMeta {
  id: number;
  name: string;
  /** smallest-unit → coin scale; AEUR/GPS = 4, the rest = 8 */
  decimals: number;
  color: string;
  /** node reports permissionPolicy CHILD_CHAIN — browse read-only, history-only */
  permissioned: boolean;
  /** part of the active set surfaced in the chain selector by default */
  surfaced: boolean;
}

export const CHAINS: Record<number, ChainMeta> = {
  1: { id: 1, name: "ARDR", decimals: 8, color: "var(--chain-ardor)", permissioned: false, surfaced: true },
  2: { id: 2, name: "IGNIS", decimals: 8, color: "var(--chain-ignis)", permissioned: false, surfaced: true },
  3: { id: 3, name: "AEUR", decimals: 4, color: "var(--chain-aeur)", permissioned: true, surfaced: false },
  4: { id: 4, name: "BITSWIFT", decimals: 8, color: "var(--chain-bitswift)", permissioned: false, surfaced: true },
  5: { id: 5, name: "MPG", decimals: 8, color: "var(--chain-mpg)", permissioned: true, surfaced: false },
  6: { id: 6, name: "GPS", decimals: 4, color: "var(--chain-gps)", permissioned: false, surfaced: false },
  7: { id: 7, name: "NXT", decimals: 8, color: "var(--chain-nxt)", permissioned: false, surfaced: false },
};

export const PARENT_CHAIN_ID = 1;

/** Ordered list for menus; surfaced (active) chains first, then the rest. */
export const CHAIN_LIST: ChainMeta[] = Object.values(CHAINS).sort(
  (a, b) => Number(b.surfaced) - Number(a.surfaced) || a.id - b.id,
);

export function chainById(id: number | string | undefined): ChainMeta | undefined {
  return id == null ? undefined : CHAINS[Number(id)];
}

export function chainByName(name: string): ChainMeta | undefined {
  const upper = name.toUpperCase();
  return Object.values(CHAINS).find((c) => c.name === upper);
}

export function chainColor(id: number | string | undefined): string {
  return chainById(id)?.color ?? "var(--text-low)";
}

export function chainDecimals(id: number | string | undefined): number {
  return chainById(id)?.decimals ?? 8;
}

/* ------------------------------------------------------------------ *
 *  Per-chain feature gating. Drive available sections
 *  from getConstants → chainProperties[id].disabledAPITags rather than
 *  hardcoding, so the explorer never offers a tab the chain can't serve.
 * ------------------------------------------------------------------ */

export type ChainFeature =
  | "payments"
  | "coinExchange"
  | "forging"
  | "assets"
  | "marketplace"
  | "monetarySystem"
  | "aliases"
  | "data"
  | "voting"
  | "shuffling";

/** Feature → the node APITag whose absence disables it. */
const FEATURE_API_TAG: Record<ChainFeature, string | null> = {
  payments: null, // every chain supports payments
  coinExchange: "COIN_EXCHANGE",
  forging: "FORGING",
  assets: "AE",
  marketplace: "DGS",
  monetarySystem: "MS",
  aliases: "ALIASES",
  data: "DATA",
  voting: "VS",
  shuffling: "SHUFFLING",
};

export const ALL_FEATURES = Object.keys(FEATURE_API_TAG) as ChainFeature[];

/**
 * Whether a chain supports a feature, given its live ChainProperties from
 * getConstants. Forging is parent-chain-only; everything else is gated by
 * `disabledAPITags`. When properties are unavailable, default to supported
 * (let the page surface the node's own error rather than hide it wrongly).
 */
export function chainSupports(
  feature: ChainFeature,
  props: ChainProperties | undefined,
  chainId?: number,
): boolean {
  if (feature === "forging") return (chainId ?? -1) === PARENT_CHAIN_ID;
  if (feature === "payments") return true;
  const tag = FEATURE_API_TAG[feature];
  if (!tag || !props?.disabledAPITags) return true;
  return !props.disabledAPITags.includes(tag);
}

/** All features a chain currently supports, from its live properties. */
export function availableFeatures(
  props: ChainProperties | undefined,
  chainId?: number,
): ChainFeature[] {
  return ALL_FEATURES.filter((f) => chainSupports(f, props, chainId));
}

/** Pull a chain's live properties out of a getConstants response. */
export function chainProperties(
  constants: Constants | undefined,
  chainId: number,
): ChainProperties | undefined {
  return constants?.chainProperties?.[String(chainId)];
}

/** A chain is permissioned when its policy is CHILD_CHAIN (AEUR, MPG live). */
export function isPermissioned(props: ChainProperties | undefined): boolean {
  return props?.permissionPolicy === "CHILD_CHAIN";
}

/**
 * Merge the live getConstants chain set with our presentation metadata (color,
 * surfaced), so the selector is driven by what the node actually reports while
 * keeping brand colors. Falls back to the static catalog when constants are
 * absent. Permissioned flag is taken live.
 */
export function chainsFromConstants(constants: Constants | undefined): ChainMeta[] {
  if (!constants?.chainProperties) return CHAIN_LIST;
  const out: ChainMeta[] = [];
  for (const [idStr, props] of Object.entries(constants.chainProperties)) {
    const id = Number(idStr);
    const base = CHAINS[id];
    out.push({
      id,
      name: props.name ?? base?.name ?? `Chain ${id}`,
      decimals: props.decimals ?? base?.decimals ?? 8,
      color: base?.color ?? "var(--text-low)",
      permissioned: isPermissioned(props),
      surfaced: base?.surfaced ?? false,
    });
  }
  return out.sort(
    (a, b) => Number(b.surfaced) - Number(a.surfaced) || a.id - b.id,
  );
}
