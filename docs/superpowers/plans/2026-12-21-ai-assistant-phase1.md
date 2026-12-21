# AI Assistant Phase 1 (Chat with Sources) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a localhost chat assistant that answers questions, searches Google and shows real clickable sources, ends answers with clickable follow-up suggestions, teaches with highlighted code blocks, and saves chats in the browser.

**Architecture:** A Next.js App Router app. One API route (`/api/chat`) streams Gemini answers through the Vercel AI SDK, with Gemini's Google Search grounding tool turned on and sources forwarded to the client. The client uses the SDK's `useChat` hook. Pure logic (parsing suggestions, extracting sources, storing chats, wording errors) lives in small `lib/` modules with unit tests. UI components stay thin.

**Tech Stack:** Next.js (App Router, TypeScript), Tailwind CSS, `ai` v7, `@ai-sdk/react`, `@ai-sdk/google`, `react-markdown` + `remark-gfm` + `rehype-highlight`, Vitest + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-21-ai-assistant-design.md`

## Global Constraints

- Free only: Gemini via a Google AI Studio key. No paid services and no credit card.
- The model is named in one constant, `MODEL_ID` in `lib/config.ts`, so a future switch is a one-line change.
- The API key lives in `.env.local` as `GOOGLE_GENERATIVE_AI_API_KEY` and is never committed.
- Suggestions come in the same model response as the answer. No second model call.
- Sources come only from the response's source parts, never from URLs the model writes in its text.
- Rate-limit copy is exactly: `Free limit reached, try again in a minute.`
- Privacy note copy is exactly: `Free tier: don't paste confidential or sensitive data.`
- Node v26.14.0 is installed. AI SDK 7 needs Node 22+ and ESM.
- **AI SDK 7 APIs:** before writing SDK code, read the installed docs in `node_modules/ai/docs/` and `node_modules/@ai-sdk/google`. Verify `streamText`, `convertToModelMessages`, `toUIMessageStreamResponse({ sendSources })`, the `source-url` message part, and `google.tools.googleSearch`. Where the installed API differs from the names in this plan, follow the installed API and keep this plan's `lib/` interfaces.
- For Next.js, read `node_modules/next/dist/docs/` for route handlers before writing them.

## Review Focus

1. **Suggestion block streamed half-way:** while the answer streams, an unclosed ```` ```suggestions ```` fence must never show as raw text. The block is hidden until it closes and appears as chips once it does. *(Task 2 test)*
2. **Answer with no search:** no "Sources" heading and no empty list. *(Task 3 test)*
3. **Corrupt or missing localStorage data:** the app starts with an empty chat list and doesn't crash. *(Task 4 test)*
4. **Missing API key or a 429 / RESOURCE_EXHAUSTED error:** a friendly message appears instead of a blank screen. *(Task 5 test)*
5. **The same URL returned twice by search:** it's listed once, and the numbering stays continuous. *(Task 3 test)*

---

### Task 1: Scaffold project, config, and test runner

**Files:**
- Create: the Next.js app in the repo root (`app/`, `package.json`, …)
- Create: `lib/config.ts`, `lib/system-prompt.ts`, `vitest.config.ts`, `.env.local.example`
- Test: `lib/config.test.ts`

**Interfaces:**
- Produces: `MODEL_ID: string` (current Gemini Flash id from `@ai-sdk/google` docs); `SYSTEM_PROMPT: string`.

- [ ] **Step 1:** Run `git init` in `c:\Users\rhand\AI MAKING`. Scaffold non-interactively in the existing folder: `npx create-next-app@latest . --ts --tailwind --app --eslint --no-src-dir --import-alias "@/*" --use-npm --yes`. The existing `docs/` folder must survive.
- [ ] **Step 2:** Install the app packages: `npm i ai @ai-sdk/react @ai-sdk/google react-markdown remark-gfm rehype-highlight highlight.js`. Install the test packages: `npm i -D vitest jsdom @vitejs/plugin-react`. Add the script `"test": "vitest run"`. Configure `vitest.config.ts` with `environment: 'jsdom'` and the `@` alias.
- [ ] **Step 3:** Write the failing test `lib/config.test.ts`:

```ts
import { MODEL_ID } from './config';
import { SYSTEM_PROMPT } from './system-prompt';
it('names a gemini model', () => expect(MODEL_ID).toMatch(/^gemini-/));
it('system prompt asks for a suggestions block', () => {
  expect(SYSTEM_PROMPT).toContain('```suggestions');
});
```

- [ ] **Step 4:** Run `npm test`. Expected: FAIL (modules missing).
- [ ] **Step 5:** Create `lib/config.ts` and `lib/system-prompt.ts`. The prompt tells the assistant to be clear and friendly, to teach step by step with numbered steps and fenced code blocks that carry a language tag, to say "I'm not sure" rather than guess, to search the web when facts may be recent or need checking, not to write source URLs itself, and to end every answer with:

````
```suggestions
<follow-up 1>
<follow-up 2>
<follow-up 3>
```
````

  The prompt asks for 2–3 short follow-ups, written as things the user would type.
- [ ] **Step 6:** Run `npm test`. Expected: PASS. Create `.env.local.example` with `GOOGLE_GENERATIVE_AI_API_KEY=`. Confirm `.gitignore` covers `.env*.local`.
- [ ] **Step 7:** Commit: `chore: scaffold Next.js app with config and vitest`.

### Task 2: Suggestions parser

**Files:** Create `lib/suggestions.ts`. Test: `lib/suggestions.test.ts`.

**Interfaces:**
- Produces: `parseSuggestions(text: string): { body: string; suggestions: string[] }`

- [ ] **Step 1:** Write the failing tests:

```ts
const full = 'Answer here.\n\n```suggestions\nShow me in Laravel\nAdd error handling\n```';
it('splits body and suggestions', () => {
  expect(parseSuggestions(full)).toEqual({
    body: 'Answer here.', suggestions: ['Show me in Laravel', 'Add error handling'] });
});
it('hides an unclosed block while streaming', () => {
  expect(parseSuggestions('Answer.\n```suggestions\nShow me')).toEqual({ body: 'Answer.', suggestions: [] });
});
it('returns text unchanged when no block', () => {
  expect(parseSuggestions('Just text')).toEqual({ body: 'Just text', suggestions: [] });
});
it('keeps at most 3, drops blank lines and leading "- " or "1. "', () => {
  const t = '```suggestions\n- a\n\n2. b\nc\nd\n```';
  expect(parseSuggestions(t).suggestions).toEqual(['a', 'b', 'c']);
});
it('leaves other code blocks alone', () => {
  expect(parseSuggestions('```php\necho 1;\n```').body).toBe('```php\necho 1;\n```');
});
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement it. Match the last ```` ```suggestions ```` fence. If it's closed, extract the lines. If it's unclosed, cut from the fence to the end. Trim the body.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: parse suggestion blocks from answers`.

