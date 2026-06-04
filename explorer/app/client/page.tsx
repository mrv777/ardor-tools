import { ChainTag, KeyValue, KeyValueList, Mono, Panel } from "@/components/ardor";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import { getBlockchainStatus, getCachedConstants } from "@/lib/ardor/node";
import { CHAIN_LIST } from "@/lib/ardor/chains";
import { chainState, fmt } from "@/lib/ardor/format";

export const metadata = { title: "Node Info" };
export const revalidate = 30;

export default async function ClientPage() {
  const [statusR, constantsR] = await Promise.allSettled([
    getBlockchainStatus(),
    getCachedConstants(),
  ]);
  const status = statusR.status === "fulfilled" ? statusR.value : null;
  const constants = constantsR.status === "fulfilled" ? constantsR.value : null;
  const sync = chainState(status?.blockchainState);
  const chainCount = constants ? Object.keys(constants.chains).length : CHAIN_LIST.length;

  return (
    <PageContainer>
      <PageTitle eyebrow="About" title="Node Info" />
      <p className="-mt-2 text-[13px] text-text-low">
        Details about the Ardor node powering this explorer.
      </p>

      <Panel padded>
        <KeyValueList>
          <KeyValue label="Software">
            <Mono className="text-text-mid">
              {status?.application ?? "Ardor"} {status?.version ?? ""}
            </Mono>
          </KeyValue>
          <KeyValue label="Network">{status?.isTestnet ? "Testnet" : "Mainnet"}</KeyValue>
          <KeyValue label="Sync status">
            <span
              style={{
                color:
                  sync.tone === "ok" ? "var(--ok)" : sync.tone === "warn" ? "var(--warn)" : "var(--text-mid)",
              }}
            >
              {sync.label}
            </span>
          </KeyValue>
          <KeyValue label="Block height">
            <Mono>{status ? fmt(status.numberOfBlocks) : "—"}</Mono>
          </KeyValue>
          <KeyValue label="Chains">
            <Mono>{fmt(chainCount)}</Mono>
          </KeyValue>
          <KeyValue label="Max records / request">
            <Mono>100</Mono>
          </KeyValue>
        </KeyValueList>
      </Panel>

      {constants && (
        <Panel title="Chains" icon="◈" padded>
          <div className="flex flex-wrap gap-2">
            {CHAIN_LIST.map((c) => (
              <ChainTag key={c.id} chain={c} permissioned={c.permissioned} />
            ))}
          </div>
        </Panel>
      )}
    </PageContainer>
  );
}
