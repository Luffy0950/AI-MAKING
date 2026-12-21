import { google } from '@ai-sdk/google';
import { convertToModelMessages, createUIMessageStreamResponse, streamText, toUIMessageStream, type UIMessage } from 'ai';
import { MODEL_ID, WEB_SEARCH } from '@/lib/config';
import { SYSTEM_PROMPT } from '@/lib/system-prompt';
import { friendlyError } from '@/lib/errors';

export const maxDuration = 60;

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  const result = streamText({
    model: google(MODEL_ID),
    instructions: SYSTEM_PROMPT,
    messages: await convertToModelMessages(messages),
    tools: WEB_SEARCH ? { google_search: google.tools.googleSearch({}) } : undefined,
    abortSignal: req.signal,
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      sendSources: true,
      onError: (error) => {
        console.error('[chat]', error);
        return friendlyError(error);
      },
    }),
  });
}
