import { google } from '@ai-sdk/google';
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from 'ai';
import { MODEL_ID, WEB_SEARCH } from '@/lib/config';
import { SYSTEM_PROMPT } from '@/lib/system-prompt';
import { friendlyError } from '@/lib/errors';
import { prepareMessages } from '@/lib/files/prepare';
import { buildTools } from '@/lib/tools';
import { repairToolInput } from '@/lib/report/repair';
import { withFallbacks } from '@/lib/models';
import { buildBackups } from '@/lib/backups';
import { toBackupPrompt } from '@/lib/files/backup-prompt';
import { requireUser } from '@/lib/auth/guard';
import { trimOldAppCode } from '@/lib/app/trim-history';
import { getDb } from '@/lib/db/connection';
import { logUsage } from '@/lib/db/usage';
import { usageRecorder } from '@/lib/usage-recorder';

export const maxDuration = 60;

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const { messages }: { messages: UIMessage[] } = await req.json();
  // Who asked, which AI answered, how long it took and the token count. Never the text.
  const usage = usageRecorder({ userId: auth.id, write: async (e) => logUsage(await getDb(), e) });
  // Turn attached Excel/CSV/Word/text files into text the model can read; PDFs pass through.
  const { messages: prepared, files } = await prepareMessages(messages);

  // Gemini first; when its free limit is reached, the same step runs on each backup AI that has a key.
  let usedBackup: string | undefined;
  const model = withFallbacks(google(MODEL_ID), buildBackups(process.env), {
    onSwitch: (label) => {
      usedBackup = label;
      usage.provider(label);
    },
    toBackupPrompt,
  });

  const result = streamText({
    model,
    instructions: SYSTEM_PROMPT,
    // Only the newest version of each app keeps its full code (saves the free quota).
    messages: await convertToModelMessages(trimOldAppCode(prepared)),
    tools: buildTools({ files, tavilyKey: process.env.TAVILY_API_KEY, googleSearch: WEB_SEARCH }),
    // Room to search, analyze tables, calculate, build the report, then answer.
    stopWhen: isStepCount(8),
    // Fix small slips in tool calls (e.g. block type "p", lists sent as quoted text) instead of spending a retry.
    repairToolCall: async ({ toolCall }) => {
      try {
        const before = JSON.parse(toolCall.input);
        const after = JSON.stringify(repairToolInput(toolCall.toolName, before));
        return after === JSON.stringify(before) ? null : { ...toolCall, input: after };
      } catch {
        return null;
      }
    },
    abortSignal: req.signal,
    onEnd: ({ totalUsage }) => usage.done(totalUsage),
    onAbort: () => usage.failed('Stopped before the answer finished'),
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      sendSources: true,
      // Lets the UI say which AI answered.
      messageMetadata: ({ part }) => (part.type === 'finish' && usedBackup ? { backup: usedBackup } : undefined),
      onError: (error) => {
        console.error('[chat]', error);
        const message = friendlyError(error);
        usage.failed(message);
        return message;
      },
    }),
  });
}
