import { notFound } from "next/navigation";
import {
  ChainTag,
  HashLink,
  KeyValue,
  KeyValueList,
  Mono,
  Panel,
} from "@/components/ardor";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import { ArdorApiError, getPoll, getPollResult } from "@/lib/ardor/node";
import { fmt } from "@/lib/ardor/format";

export const revalidate = 30;

const VOTING_MODEL: Record<number, string> = {
  0: "1 vote per account",
  1: "By account balance",
  2: "By asset balance",
  3: "By currency balance",
};

export default async function PollPage({
  params,
}: {
  params: Promise<{ chain: string; poll: string }>;
}) {
  const { chain: chainParam, poll: pollId } = await params;
  const chainId = Number(chainParam);

  let poll;
  try {
    poll = await getPoll({ chain: chainId, poll: pollId });
  } catch (err) {
    if (err instanceof ArdorApiError) notFound();
    throw err;
  }

  const result = await getPollResult({ chain: chainId, poll: pollId }).catch(() => null);
  const weights = (result?.results ?? []).map((r) => Number(r.weight) || 0);
  const maxWeight = Math.max(1, ...weights);

  return (
    <PageContainer>
      <PageTitle eyebrow="Poll" title={poll.name} />

      <Panel padded>
        <KeyValueList>
          {poll.description && <KeyValue label="Description">{poll.description}</KeyValue>}
          <KeyValue label="Chain">
            <ChainTag chain={chainId} />
          </KeyValue>
          {poll.accountRS && (
            <KeyValue label="Creator">
              <HashLink value={poll.accountRS} href={`/account/${poll.accountRS}`} head={16} tail={6} />
            </KeyValue>
          )}
          <KeyValue label="Voting model">{VOTING_MODEL[poll.votingModel] ?? `Model ${poll.votingModel}`}</KeyValue>
          <KeyValue label="Finish height">
            <Mono>#{fmt(poll.finishHeight)}</Mono>
          </KeyValue>
        </KeyValueList>
      </Panel>

      <Panel title="Results" icon="▤" padded>
        {poll.options.length === 0 ? (
          <div className="py-6 text-center text-sm text-text-low">No options</div>
        ) : (
          <div className="flex flex-col gap-3 pt-1">
            {poll.options.map((opt, i) => {
              const w = weights[i] ?? 0;
              const pct = Math.round((w / maxWeight) * 100);
              return (
                <div key={i}>
                  <div className="mb-1 flex items-center justify-between text-[13px]">
                    <span className="text-text-hi">{opt}</span>
                    <Mono className="text-text-mid">{fmt(w)}</Mono>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-raised">
                    <div className="h-full rounded-full bg-brand-accent" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {!result && (
          <p className="mt-3 text-[12px] text-text-low">Results are not yet available for this poll.</p>
        )}
      </Panel>
    </PageContainer>
  );
}
