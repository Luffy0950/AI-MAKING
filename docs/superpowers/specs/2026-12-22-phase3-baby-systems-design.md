# B-AI Phase 3: Baby Systems — Design

Date: 2026-12-22
Status: draft, waiting for approval

## Why

B-AI already answers questions, teaches programming and writes reports. Phase 3 lets anyone using B-AI ask it to **build a small working app** (a "baby system"), such as a calculator, a to-do list, a grade computer or a unit converter, and **see it working right away** without installing anything.

The people asking are B-AI's users (co-workers and others who sign in), not only the owner. They may ask in **Tagalog, Cebuano, English or any other human language**, and they may want the app written in **different programming languages** (JavaScript, Python, Java, C++ and so on), often to learn how the same app looks in each.

## Goals

- From a plain request in any human language ("gawan mo ako ng calculator", "make a BMI calculator in Python"), B-AI builds one small app and shows it as an **app card** in the chat.
- The app card has the app's name, its programming language, a **Preview** tab, a **Code** tab (with copy) and a **Download** button.
- **Live preview for HTML/JavaScript and Python.** HTML apps run as a real page with clickable buttons. JavaScript and Python programs run as a text console: printed output appears, and `input()` / `prompt()` ask the user for a value.
- **Every other language** (Java, C, C++, C#, PHP, …) gets the code, a short explanation and step-by-step "how to run it on your PC" in the chat, plus Download. The card says plainly that live preview is only for HTML, JavaScript and Python.
- **Changes make a new version.** "Make the buttons bigger" produces a new card labelled version 2, 3, …, like reports.
- **The app's words follow the user's language.** If the request is in Tagalog, the app's buttons, labels and messages are in Tagalog, unless the user asks otherwise. Code (variable names, keywords) stays in the programming language's normal English.
- Apps are saved with the chat, so reopening a chat later shows the same cards and previews.

## Non-goals (for now)

- Running Java, C, C++, C#, PHP or any other language inside B-AI.
- Apps with more than one file, folders, or zip downloads.
- Editing the code inside the card and re-running it (users ask B-AI for changes instead).
- Apps that save their own data on a server or in B-AI's database.
- Publishing or sharing an app as its own web page.
- Windows/GUI programs for Python (tkinter, pygame) in the preview.

## Anti-goals (a failure even if it works)

- **An app touching B-AI.** A previewed app must never be able to read the user's sign-in cookie, their chats, or call B-AI's APIs as them. Generated code is untrusted.
- **A frozen or blank card.** If the preview fails (no internet for Python, an error in the app, an infinite loop), the user sees a plain message, not a blank box or a frozen B-AI.
- **Fake previews.** The card must never claim to run a language it doesn't run (no "preview" of Java that is really a mock-up).
- **Spending money.** Everything stays free: no paid code-running service, no credit card.

## Constraints

- Free only. Stack stays as is: Next.js 16.5.3 (App Router, Cache Components on), React 19, AI SDK 7, Gemini 3.5 Flash Lite with the free backup chain (GitHub Models, Groq, OpenRouter, Cloudflare). Read `node_modules/next/dist/docs/` before writing Next code.
- B-AI is opened over **plain http** (`http://b-ai.test`, `http://<office-pc>:3000`), so the browser is not a "secure context". Anything that needs https (for example `crypto.randomUUID`, some storage APIs) cannot be relied on. (A crash from exactly this was fixed in `lib/id.ts`.)
- Every API route requires sign-in (`requireUser`); chats are saved per user in SQLite with a 5 MB cap per chat save.
- All of B-AI's tools must also work through the backup AIs (they get only function tools; see `lib/models.ts`).

## Approaches considered

1. **App card from a `create_app` tool (chosen).** Same pattern as reports: the AI calls a tool with the app's details; the chat renders a card with Preview / Code / Download; changes make new versions. Works with the backup AIs, survives reloads because tool calls are saved in the chat. A bit more work than option 2.
2. **Preview button on code blocks in normal answers.** Least work, but it has to guess which code block is "the app", cannot reliably name the download, and has no versions.
3. **A separate Playground page with an editor and Run button.** Much bigger, and it moves away from "just ask B-AI".

The owner picked approach 1.

## Decided by the owner

- Users are anyone using B-AI, asking in any human language.
- Live preview for HTML/JavaScript and Python only; other languages get code, explanation, how-to-run steps and download.
- The app card approach.

## The design

### The `create_app` tool

Added to `buildTools` in `lib/tools.ts`. Input (validated with zod; the description tells the model exactly what to send):

| Field | Meaning |
|---|---|
| `title` | Short app name in the user's language, e.g. "Simpleng Calculator". |
| `language` | One of `html`, `javascript`, `python`, `java`, `c`, `cpp`, `csharp`, `php`, `other`. |
| `filename` | File name with the right extension, e.g. `calculator.html`, `Calculator.java`. |
| `code` | The complete file. HTML apps are one self-contained file (CSS in `<style>`, JS in `<script>`). |
| `summary` | One or two sentences on what the app does, in the user's language. |
| `howToRun` | Steps to run it on a PC, in the user's language (required for languages without preview; optional otherwise). |
| `revises` | Title of the earlier app this replaces, when it's a change. |

The tool's `execute` only checks and returns `{ ok: true }` or `{ ok: false, problems: [...] }`, like `create_report`. Problems it checks:
- `code` empty or larger than **60 KB** (my call: the free models can't write much more than this in one answer anyway, and it keeps chats small).
- `filename` extension not matching `language` (`.html`/`.htm`, `.js`, `.py`, `.java`, `.c`, `.cpp`, `.cs`, `.php`; `other` accepts any).
- HTML that is not a full page (no `<html` or `<body`) is accepted but wrapped when previewed (builder's call how).

`lib/report/repair.ts`'s generic repair (quoted JSON → arrays) already runs for every tool; nothing app-specific is needed there.

**When the AI's answer gets cut off** (it ran out of room mid-code, so the tool call doesn't parse): the AI SDK reports a failed tool call. The card shows "This app was too big to finish. Ask for a smaller or simpler version." No automatic retry. (My call.)

**Which AIs must handle it** (my call): it must work on Gemini, the main AI. On the backup AIs it's best effort. If a backup writes the code as plain chat text instead of calling the tool, the user still gets a normal code block with Copy. No extra fallback is built for that.

**Keeping the free quota** (my call): when the chat history is sent back to the AI, only the **latest version of each app** keeps its full code. Older versions are sent as their title, language and summary, with the code replaced by `[older version, code omitted]`. The saved chat and the cards still keep every version in full. This trimming happens where the chat route prepares messages for the model.

### System prompt additions (`lib/system-prompt.ts`)

- When the user asks to build, make or create an app, program, calculator, game, tool or "system", call `create_app`. Never put the whole app as chat text.
- Use the programming language the user asks for; if they don't say, use `html`.
- Write the app's visible words (buttons, labels, messages, printed text) in the user's language unless they ask otherwise.
- Keep apps small and beginner-friendly, with short comments explaining the main parts.
- For Python and JavaScript console apps, use `input()` / `prompt()` for input and `print()` / `console.log()` for output. No GUI libraries (tkinter, pygame) because they can't be previewed.
- For changes, call `create_app` again with the full updated file and `revises` set to the earlier title.
- After `ok`, reply with one short line plus, for languages without preview, the how-to-run steps are in the card (no need to repeat them), then the suggestions block.

### The app card (`components/AppCard.tsx`)

```
┌──────────────────────────────────────────────────────────┐
│ Simpleng Calculator            Python · v2   [Download]  │
│ Isang calculator na nagdadagdag at nagbabawas.           │
│ [ Preview ] [ Code ]                                     │
│ ┌──────────────────────────────────────────────────────┐ │
│ │ (preview frame / console, or the code with Copy)     │ │
│ └──────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────┘
```

- Shown in `components/Message.tsx` for each finished `tool-create_app` part, the same way `ReportCard` is.
- Version numbers per app chain, like `lib/report/versions.ts` (a part joins a chain when its `title` or `revises` matches a title already in it). The builder may generalize the report version function or add a sibling.
- **Preview tab** is the default for `html`, `javascript`, `python`. For other languages the card opens on **Code**, and the Preview tab is replaced by a "How to run" tab showing `howToRun`, with the note: "Live preview works for HTML, JavaScript and Python. Download this file and follow the steps to run it."
- **Code tab:** syntax-highlighted (highlight.js is already installed) with a Copy button.
- **Download:** saves `code` as `filename` (Blob + link; sanitize the name). No server call.
- While the tool call is still streaming, show a small "Building your app…" placeholder. The code does not fill in live (my call: less work, and half-written code isn't useful to look at).

### The preview sandbox (the security core)

- Every preview runs in an `<iframe sandbox="allow-scripts allow-modals allow-forms">` with `srcdoc`. **Never `allow-same-origin`**: the frame gets an opaque origin, so it cannot read B-AI's cookies or storage or call `/api/*` as the user. It also gets no `allow-top-navigation` or `allow-popups`.
- `allow-modals` is there so `prompt()`, `alert()` and Python's `input()` (implemented with `prompt()`) work.
- **HTML:** the app's own file is the `srcdoc`.
- **JavaScript:** a small console page: runs the code, shows `console.log` output and errors as text lines.
- **Python:** a console page that loads **Pyodide** (free, runs Python in the browser) from the jsDelivr CDN, pinned to one version (latest stable at writing: 314.0.8; the builder confirms and pins it), connects `print` to the console and `input()` to `prompt()`, then runs the code. Shows "Loading Python… (first time takes a moment)" while it downloads (about 10 MB, cached by the browser after).
- **Errors show in the console area** (Python tracebacks, JS errors), never as a blank frame. If Pyodide can't load (no internet), show: "Python preview needs internet the first time. Check your connection and press Run again."
- A **Run again** button and a **Stop** button sit in the card, outside the frame. Run again rebuilds the frame; Stop removes it. Both are B-AI buttons, so they still work when the app inside is stuck.
- **Infinite loops** (my call): code runs on the frame's own page, because `prompt()` / `input()` only work there. Chrome and Edge, the browsers used at the office, run a sandboxed frame like this in its own process, so a stuck app freezes only the frame and Stop clears it. In a browser that doesn't do that, a stuck app can freeze the whole B-AI tab until it is reloaded. That's accepted. Building a separate background runner would need https for typed input, and B-AI runs on plain http.
- **Internet from inside an app** (my call): allowed. HTML apps may load free libraries and fonts from CDNs (for example a chart library), and Python needs the Pyodide CDN. The sandbox still blocks B-AI's cookies, storage and APIs. No content-security rules are added to the frame.
- The frame has a fixed height (builder's call, e.g. 360px) and its own scroll.

### Saving

The tool call (with the full code) is saved in the chat like every other message part, under the existing per-user chat store and 5 MB cap. No new tables. The 60 KB code cap keeps a chat with many app versions under 5 MB.

### Tests

- `create_app` input validation: each language/extension pair; empty and over-60 KB code; `other` accepting any extension.
- History trimming: with v1 and v2 of the same app in the history, the message sent to the model has v2's full code and v1's code replaced; two different apps both keep their code.
- A failed (cut-off) `create_app` call shows the "too big to finish" message, not a blank card.
- App version chains: new title starts v1; `revises` and repeated title continue the chain; a failed tool call doesn't count.
- The preview document builders (pure functions that return the `srcdoc` string for html / javascript / python): they embed the code safely (a `</script>` inside user code must not break out), Python's builder pins one Pyodide version.
- The sandbox attribute: a test fails if `allow-same-origin` ever appears.
- Download filename sanitizing.
- Browser check (end to end): ask in Tagalog for a calculator → HTML card with Tagalog buttons that work in Preview; "same calculator in Python" → Python card, console asks for numbers with `prompt()` and prints the result; "in Java" → card opens on Code with How to run, Download gives `Calculator.java`; "make the buttons blue" → v2 card; reload → cards still there; in the preview frame, `document.cookie` and `fetch('/api/chats')` do not reach B-AI.

## Risks and known limits

- **Python preview needs internet** the first time each browser uses it (Pyodide from the CDN). Office PCs without internet access to jsDelivr can't preview Python.
- **Free AI limits:** apps are longer answers than chat replies, so they use more of the daily free limit. The backup AIs help.
- **Backup AIs write weaker code** than Gemini; an app made by a backup may have more bugs. The card can't fix that; "fix it" asks again.
- **Generated code can be wrong or misbehave** (infinite loops, endless alerts). The sandbox keeps it away from B-AI, and Stop / Run again reset it, but a page that spams `alert()` is annoying until closed.
- **Outside Chrome/Edge, an infinite loop may freeze the B-AI tab** until it's reloaded (see the sandbox section).
- **Apps can reach the internet.** An app could send what the user types into it to another website. Apps are written by B-AI, not uploaded by strangers, so this is accepted for now.

## Left to the builder

- Exact component split inside the card, styling (match ReportCard), frame height.
- Whether to generalize `reportVersions` or add `appVersions`.
- How to wrap partial HTML for preview.
- Exact console look for JavaScript and Python previews.
