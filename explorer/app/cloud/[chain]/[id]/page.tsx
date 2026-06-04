import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import {
  ChainTag,
  HashLink,
  KeyValue,
  KeyValueList,
  Mono,
  Panel,
} from "@/components/ardor";
import { CopyButton } from "@/components/ardor/copy-button";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import { ArdorApiError, getTaggedData } from "@/lib/ardor/node";

export const revalidate = 30;

export default async function TaggedDataPage({
  params,
}: {
  params: Promise<{ chain: string; id: string }>;
}) {
  const { chain: chainParam, id } = await params;
  const chainId = Number(chainParam);

  let item;
  try {
    item = await getTaggedData({ chain: chainId, transactionFullHash: id });
  } catch (err) {
    if (err instanceof ArdorApiError) notFound();
    throw err;
  }

  const downloadHref = `/api/cloud/download?chain=${chainId}&fullHash=${item.transactionFullHash}`;

  return (
    <PageContainer>
      <PageTitle
        eyebrow="Cloud data"
        title={item.name || "Untitled"}
        actions={
          <a
            href={downloadHref}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-[13px] font-semibold text-brand-accent transition-colors hover:border-line-strong hover:text-brand-accent-hi"
          >
            <Download size={14} />
            Download
          </a>
        }
      />

      <Panel padded>
        <KeyValueList>
          <KeyValue label="Chain">
            <ChainTag chain={chainId} />
          </KeyValue>
          {item.channel && <KeyValue label="Channel">{item.channel}</KeyValue>}
          {item.type && <KeyValue label="Type">{item.type}</KeyValue>}
          {item.filename && (
            <KeyValue label="Filename">
              <Mono className="text-text-mid">{item.filename}</Mono>
            </KeyValue>
          )}
          {item.tags && <KeyValue label="Tags">{item.tags}</KeyValue>}
          {item.accountRS && (
            <KeyValue label="Uploader">
              <HashLink value={item.accountRS} href={`/account/${item.accountRS}`} head={16} tail={6} />
            </KeyValue>
          )}
          <KeyValue label="Transaction">
            <span className="inline-flex items-center">
              <HashLink
                value={item.transactionFullHash}
                href={`/transaction/${chainId}/${item.transactionFullHash}`}
                head={16}
                tail={10}
              />
              <CopyButton value={item.transactionFullHash} />
            </span>
          </KeyValue>
        </KeyValueList>
      </Panel>

      {item.description && (
        <Panel title="Description" icon="❖" padded>
          <p className="whitespace-pre-wrap text-[13.5px] text-text-mid">{item.description}</p>
        </Panel>
      )}

      <p className="text-[12px] text-text-low">
        Large uploads may no longer be stored on-chain; this page shows the item&apos;s details.
      </p>
    </PageContainer>
  );
}
