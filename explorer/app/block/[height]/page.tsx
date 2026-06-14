import { notFound } from "next/navigation";
import {
  HashLink,
  KeyValue,
  KeyValueList,
  Mono,
  Panel,
  TimeAgo,
  TxRow,
} from "@/components/ardor";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import { ArdorApiError, getBlock, getCachedConstants } from "@/lib/ardor/node";
import { fmt, formatAmount, formatTimestamp, requestNow } from "@/lib/ardor/format";

// Recent blocks can be reorged (a once-"confirmed" block can be orphaned and
// replaced at the same height), so keep the stale window short.
export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ height: string }>;
}) {
  const { height } = await params;
  const title = `Block #${height}`;
  return { title, openGraph: { title }, twitter: { title } };
}

export default async function BlockPage({
  params,
}: {
  params: Promise<{ height: string }>;
}) {
  const { height } = await params;
  const h = Number(height);
  // Reject non-numeric / negative heights up front instead of round-tripping to the node.
  if (!Number.isInteger(h) || h < 0) notFound();

  let block;
  try {
    block = await getBlock({ height: h, includeTransactions: true });
  } catch (err) {
    if (err instanceof ArdorApiError) notFound();
    throw err;
  }

  const constants = await getCachedConstants().catch(() => undefined);
  const nowMs = requestNow();
  const txs = block.transactions ?? [];

  return (
    <PageContainer>
      <PageTitle eyebrow="Block" title={<Mono>#{fmt(block.height)}</Mono>} />

      <Panel padded>
        <KeyValueList>
          <KeyValue label="Height">
            <Mono>{fmt(block.height)}</Mono>
          </KeyValue>
          <KeyValue label="Timestamp">
            {formatTimestamp(block.timestamp)}{" "}
            <span className="text-text-low">· <TimeAgo ts={block.timestamp} nowMs={nowMs} /></span>
          </KeyValue>
          <KeyValue label="Block ID">
            <Mono className="break-all text-text-mid">{block.block}</Mono>
          </KeyValue>
          <KeyValue label="Generator">
            <HashLink
              value={block.generatorRS}
              href={`/account/${block.generatorRS}`}
              head={14}
              tail={6}
              copy
            />
          </KeyValue>
          <KeyValue label="Transactions">
            <Mono>{fmt(block.numberOfTransactions)}</Mono>
          </KeyValue>
          <KeyValue label="Total fee">
            <Mono>{formatAmount(block.totalFeeFQT ?? "0", 8)} ARDR</Mono>
          </KeyValue>
          <KeyValue label="Base target">
            <Mono className="text-text-mid">{block.baseTarget}</Mono>
          </KeyValue>
          {block.payloadLength != null && (
            <KeyValue label="Payload length">
              <Mono>{fmt(block.payloadLength)} bytes</Mono>
            </KeyValue>
          )}
          <KeyValue label="Version">
            <Mono>{block.version}</Mono>
          </KeyValue>
          {block.previousBlock && block.height > 0 && (
            <KeyValue label="Previous block">
              <HashLink
                value={String(block.height - 1)}
                href={`/block/${block.height - 1}`}
              >
                #{fmt(block.height - 1)}
              </HashLink>
            </KeyValue>
          )}
        </KeyValueList>
      </Panel>

      <Panel title={`Transactions (${txs.length})`} icon="⇄">
        {txs.length === 0 ? (
          <div className="px-3.5 py-8 text-center text-sm text-text-low">
            This block has no transactions
          </div>
        ) : (
          txs.map((tx) => (
            <TxRow key={tx.fullHash} tx={tx} nowMs={nowMs} constants={constants} />
          ))
        )}
      </Panel>
    </PageContainer>
  );
}
