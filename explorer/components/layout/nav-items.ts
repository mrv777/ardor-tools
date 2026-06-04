/** Primary navigation, shared by the desktop nav and the mobile menu. */
export const NAV_ITEMS = [
  { href: "/blocks", label: "Blocks" },
  { href: "/transactions", label: "Transactions" },
  { href: "/assets", label: "Assets" },
  { href: "/network", label: "Network" },
  { href: "/charts", label: "Analytics" },
  { href: "/markets", label: "Markets" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/polls", label: "Polls" },
  { href: "/cloud", label: "Cloud" },
  { href: "/top-accounts", label: "Rich List" },
] as const;

/**
 * Detail routes are singular (/block/123, /transaction/.., /asset/..) and don't
 * share a prefix with their plural list nav item, so map them back explicitly.
 */
const DETAIL_SEGMENT_TO_NAV: Record<string, string> = {
  "/block": "/blocks",
  "/transaction": "/transactions",
  "/asset": "/assets",
  "/poll": "/polls",
  "/good": "/marketplace",
};

/**
 * Which nav href (if any) should be highlighted for a pathname. Matches the
 * list page exactly or as a sub-path, and folds singular detail routes back
 * onto their list item. Returns null on the home page and on routes with no
 * nav home (e.g. /account/*, /client, /search) so nothing lights up.
 */
export function activeNavHref(pathname: string): string | null {
  if (pathname === "/") return null;
  for (const { href } of NAV_ITEMS) {
    if (pathname === href || pathname.startsWith(`${href}/`)) return href;
  }
  const segment = `/${pathname.split("/")[1] ?? ""}`;
  return DETAIL_SEGMENT_TO_NAV[segment] ?? null;
}
