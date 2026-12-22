import type { UIMessage } from 'ai';

type VersionedPart = {
  type: string;
  toolCallId: string;
  state?: string;
  input?: { title?: string; revises?: string };
  output?: { ok?: boolean };
};

export type ChainPartType = 'tool-create_report' | 'tool-create_app';

/**
 * Chain number and version of every finished report or app in the chat, keyed
 * by toolCallId. A part joins an earlier chain when its title or `revises`
 * matches any title already in that chain; chains are numbered in order of
 * first appearance. Parts still streaming or whose check failed don't count.
 */
export function chainVersions(
  messages: UIMessage[],
  partType: ChainPartType,
): Map<string, { chain: number; version: number }> {
  const chains: { titles: Set<string>; count: number }[] = [];
  const versions = new Map<string, { chain: number; version: number }>();

  for (const message of messages) {
    for (const raw of message.parts) {
      const part = raw as unknown as VersionedPart;
      if (part.type !== partType || part.state !== 'output-available' || part.output?.ok === false) continue;
      const title = part.input?.title ?? '';
      const revises = part.input?.revises;
      let index = chains.findIndex((c) => c.titles.has(title) || (revises !== undefined && c.titles.has(revises)));
      if (index === -1) {
        chains.push({ titles: new Set(), count: 0 });
        index = chains.length - 1;
      }
      const chain = chains[index];
      chain.titles.add(title);
      chain.count += 1;
      versions.set(part.toolCallId, { chain: index, version: chain.count });
    }
  }
  return versions;
}

const versionsOnly = (m: Map<string, { version: number }>) => new Map([...m].map(([id, v]) => [id, v.version]));

/** Version number of every finished report in the chat, keyed by toolCallId. */
export function reportVersions(messages: UIMessage[]): Map<string, number> {
  return versionsOnly(chainVersions(messages, 'tool-create_report'));
}

/** Version number of every finished app in the chat, keyed by toolCallId. */
export function appVersions(messages: UIMessage[]): Map<string, number> {
  return versionsOnly(chainVersions(messages, 'tool-create_app'));
}

/** toolCallId of the newest finished app in the chat, if any. */
export function latestAppId(messages: UIMessage[]): string | undefined {
  return [...chainVersions(messages, 'tool-create_app').keys()].at(-1);
}
