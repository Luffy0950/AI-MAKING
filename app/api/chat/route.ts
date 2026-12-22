import { google } from '@ai-sdk/google';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from 'ai';
import { BACKUP_LABEL, BACKUP_MODEL_ID, MODEL_ID, WEB_SEARCH } from '@/lib/config';
import { SYSTEM_PROMPT } from '@/lib/system-prompt';
import { friendlyError } from '@/lib/errors';
import { prepareMessages } from '@/lib/files/prepare';
import { buildTools } from '@/lib/tools';
import { repairReportInput } from '@/lib/report/repair';
import { withFallback } from '@/lib/models';
import { toBackupPrompt } from '@/lib/files/backup-prompt';

export const maxDuration = 60;

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();
  // Turn attached Excel/CSV/Word/text files into text the model can read; PDFs pass through.
  const { messages: prepared, files } = await prepareMessages(messages);

  // Gemini first; when its free quota runs out, the same step runs on OpenRouter (if OPENROUTER_API_KEY is set).
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  const backup = openRouterKey
    ? createOpenAICompatible({ name: 'openrouter', baseURL: 'https://openrouter.ai/api/v1', apiKey: openRouterKey })(BACKUP_MODEL_ID)
    : undefined;
  let usedBackup = false;
  const model = withFallback(google(MODEL_ID), backup, {
    onSwitch: () => {
      usedBackup = true;
    },
    toBackupPrompt,
  });

  const result = streamText({
    model,
    instructions: SYSTEM_PROMPT,
    messages: await convertToModelMessages(prepared),
    tools: buildTools({ files, tavilyKey: process.env.TAVILY_API_KEY, googleSearch: WEB_SEARCH }),
    // Room to search, analyze tables, calculate, build the report, then answer.
    stopWhen: isStepCount(8),
    // Fix small slips in create_report calls (e.g. block type "p") instead of spending a retry.
    repairToolCall: async ({ toolCall }) => {
      if (toolCall.toolName !== 'create_report') return null;
      try {
        const before = JSON.parse(toolCall.input);
        const after = JSON.stringify(repairReportInput(before));
        return after === JSON.stringify(before) ? null : { ...toolCall, input: after };
      } catch {
        return null;
      }
    },
    abortSignal: req.signal,
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      sendSources: true,
      // Lets the UI say which AI answered.
      messageMetadata: ({ part }) => (part.type === 'finish' && usedBackup ? { backup: BACKUP_LABEL } : undefined),
      onError: (error) => {
        console.error('[chat]', error);
        return friendlyError(error);
      },
    }),
  });
}