### Task 3: Source extraction

**Files:** Create `lib/sources.ts`. Test: `lib/sources.test.ts`.

**Interfaces:**
- Consumes: the `UIMessage` type from `ai`
- Produces: `type Source = { n: number; url: string; title: string }`; `getSources(message: UIMessage): Source[]`

- [ ] **Step 1:** Write the failing tests, building messages with `parts` of type `source-url` (`{ type: 'source-url', sourceId, url, title }`) mixed with `text` parts:
  - it returns numbered sources in order: `[{ n: 1, url: 'https://a.com', title: 'A' }, { n: 2, … }]`
  - a duplicate URL is listed once and the numbering stays 1, 2 (Review Focus 5)
  - a message with only text parts returns `[]` (Review Focus 2)
  - a missing title falls back to the URL's hostname (`a.com`)
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement it, filtering on `part.type === 'source-url'`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: extract deduplicated sources from messages`.

### Task 4: Chat storage (localStorage)

**Files:** Create `lib/chat-store.ts`. Test: `lib/chat-store.test.ts`.

**Interfaces:**
- Produces:
  - `type StoredChat = { id: string; title: string; updatedAt: number; messages: UIMessage[] }`
  - `listChats(): StoredChat[]` (newest `updatedAt` first)
  - `loadChat(id: string): StoredChat | undefined`
  - `saveChat(chat: StoredChat): void`
  - `deleteChat(id: string): void`
  - `titleFrom(messages: UIMessage[]): string` (the first user text, trimmed to 40 chars with `…`, or `New chat`)
  - Storage key: `ai-assistant:chats`

- [ ] **Step 1:** Write the failing tests (jsdom localStorage, cleared in `beforeEach`):
  - save, then load, round-trips a chat
  - `listChats` orders newest first
  - saving the same id twice replaces it and doesn't duplicate it
  - `deleteChat` removes it
  - `localStorage.setItem('ai-assistant:chats', '{not json')` makes `listChats()` return `[]` without throwing (Review Focus 3)
  - `titleFrom` truncates a 60-char message to 40 chars + `…` and returns `New chat` for `[]`
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement it. Parse inside `try/catch`, and if the parsed value isn't an array, treat it as `[]`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: save chats in localStorage`.

### Task 5: Chat API route with Google Search and friendly errors

**Files:** Create `lib/errors.ts`, `app/api/chat/route.ts`. Test: `lib/errors.test.ts`.

**Interfaces:**
- Consumes: `MODEL_ID`, `SYSTEM_PROMPT`
- Produces:
  - `RATE_LIMIT_MESSAGE = 'Free limit reached, try again in a minute.'`
  - `friendlyError(err: unknown): string`
  - `POST /api/chat` with body `{ messages: UIMessage[] }`, returning a UI message stream with sources

