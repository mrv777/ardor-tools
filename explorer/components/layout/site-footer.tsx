import Link from "next/link";
import { ArdorMark } from "@/components/ardor/logo";

const EXPLORE = [
  { href: "/blocks", label: "Blocks" },
  { href: "/transactions", label: "Transactions" },
  { href: "/assets", label: "Assets" },
  { href: "/markets", label: "Markets" },
  { href: "/top-accounts", label: "Rich List" },
];

const MORE = [
  { href: "/charts", label: "Charts" },
  { href: "/network", label: "Network" },
  { href: "/client", label: "Node info" },
];

function FooterLinks({ items }: { items: { href: string; label: string }[] }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((l) => (
        <li key={l.href}>
          <Link
            href={l.href}
            className="text-[12.5px] text-text-low transition-colors hover:text-text-hi"
          >
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Site footer: brand + secondary links (Charts, Node info) that don't warrant top-nav space. */
export function SiteFooter() {
  return (
    <footer className="mt-8 border-t border-line">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 py-8 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="flex items-center gap-2.5">
          <ArdorMark size={22} />
          <div>
            <div className="text-[13.5px] font-semibold text-text-hi">Ardor.tools</div>
            <div className="text-[12px] text-text-low">Ardor blockchain explorer</div>
          </div>
        </div>
        <div className="flex gap-12">
          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-text-low">
              Explore
            </div>
            <FooterLinks items={EXPLORE} />
          </div>
          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-text-low">
              More
            </div>
            <FooterLinks items={MORE} />
          </div>
        </div>
      </div>
    </footer>
  );
}
