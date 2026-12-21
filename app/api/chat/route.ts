import { google } from '@ai-sdk/google';
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type ToolSet,
  type UIMessage,
} from 'ai';
import { z } from 'zod';
import { MODEL_ID, WEB_SEARCH } from '@/lib/config';
import { SYSTEM_PROMPT } from '@/lib/system-prompt';
import { friendlyError } from '@/lib/errors';
import { tavilySearch } from '@/lib/tavily';

export const maxDuration = 60;

/** Web search: Tavily when TAVILY_API_KEY is set, otherwise Gemini's Google Search if enabled. */
function searchTools(): ToolSet | undefined {
  const tavilyKey = process.env.TAVILY_API_KEY;
  if (tavilyKey) {
    return {
      web_search: {
        description:
          'Search the web for current or checkable facts. Use it for recent events, versions, prices, statistics, or anything you are not sure about.',
        inputSchema: z.object({ query: z.string().describe('A short, specific web search query.') }),
        execute: async ({ query }: { query: string }) => tavilySearch(query, tavilyKey),
      },
    };
  }
  if (WEB_SEARCH) return { google_search: google.tools.googleSearch({}) };
  return undefined;
}

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  const result = streamText({
    model: google(MODEL_ID),
    instructions: SYSTEM_PROMPT,
    messages: await convertToModelMessages(messages),
    tools: searchTools(),
    // Let the model search, read the results, then answer (up to 5 steps).
    stopWhen: isStepCount(5),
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
