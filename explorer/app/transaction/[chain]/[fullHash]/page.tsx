import { notFound } from "next/navigation";
import {
  ChainTag,
  HashLink,
  KeyValue,
  KeyValueList,
  Mono,
  Panel,
  StatusChip,
  TimeAgo,
  TxRow,
} from "@/components/ardor";
import { CopyButton } from "@/components/ardor/copy-button";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import { ArdorApiError, getCachedConstants, getTransaction, readMessage } from "@/lib/ardor/node";
import { chainDecimals } from "@/lib/ardor/chains";
import { fmt, formatAmount, formatTimestamp, trunc, requestNow } from "@/lib/ardor/format";
import { isChildChainBlock, txStatus, txTypeName } from "@/lib/ardor/tx-types";

// A reorg can orphan a once-confirmed tx, so make ISR explicit (and short)
// rather than letting this page render fully static.
export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ chain: string; fullHash: string }>;
}) {
  const { fullHash } = await params;
  const title = `Transaction ${trunc(fullHash, 10, 8)}`;
  return { title, openGraph: { title }, twitter: { title } };
}

export default async function TransactionPage({
  params,
}: {
  params: Promise<{ chain: string; fullHash: string }>;
}) {
  const { chain: chainParam, fullHash } = await params;
  const chain = Number(chainParam);

  let tx;
  try {
    tx = await getTransaction({ chain, fullHash });
  } catch (err) {
    if (err instanceof ArdorApiError) notFound();
    throw err;
  }

  const constants = await getCachedConstants().catch(() => undefined);
  const nowMs = requestNow();
  const decimals = chainDecimals(tx.chain);
  const isBundle = isChildChainBlock(tx);
  const childHashes = (tx.attachment?.childTransactionFullHashes as string[] | undefined) ?? [];
  const childChain = (tx.attachment?.chain as number | undefined) ?? tx.chain;

  // For ChildChainBlock bundles, resolve each child so the panel can show what
  // every transaction actually is (type, chain, amount, status) inline, instead
  // of forcing a click-through per hash. Detail rows are capped so an unusually
  // large bundle can't fan out into hundreds of node calls; the rest fall back
  // to plain links. Failed fetches degrade to a link too (null row).
  const MAX_CHILD_DETAIL = 60;
  const childTxs =
    isBundle && childHashes.length > 0
      ? await Promise.all(
          childHashes
            .slice(0, MAX_CHILD_DETAIL)
            .map((h) =>
              getTransaction({ chain: childChain, fullHash: h }).catch(() => null),
            ),
        )
      : [];
  const childOverflow = childHashes.slice(childTxs.length);

  // Messages: detect plain/encrypted markers in the attachment. For plain
  // messages, readMessage returns cleanly-decoded text; encrypted ones need the
  // sender/recipient's keys, so we only note their presence.
  const att = tx.attachment ?? {};
  const attKeys = Object.keys(att);
  const hasPlainMessage =
    "message" in att || "messageHash" in att || attKeys.some((k) => /(ArbitraryMessage|PlainMessage)/i.test(k));
  const hasEncryptedMessage =
    "encryptedMessage" in att ||
    "encryptedMessageHash" in att ||
    attKeys.some((k) => /Encrypt/i.test(k));
  const decodedMessage = hasPlainMessage
    ? (await readMessage({ chain, transactionFullHash: fullHash }).catch(() => null))?.message ?? null
    : null;

  return (
    <PageContainer>
      <PageTitle
        eyebrow="Transaction"
        title={<Mono className="text-lg">{trunc(fullHash, 16, 12)}</Mono>}
        actions={<StatusChip status={txStatus(tx)} />}
      />

      <Panel padded>
        <KeyValueList>
          <KeyValue label="Type">{txTypeName(tx.type, tx.subtype, constants)}</KeyValue>
          <KeyValue label="Chain">
            <ChainTag chain={tx.chain} />
          </KeyValue>
          <KeyValue label="From">
            <HashLink value={tx.senderRS} href={`/account/${tx.senderRS}`} head={16} tail={6} copy />
          </KeyValue>
          <KeyValue label="To">
            {tx.recipientRS ? (
              <HashLink
                value={tx.recipientRS}
                href={`/account/${tx.recipientRS}`}
                head={16}
                tail={6}
                copy
              />
            ) : (
              <span className="text-text-low">—</span>
            )}
          </KeyValue>
          {!isBundle && (
            <KeyValue label="Amount">
              <Mono>
                {formatAmount(tx.amountNQT, decimals)} {constants?.chainProperties?.[String(tx.chain)]?.name ?? ""}
              </Mono>
            </KeyValue>
          )}
          <KeyValue label="Fee">
            <Mono>{formatAmount(tx.feeNQT, decimals)}</Mono>
          </KeyValue>
          {tx.block && (
            <KeyValue label="Block">
              <HashLink value={String(tx.height)} href={`/block/${tx.height}`}>
                #{fmt(tx.height)}
              </HashLink>
            </KeyValue>
          )}
          {tx.blockTimestamp != null && (
            <KeyValue label="Timestamp">
              {formatTimestamp(tx.blockTimestamp)}{" "}
              <span className="text-text-low">· <TimeAgo ts={tx.blockTimestamp} nowMs={nowMs} /></span>
            </KeyValue>
          )}
          <KeyValue label="Confirmations">
            <Mono>{fmt(tx.confirmations ?? 0)}</Mono>
          </KeyValue>
          <KeyValue label="Full hash">
            <span className="inline-flex items-center">
              <Mono className="break-all text-text-mid">{fullHash}</Mono>
              <CopyButton value={fullHash} />
            </span>
          </KeyValue>
        </KeyValueList>
      </Panel>

      {isBundle && childHashes.length > 0 && (
        <Panel title={`Child transactions (${childHashes.length})`} icon="⇄">
          <div className="flex flex-col gap-0.5 p-1.5">
            {childTxs.map((child, i) =>
              child ? (
                <TxRow
                  key={child.fullHash}
                  tx={child}
                  nowMs={nowMs}
                  constants={constants}
                />
              ) : (
                <div key={childHashes[i]} className="px-3.5 py-2 hover:bg-raised">
                  <HashLink
                    value={childHashes[i]}
                    href={`/transaction/${childChain}/${childHashes[i]}`}
                    head={20}
                    tail={12}
                  />
                </div>
              ),
            )}
            {childOverflow.map((h) => (
              <div key={h} className="px-3.5 py-2 hover:bg-raised">
                <HashLink
                  value={h}
                  href={`/transaction/${childChain}/${h}`}
                  head={20}
                  tail={12}
                />
              </div>
            ))}
          </div>
        </Panel>
      )}

      {(decodedMessage || hasEncryptedMessage) && (
        <Panel title="Message" icon="✉" padded>
          {decodedMessage && (
            <p className="whitespace-pre-wrap break-words text-[13.5px] text-text-mid">
              {decodedMessage}
            </p>
          )}
          {hasEncryptedMessage && (
            <p className={`text-[13px] text-text-low ${decodedMessage ? "mt-2" : ""}`}>
              This transaction also carries an encrypted message — only the sender and recipient
              can read it.
            </p>
          )}
        </Panel>
      )}

      {tx.attachment && Object.keys(tx.attachment).length > 0 && (
        <Panel title="Attachment" icon="❖" padded>
          <pre className="overflow-x-auto rounded-lg bg-page p-3 font-mono text-[12px] text-text-mid">
            {JSON.stringify(tx.attachment, null, 2)}
          </pre>
        </Panel>
      )}
    </PageContainer>
  );
}
