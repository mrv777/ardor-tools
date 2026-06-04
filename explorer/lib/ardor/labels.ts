/**
 * Curated address labels for well-known accounts (exchanges, services, team).
 *
 * Only VERIFIED labels belong here — mislabeling whose funds are whose is
 * actively misleading, so do not guess. Seeded from the old ardor.tools rich
 * list (which labeled a single Bittrex wallet) plus the site owner account.
 * Extend by adding entries below.
 *
 * Self-declared on-chain account names (getAccount.name) are surfaced
 * separately by the rich list / account page and are NOT in this map.
 */
export type LabelKind = "exchange" | "service" | "team" | "contract" | "other";

export interface AccountLabel {
  label: string;
  kind: LabelKind;
}

export const ACCOUNT_LABELS: Record<string, AccountLabel> = {
  "ARDOR-XK2L-Z7NK-VNKM-AZYVT": { label: "Bittrex", kind: "exchange" },
  "ARDOR-2QHM-H99Q-8C9Y-C4XTN": { label: "ardor.tools", kind: "service" },
};

export function getAccountLabel(accountRS: string | undefined): AccountLabel | undefined {
  return accountRS ? ACCOUNT_LABELS[accountRS] : undefined;
}

const KIND_STYLE: Record<LabelKind, string> = {
  exchange: "border-warn/40 text-warn",
  service: "border-brand-accent/40 text-brand-accent-hi",
  team: "border-ok/40 text-ok",
  contract: "border-line-strong text-text-mid",
  other: "border-line-strong text-text-mid",
};

export function labelClass(kind: LabelKind): string {
  return KIND_STYLE[kind] ?? KIND_STYLE.other;
}