- [ ] **Step 1:** Write the failing tests for `friendlyError`:
  - an error with `statusCode: 429` returns `RATE_LIMIT_MESSAGE`
  - an error whose message contains `RESOURCE_EXHAUSTED` returns `RATE_LIMIT_MESSAGE`
  - an error mentioning the API key (`/api key/i`, or `LoadAPIKeyError` by name) returns `Missing Gemini API key. Add GOOGLE_GENERATIVE_AI_API_KEY to .env.local and restart.`
  - anything else returns `Something went wrong. Please try again.`
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement `lib/errors.ts`. Check `statusCode` on the error and on its `cause` or `lastError` (the SDK wraps retries).
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Implement the route. `streamText` with `model: google(MODEL_ID)`, `system: SYSTEM_PROMPT`, `messages: await convertToModelMessages(messages)`, and `tools: { google_search: google.tools.googleSearch({}) }`. Return `result.toUIMessageStreamResponse({ sendSources: true, onError: friendlyError })`. Use the default Node runtime, not `edge`. Confirm the names in the installed docs first (see Global Constraints).
- [ ] **Step 6:** Manual check. Put the real key in `.env.local`, run `npm run dev`, then run `curl -N -X POST localhost:3000/api/chat -H "content-type: application/json" -d "{\"messages\":[{\"id\":\"1\",\"role\":\"user\",\"parts\":[{\"type\":\"text\",\"text\":\"What is the latest Next.js version?\"}]}]}"`. Expected: streamed text chunks plus at least one `source-url` chunk.
- [ ] **Step 7:** Commit: `feat: chat API route with Google Search grounding`.

### Task 6: Chat UI

**Files:** Create `components/Chat.tsx`, `components/Message.tsx`, `components/CodeBlock.tsx`, `components/Sources.tsx`, `components/SuggestionChips.tsx`, `components/Sidebar.tsx`. Modify `app/page.tsx`, `app/layout.tsx`, `app/globals.css`.

**Interfaces:**
- Consumes: `useChat` from `@ai-sdk/react`, `parseSuggestions`, `getSources`, the `chat-store` functions, `titleFrom`
- Produces:
  - `<Sidebar chats activeId onSelect(id) onNew() onDelete(id) />`
  - `<Message message onSuggestion(text) isLast />`
  - `<Sources sources />` renders nothing when it's given an empty array
  - `<SuggestionChips items onPick(text) />` is shown only on the last assistant message and only when it isn't streaming

- [ ] **Step 1:** Build the layout from the spec's rough screen. The sidebar has `+ New chat` and a list of chats. The message area scrolls. The input sits at the bottom, with the privacy note under it using the exact copy. Enter sends and Shift+Enter adds a newline. While an answer streams, Send becomes Stop.
- [ ] **Step 2:** `Message` renders the `body` from `parseSuggestions` of the joined text parts through `react-markdown` with `remark-gfm` and `rehype-highlight`, plus a highlight.js theme CSS. Fenced code renders in `CodeBlock` with a language label and a Copy button (`navigator.clipboard.writeText`, then the label shows "Copied" for 2s). `Sources` shows `[n] title` links with `target="_blank" rel="noopener noreferrer"`.
- [ ] **Step 3:** Persistence. Load `listChats()` on mount, inside `useEffect` so server rendering is safe. Once a response finishes (`status` returns to `ready`), `saveChat({ id, title: titleFrom(messages), updatedAt: Date.now(), messages })`. Selecting a chat loads its messages into `useChat` through `setMessages`.
- [ ] **Step 4:** Errors. When `useChat` reports `error`, show `error.message` in a red banner above the input with a Retry button that calls `regenerate()`.
- [ ] **Step 5:** Run `npm test`, `npm run lint` and `npm run build`. Expected: all pass.
- [ ] **Step 6:** Commit: `feat: chat UI with sources, suggestions, code copy, history`.

### Task 7: End-to-end verification against the spec's "Done when"

**Files:** Create `README.md` with setup: get a free key at Google AI Studio, copy `.env.local.example` to `.env.local`, then run `npm i` and `npm run dev`.

- [ ] **Step 1:** Run `npm run dev` and open `http://localhost:3000`. Then check each item and record the result:
  - Ask "What is the latest Next.js version?" The answer has at least one clickable source that opens a real page.
  - Ask "How do I connect PHP to MySQL?" The answer has numbered steps and a highlighted `php` block, and Copy works.
  - Click a suggestion chip. It's sent as the next message.
  - Reload the page. The chat is still in the sidebar and reopens with its messages.
  - Temporarily set a wrong key in `.env.local` and restart. The red banner shows the API-key message, not a blank screen. Restore the key.
- [ ] **Step 2:** Commit: `docs: add README setup`.
