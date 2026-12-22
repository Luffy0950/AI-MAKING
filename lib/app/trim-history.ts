import type { UIMessage } from 'ai';
import { chainVersions } from '@/lib/report/versions';

export const OMITTED_CODE = '[older version, code omitted]';

/**
 * Chat history for the model with the code of older app versions left out:
 * only the latest version of each app keeps its full code, which saves the
 * free daily quota. The saved chat is not touched (returns new messages).
 */
export function trimOldAppCode(messages: UIMessage[]): UIMessage[] {
  const chains = chainVersions(messages, 'tool-create_app');
  const latest = new Map<number, number>();
  for (const { chain, version } of chains.values()) latest.set(chain, Math.max(latest.get(chain) ?? 0, version));

  const isOld = (id: string) => {
    const v = chains.get(id);
    return v !== undefined && v.version < latest.get(v.chain)!;
  };

  return messages.map((message) => {
    if (!message.parts.some((p) => p.type === 'tool-create_app' && isOld((p as { toolCallId: string }).toolCallId))) {
      return message;
    }
    return {
      ...message,
      parts: message.parts.map((p) => {
        const part = p as typeof p & { toolCallId?: string; input?: Record<string, unknown> };
        if (p.type !== 'tool-create_app' || !part.toolCallId || !isOld(part.toolCallId)) return p;
        return { ...part, input: { ...part.input, code: OMITTED_CODE } } as typeof p;
      }),
    };
  });
}
