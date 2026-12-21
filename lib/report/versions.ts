import type { UIMessage } from 'ai';

type ReportPart = {
  type: string;
  toolCallId: string;
  state?: string;
  input?: { title?: string; revises?: string };
  output?: { ok?: boolean };
};

/**
 * Version number of every finished report in the chat, keyed by toolCallId.
 * Versions count per report: a part joins an earlier report when its title or
 * `revises` matches any title already in that report's chain.
 */
export function reportVersions(messages: UIMessage[]): Map<string, number> {
  const chains: { titles: Set<string>; count: number }[] = [];
  const versions = new Map<string, number>();

  for (const message of messages) {
    for (const raw of message.parts) {
      const part = raw as unknown as ReportPart;
      if (part.type !== 'tool-create_report' || part.state !== 'output-available' || part.output?.ok === false) continue;
      const title = part.input?.title ?? '';
      const revises = part.input?.revises;
      let chain = chains.find((c) => c.titles.has(title) || (revises !== undefined && c.titles.has(revises)));
      if (!chain) {
        chain = { titles: new Set(), count: 0 };
        chains.push(chain);
      }
      chain.titles.add(title);
      chain.count += 1;
      versions.set(part.toolCallId, chain.count);
    }
  }
  return versions;
}
