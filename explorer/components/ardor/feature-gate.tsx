import { Panel } from "./panel";
import { chainById, type ChainFeature } from "@/lib/ardor/chains";

const LABEL: Record<ChainFeature, string> = {
  payments: "Payments",
  coinExchange: "Coin exchange",
  forging: "Forging",
  assets: "Asset exchange",
  marketplace: "Marketplace",
  monetarySystem: "Monetary system",
  aliases: "Aliases",
  data: "Tagged data",
  voting: "Polls",
  shuffling: "Shuffling",
};

/**
 * Notice shown when a feature isn't enabled on the selected chain (per-chain
 * gating from getConstants). Keeps the page navigable while
 * making clear the chain can't serve this section.
 */
export function FeatureUnavailable({
  feature,
  chainId,
  suggestion = "Switch to a chain that supports it (e.g. IGNIS or NXT) using the chain selector.",
}: {
  feature: ChainFeature;
  chainId: number;
  suggestion?: string;
}) {
  const name = chainById(chainId)?.name ?? `chain ${chainId}`;
  return (
    <Panel padded>
      <div className="py-10 text-center text-sm text-text-low">
        <span className="text-text-mid">{LABEL[feature]}</span> is not enabled on{" "}
        <span className="text-text-mid">{name}</span>. {suggestion}
      </div>
    </Panel>
  );
}
