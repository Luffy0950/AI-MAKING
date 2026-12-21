# AI Assistant: Design (Phase 1: Chat with Sources)

Date: 2026-12-21
Status: Approved 2026-12-21

## Intent and why

Build a personal, general-purpose AI assistant, a smaller version of the big chat assistants, that can be improved step by step. It's for the owner to test and grow over time, and it must cost nothing while it's being tested.

The whole vision is three projects, built in this order. Each one has to work before the next starts:

1. **Chat with sources** (this document). Answers any question, searches the web when facts matter and shows clickable sources, suggests follow-ups, and teaches: it explains programming languages, gives ideas, and writes step-by-step guides.
2. **Documents** (designed later). Reads uploaded Excel, CSV, PDF and DOCX files, writes reports of any type, and exports DOCX, XLSX and PDF. Rule carried over: code does the math and the AI does the writing.
3. **Baby systems** (designed later). Builds small working apps from a description, shows a live preview of one-page HTML/JS apps inside the chat, and has a "download code" button.

Phase 1 is the foundation the other two are added onto, as new tools.

## Goals (Phase 1)

- A chat screen on localhost: type a question, and the answer streams in.
- When an answer depends on facts, the assistant searches the web and shows numbered sources [1], [2] that link to the real pages.
- Each answer ends with 2–3 suggested follow-ups. Clicking one sends it as the next message.
- Good at teaching: Markdown answers, code blocks with syntax highlighting and a copy button, numbered step-by-step guides.
- Conversations are saved, so past chats can be reopened from a sidebar.
- The model can be switched later (Claude, GPT) by changing one config line.

## Non-goals (Phase 1)

- Login and multiple users.
- Hosting online.
- File uploads and document export (Phase 2).
- Building apps and live previews (Phase 3).
- Paid models or paid services of any kind.

## Anti-goals (a failure even if it "works")

- **Made-up sources.** Only links that the search actually returned may be shown as sources. The model must never write its own URLs as citations.
- **Silent failure on free-tier limits.** When the daily or per-minute limit is hit, the user sees a plain message ("Free limit reached, try again in a minute") and not a blank or frozen screen.
- **Spending money.** Nothing in Phase 1 needs a credit card.

## Constraints

- **Free only.** The model is Gemini through a free API key from Google AI Studio.
- **Free-tier limits.** Gemini's free tier caps requests per minute and per day. The design must not spend extra requests: suggestions come in the same response as the answer, not from a second call.
- **Privacy.** On the free tier, Google may use what's sent to improve its products. The UI shows a one-line note under the input box: don't paste sensitive or work-confidential data.
- **Runs locally.** It runs on the owner's Windows laptop with Node v26.14.0, which meets AI SDK 7's requirement of Node 22+.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **Chosen** | **Next.js (App Router) + Vercel AI SDK + Gemini** | Owner already knows Next.js (lyrics2ppt). The AI SDK has the tool-calling loop, streaming and a chat UI hook built in, and Gemini's Google Search grounding returns sources through it. Future abilities are just new tool functions. |
| Considered | Laravel/PHP calling Gemini over HTTP | Strong DOCX/XLSX libraries, but the tool loop, streaming and source handling all have to be written by hand. Slower to reach a working assistant. |
| Dropped | Python + Streamlit | New language for the owner, and harder to grow into a real app. |

The owner wanted answers with sources, and that tipped the choice toward the AI SDK. The owner didn't object to it; it was proposed as the assistant's call.

## Decided

- **Stack:** Next.js App Router, TypeScript, Vercel AI SDK 7, `@ai-sdk/google`.
- **Model:** the current Gemini Flash model, named in one config constant.
- **Web search and sources:** Gemini's built-in Google Search grounding tool, with sources rendered from the response's source data, never from model text.
- **Suggestions:** 2–3 follow-ups at the end of each answer, shown as clickable chips.
- **Search backup:** if the grounding quota runs out, Tavily's free tier is the planned fallback. It's not built in Phase 1, only noted.

## Assistant's calls (owner can override)

- **Chat history storage:** the browser's localStorage. It's free, needs no database, and is enough for one tester. It moves to a database when login arrives.
- **Suggestions format:** the system prompt asks the model to end every answer with a fenced block of follow-ups, which the UI strips out and renders as chips. It costs zero extra requests.
- **Styling:** Tailwind CSS. A clean, plain chat layout with a sidebar of chats, the message area, and the input at the bottom.
- **API key:** stored in `.env.local` as `GOOGLE_GENERATIVE_AI_API_KEY` and never committed.
- **System prompt:** sets the assistant's personality: clear, friendly, teaches step by step, and says "I'm not sure" instead of guessing.

## Rough screen

```
┌──────────────┬──────────────────────────────────────────┐
│ + New chat   │  You: How do I connect PHP to MySQL?      │
│              │                                          │
│ Today        │  AI: Use PDO. Here are the steps:         │
│ · PHP MySQL  │   1. ...                                  │
│ · Water psi  │   ```php  (copy)                          │
│              │   $pdo = new PDO(...);                    │
│              │   ```                                     │
│              │  Sources: [1] php.net/...                 │
│              │  → Show me with Laravel instead           │
│              │  → Add error handling                     │
│              ├──────────────────────────────────────────┤
│              │ [ Ask anything...                  ] ➤    │
│              │ Free tier: don't paste confidential data  │
└──────────────┴──────────────────────────────────────────┘
```

## Left to the builder

- Folder layout, component split, and the Markdown/highlighting libraries.
- How to detect and word the rate-limit message.
- Whether grounding is always on or the model decides when to search. Prefer letting the model decide, if the SDK supports it cleanly.

## Done when

- `npm run dev` opens the chat on localhost.
- A factual question ("latest Next.js version") returns an answer with at least one real, clickable source.
- A how-to question returns a numbered guide with a highlighted code block that can be copied.
- Clicking a suggestion sends it as the next message.
- Reloading the page keeps past chats in the sidebar.
- Hitting the rate limit shows the friendly message.
