# Phase 3 Baby Systems Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** B-AI builds small one-file apps through a `create_app` tool and shows each as an app card with a sandboxed live preview (HTML/JS/Python), code, copy, download and versions.

**Architecture:** Pure helpers under `lib/app/` (schema and validation, preview documents, history trimming, card status) are unit-tested; the tool joins `buildTools`; the chat route trims old app code before sending history to the model; `AppCard` + `AppPreview` render finished `tool-create_app` parts in `Message.tsx`, with version numbers from a generalized `lib/report/versions.ts`.

**Tech Stack:** Next.js 16.5.3 (App Router), React 19, TypeScript, AI SDK 7 (`ai` 7.1.16), zod 4, highlight.js 11, Vitest 5 (jsdom default), Pyodide from jsDelivr.

**Spec:** `docs/superpowers/specs/2026-12-22-phase3-baby-systems-design.md`

Work on branch `feat/baby-systems` (from `main`). Run tests with `npx vitest run <file>`; whole suite `npm test`; also `npx tsc --noEmit` and `npm run lint` before each commit. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Read `node_modules/next/dist/docs/` before writing Next-specific code.

## Global Constraints

- Free only: no paid service, no new paid API. No new npm dependencies (highlight.js is already installed; Pyodide loads from the CDN inside the preview frame).
- Languages: `html`, `javascript`, `python`, `java`, `c`, `cpp`, `csharp`, `php`, `other`. Live preview only for `html`, `javascript`, `python`.
- Code cap: **60 KB** (61,440 UTF-8 bytes).
- Preview iframe: `sandbox="allow-scripts allow-modals allow-forms"` with `srcdoc`. **Never `allow-same-origin`**, never `allow-top-navigation` or `allow-popups`.
- Internet from inside apps is allowed; no CSP is added to the frame.
- Older app versions sent to the model have `code` replaced by exactly `[older version, code omitted]`; saved chats keep full code.
- Failure copy, exact: "This app was too big to finish. Ask for a smaller or simpler version."
- Non-preview note, exact: "Live preview works for HTML, JavaScript and Python. Download this file and follow the steps to run it."
- Python offline copy, exact: "Python preview needs internet the first time. Check your connection and press Run again."
- Python loading copy, exact: "Loading Python… (first time takes a moment)"
- Streaming placeholder, exact: "Building your app…"
- B-AI runs on plain http (`http://b-ai.test`): no API that needs a secure context (`navigator.clipboard`, `crypto.randomUUID`) may be relied on without a fallback.
- `.env.local.example` stays empty; never commit `data/`, `backups/`, `*.db`.

## Review Focus

1. **Plain http Copy.** On `http://b-ai.test`, `navigator.clipboard` is undefined; Copy must still copy (fallback). Test in Task 6 (`copyText`), and the existing `CodeBlock` switches to it.
2. **Code that contains `</script>` or `<!--`** must not break out of the preview document's script. Test in Task 2.
3. **Tagalog / non-ASCII text** must show correctly in previews (UTF-8 charset in every generated document) and the 60 KB cap counts bytes, not characters. Tests in Tasks 1 and 2.
4. **A reloaded chat whose app call was cut off** (part stuck at `input-streaming`) must show the "too big" message, not "Building your app…" forever. Test in Task 6 (`appPartStatus` with `live=false`).
5. **A filename from the AI like `../../x.py`, `con:.py` or with the wrong extension** downloads as a safe name with the right extension. Test in Task 1 (`downloadName`).

---

### Task 1: App schema, validation, download name, and the `create_app` tool

**Files:**
- Create: `lib/app/schema.ts`, `lib/app/schema.test.ts`
- Modify: `lib/tools.ts`, `lib/tools.test.ts`

**Interfaces:**
- Produces (in `lib/app/schema.ts`):
  - `APP_LANGUAGES` (readonly tuple of the 9 languages), `type AppLanguage`
  - `PREVIEW_LANGUAGES: readonly AppLanguage[]` = `['html','javascript','python']`; `type PreviewLanguage = 'html' | 'javascript' | 'python'`; `isPreviewLanguage(l: AppLanguage): l is PreviewLanguage`
  - `MAX_CODE_BYTES = 61440`
  - `AppSchema` (zod object: `title` string, `language` enum, `filename` string, `code` string, `summary` string, `howToRun` optional string, `revises` optional string — each with a `.describe()` telling the model what to send, per the spec's table); `type AppInput = z.infer<typeof AppSchema>`
  - `validateApp(app: AppInput): string[]` — problem sentences, empty when fine
  - `downloadName(filename: string, language: AppLanguage): string`
- Produces (in `lib/tools.ts`): tool `create_app` whose `execute` returns `{ ok: true }` or `{ ok: false, problems }`, like `create_report`.

Extensions accepted per language (case-insensitive): html `.html` `.htm`; javascript `.js`; python `.py`; java `.java`; c `.c`; cpp `.cpp` `.cc` `.cxx`; csharp `.cs`; php `.php`; other: any. Default extension for `downloadName`: html `.html`, javascript `.js`, python `.py`, java `.java`, c `.c`, cpp `.cpp`, csharp `.cs`, php `.php`, other `.txt`.

- [ ] **Step 1: Write the failing tests** in `lib/app/schema.test.ts`:

```ts
const base = { title: 'Calc', language: 'python', filename: 'calc.py', code: 'print(1)', summary: 's' } as const;

it('accepts a matching language and extension', () => {
  expect(validateApp(base)).toEqual([]);
  expect(validateApp({ ...base, language: 'html', filename: 'a.HTM' })).toEqual([]);
  expect(validateApp({ ...base, language: 'cpp', filename: 'a.cc', howToRun: 'g++ a.cc' })).toEqual([]);
});
it('rejects an extension that does not match the language', () => {
  expect(validateApp({ ...base, filename: 'calc.js' }).join(' ')).toMatch(/\.py/);
});
it('lets "other" use any extension', () => {
  expect(validateApp({ ...base, language: 'other', filename: 'x.rb', howToRun: 'ruby x.rb' })).toEqual([]);
});
it('rejects empty code and code over 60 KB counted in UTF-8 bytes', () => {
  expect(validateApp({ ...base, code: '  ' })).not.toEqual([]);
  expect(validateApp({ ...base, code: 'a'.repeat(61440) })).toEqual([]);
  expect(validateApp({ ...base, code: 'ñ'.repeat(30721) })).not.toEqual([]); // 61,442 bytes, 30,721 chars
});
it('requires howToRun for languages without preview', () => {
  expect(validateApp({ ...base, language: 'java', filename: 'Calc.java' })).not.toEqual([]);
  expect(validateApp({ ...base, language: 'java', filename: 'Calc.java', howToRun: 'javac Calc.java' })).toEqual([]);
});
it('makes a safe download name with the right extension', () => {
  expect(downloadName('calc.py', 'python')).toBe('calc.py');
  expect(downloadName('../../x.py', 'python')).toBe('x.py');
  expect(downloadName('con:.py', 'python')).toBe('con.py');
  expect(downloadName('calc.js', 'python')).toBe('calc.js.py');
  expect(downloadName('', 'java')).toBe('app.java');
  expect(downloadName('...', 'other')).toBe('app.txt');
});
```

In `lib/tools.test.ts`, update the key-list test so the base tools are `['analyze_table','calculate','create_app','create_report']`, and add: `create_app` returns `{ ok: true }` for `base` and `{ ok: false, problems: [...] }` (non-empty) for code `''`.

- [ ] **Step 2: Run** `npx vitest run lib/app/schema.test.ts lib/tools.test.ts` — Expected: FAIL (module/tool missing).
- [ ] **Step 3: Implement** `lib/app/schema.ts` and add `create_app` to `buildTools` with description: "Build a small working app or program the user can preview, copy and download. Use it for ANY request to build, make or create an app, program, calculator, game, tool or system. Put the complete single file in code; do not repeat the code in chat." `downloadName`: keep only the last path segment (split on `/` and `\`), remove `<>:"|?*` and control characters, trim spaces and dots from both ends; empty → `app`; if the extension isn't accepted for the language, append the default extension.
- [ ] **Step 4: Run** the same tests — Expected: PASS. Then `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `feat: create_app tool with app validation and safe download names`

---

### Task 2: Preview documents

**Files:**
- Create: `lib/app/preview.ts`, `lib/app/preview.test.ts`

**Interfaces:**
- Consumes: `PreviewLanguage` from Task 1.
- Produces:
  - `PREVIEW_SANDBOX = 'allow-scripts allow-modals allow-forms'`
  - `PYODIDE_VERSION` (string; see Step 3)
  - `buildPreviewDoc(language: PreviewLanguage, code: string): string` — the full `srcdoc` string.

Behavior:
- **html:** if the code contains `<html` or `<body` (case-insensitive), return it unchanged. Otherwise wrap it in `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>…</body></html>`.
- **javascript:** a console page (`<meta charset="utf-8">`, monospace output area). It overrides `console.log/info/warn/error` to append lines, catches errors with `window.onerror` and `unhandledrejection` and prints them as red lines, then runs the user code by creating a `<script>` element whose `textContent` is the code decoded from a JSON string.
- **python:** a console page that shows "Loading Python… (first time takes a moment)", loads `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.js` (script `onerror` → print "Python preview needs internet the first time. Check your connection and press Run again."), then `loadPyodide()`, `setStdout`/`setStderr` batched to the console, `setStdin({ stdin: () => prompt('Input') ?? '' })` (prompt text may show the last printed line), and `runPython(code)`; a Python exception prints its message (the traceback) as red lines.
- **Embedding rule (both consoles):** the user code goes into the page only as `JSON.stringify(code)` with every `<` replaced by `\u003c`, so no `</script>` or `<!--` in user code can end the script.

- [ ] **Step 1: Write the failing tests:**

```ts
it('returns a full HTML page unchanged and wraps a fragment with UTF-8', () => {
  const page = '<!DOCTYPE html><html><body>Hi</body></html>';
  expect(buildPreviewDoc('html', page)).toBe(page);
  const doc = buildPreviewDoc('html', '<button>Kalkula</button>');
  expect(doc).toContain('<meta charset="utf-8">');
  expect(doc).toContain('<button>Kalkula</button>');
});
it('never lets user code close the script in the console pages', () => {
  for (const lang of ['javascript', 'python'] as const) {
    const doc = buildPreviewDoc(lang, 'x = "</script><script>alert(1)</script><!--"');
    expect(doc).not.toContain('</script><script>alert(1)');
    expect(doc).not.toContain('<!--"');
    expect(doc).toContain('<meta charset="utf-8">');
  }
});
it('pins one Pyodide version and has the offline and loading messages', () => {
  const doc = buildPreviewDoc('python', 'print(1)');
  expect(doc).toContain(`https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.js`);
  expect(doc).toContain('Python preview needs internet the first time. Check your connection and press Run again.');
  expect(doc).toContain('Loading Python… (first time takes a moment)');
});
it('sandbox never allows same-origin, top navigation or popups', () => {
  expect(PREVIEW_SANDBOX).toBe('allow-scripts allow-modals allow-forms');
  expect(PREVIEW_SANDBOX).not.toMatch(/same-origin|top-navigation|popups/);
});
```

Also add one behavioral jsdom test for the JavaScript page: render `buildPreviewDoc('javascript', 'console.log("kumusta")')` into a fresh jsdom `JSDOM(doc, { runScripts: 'dangerously' })` (import from `jsdom`, already a devDependency) and expect the document text to contain `kumusta`; and one where the code is `throw new Error("mali")` expecting `mali` in the output.

- [ ] **Step 2: Run** `npx vitest run lib/app/preview.test.ts` — Expected: FAIL.
- [ ] **Step 3: Pin the Pyodide version.** Run `curl -s -o /dev/null -w "%{http_code}" https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.js`. Expected `200` → `PYODIDE_VERSION = '314.0.8'`. If not 200, check `v0.29.5` the same way and use `'0.29.5'` (ledger the ruling).
- [ ] **Step 4: Implement** `lib/app/preview.ts`.
- [ ] **Step 5: Run** the tests — Expected: PASS.
- [ ] **Step 6: Commit** `feat: sandboxed preview documents for HTML, JavaScript and Python apps`

---

### Task 3: Versions for apps

**Files:**
- Modify: `lib/report/versions.ts`, `lib/report/versions.test.ts`, `components/Chat.tsx:72`

**Interfaces:**
- Produces (in `lib/report/versions.ts`):
  - `chainVersions(messages: UIMessage[], partType: 'tool-create_report' | 'tool-create_app'): Map<string, { chain: number; version: number }>` — keyed by toolCallId; `chain` is the chain's index in order of first appearance. Same joining rule as today (title or `revises` matches a title already in the chain; only `output-available` parts with `output.ok !== false` count).
  - `reportVersions(messages): Map<string, number>` (unchanged behavior, now built on `chainVersions`)
  - `appVersions(messages): Map<string, number>`
- `Chat.tsx` passes `versions = new Map([...reportVersions(messages), ...appVersions(messages)])` (toolCallIds are unique).

- [ ] **Step 1: Write the failing tests** (keep existing ones): an `app(id, title, revises?, state?)` helper like `report`; `appVersions` gives v1, v2 for `Calc` then `Calc (blue)` with `revises: 'Calc'`, and v1 for a separate `Todo`; reports and apps with the same title don't join each other's chains; `chainVersions(..., 'tool-create_app')` gives the same `chain` number to both Calc versions and a different one to Todo.
- [ ] **Step 2: Run** `npx vitest run lib/report/versions.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**, update `Chat.tsx`.
- [ ] **Step 4: Run** — Expected: PASS (old report tests too). `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `feat: version numbers for app cards`

---

### Task 4: Trim older app code from model history

**Files:**
- Create: `lib/app/trim-history.ts`, `lib/app/trim-history.test.ts`
- Modify: `app/api/chat/route.ts`

**Interfaces:**
- Consumes: `chainVersions` (Task 3).
- Produces: `OMITTED_CODE = '[older version, code omitted]'`; `trimOldAppCode(messages: UIMessage[]): UIMessage[]` — returns new messages (never mutates the input) where every counted `tool-create_app` part that is not the highest version of its chain has `input.code` set to `OMITTED_CODE`; all other fields stay.
- Route: `messages: await convertToModelMessages(trimOldAppCode(prepared))`.

- [ ] **Step 1: Write the failing tests:** v1 and v2 of `Calc` → v1 code is `OMITTED_CODE`, v2 keeps its code, v1's title/language/summary unchanged; two different apps both keep code; the input array's parts are unchanged afterward (deep-equal to a copy taken before); messages without app parts come back equal.
- [ ] **Step 2: Run** `npx vitest run lib/app/trim-history.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** and wire into the route.
- [ ] **Step 4: Run** — Expected: PASS. `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `feat: send only the latest version of each app's code to the AI`

---

### Task 5: System prompt rules for apps

**Files:**
- Modify: `lib/system-prompt.ts`
- Create: `lib/system-prompt.test.ts`

Add an "Apps and programs" section after "Reports and documents" carrying the spec's rules, in this order:
- For any request to build, make or create an app, program, calculator, game, tool or system, call create_app. Never write the whole app as chat text.
- Use the programming language the user asks for; if they don't say, use html.
- Write the app's visible words (buttons, labels, messages, printed text) in the user's language unless they ask otherwise. Code (names, keywords) stays in normal English.
- Keep apps small and beginner-friendly, under about 300 lines, with short comments explaining the main parts. HTML apps are one file with CSS in `<style>` and JavaScript in `<script>`.
- For Python and JavaScript console programs, read input with input() / prompt() and show output with print() / console.log(). Do not use GUI libraries such as tkinter or pygame.
- For languages other than html, javascript and python, fill howToRun with numbered steps to run it on a PC.
- When the user asks to change an app, call create_app again with the full updated file and set revises to the earlier app's title.
- If create_app returns problems, fix them and call it again.
- After create_app returns ok, reply with one short line plus the suggestions block. Do not repeat the code or the steps.

- [ ] **Step 1: Write the failing test:** `SYSTEM_PROMPT` contains `create_app`, `revises to the earlier app's title`, `in the user's language`, `tkinter`, and still contains `create_report`.
- [ ] **Step 2: Run** `npx vitest run lib/system-prompt.test.ts` — Expected: FAIL.
- [ ] **Step 3: Edit the prompt.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: teach B-AI when and how to build apps`

---

### Task 6: App card, preview frame, Copy fallback, Message wiring

**Files:**
- Create: `lib/app/status.ts`, `lib/app/status.test.ts`, `lib/copy.ts`, `lib/copy.test.ts`, `components/AppPreview.tsx`, `components/AppCard.tsx`
- Modify: `components/Message.tsx`, `components/Chat.tsx` (pass `live`), `components/CodeBlock.tsx` (use `copyText`)

**Interfaces:**
- Consumes: `AppInput`, `isPreviewLanguage`, `downloadName` (Task 1); `buildPreviewDoc`, `PREVIEW_SANDBOX` (Task 2); versions map (Task 3).
- Produces:
  - `appPartStatus(part: { state?: string; output?: { ok?: boolean } }, live: boolean): 'building' | 'done' | 'too-big' | 'hidden'` — `input-streaming`/`input-available` → `live ? 'building' : 'too-big'`; `output-error` → `'too-big'`; `output-available` with `ok === false` → `'hidden'` (the AI retries); other `output-available` → `'done'`.
  - `copyText(text: string): Promise<void>` — uses `navigator.clipboard.writeText` when it exists, otherwise a hidden `<textarea>` + `document.execCommand('copy')`.
  - `AppPreview({ language: PreviewLanguage; code: string })` — iframe `sandbox={PREVIEW_SANDBOX}` `srcDoc={buildPreviewDoc(...)}`, height 360px, with **Run again** (remounts the iframe via a key) and **Stop** (removes the iframe; shows "Stopped." and Run again) buttons outside the frame.
  - `AppCard({ app: AppInput; version: number })` — styled like `ReportCard`. Header: title, language label, `v{version}`, Download button (Blob of `app.code`, `a.download = downloadName(app.filename, app.language)`). Summary line. Tabs: preview languages → **Preview** (default) and **Code**; others → **Code** (default) and **How to run** (shows `howToRun` and the exact non-preview note). Code tab: highlight.js (`hljs.highlight` with html→`xml`, csharp→`csharp`, other→`highlightAuto`) plus a Copy button using `copyText`.
  - `Message` gets a new prop `live: boolean`; `Chat` passes `live={busy && index === lastAssistantIndex}`. For each `tool-create_app` part: `'building'` → "Building your app…"; `'done'` → `AppCard`; `'too-big'` → the exact failure copy; `'hidden'` → nothing.

- [ ] **Step 1: Write the failing tests:**
  - `status.test.ts`: each mapping above, including `appPartStatus({ state: 'input-streaming' }, false) === 'too-big'` and `({ state: 'input-streaming' }, true) === 'building'`.
  - `copy.test.ts`: with `navigator.clipboard` stubbed to `{ writeText: vi.fn() }`, it calls `writeText('hi')`; with `navigator.clipboard` undefined, it calls a stubbed `document.execCommand` with `'copy'` and leaves no `<textarea>` in the document.
- [ ] **Step 2: Run** `npx vitest run lib/app/status.test.ts lib/copy.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `status.ts`, `copy.ts`, then the components and wiring; switch `CodeBlock` to `copyText`.
- [ ] **Step 4: Run** the two tests — Expected: PASS. Then `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build` — all clean.
- [ ] **Step 5: Commit** `feat: app card with sandboxed live preview, code, copy and download`

---

### Task 7: End-to-end check in the browser

**Files:**
- Modify: `README.md` (one short "Building apps" paragraph: what it does, Python preview needs internet the first time; file is CRLF — keep CRLF)

- [ ] **Step 1:** Start the dev server (`npm run dev`) and open `http://b-ai.test` (fallback `http://localhost:3000`), signed in.
- [ ] **Step 2:** Run each check and record the result in the ledger:
  1. "Gawan mo ako ng simpleng calculator" → HTML card, Tagalog buttons, clicking buttons works in Preview.
  2. "Gawin mo rin sa Python" → Python card; loading message, then `prompt()` asks for numbers and the result prints.
  3. "Same calculator in Java" → card opens on Code; How to run shows steps and the note; Download saves a `.java` file.
  4. "Make the buttons blue" (on the HTML one) → new card labelled v2.
  5. Copy on a card and on a normal code block works on `http://b-ai.test`.
  6. Reload the page → all cards still there and previews run.
  7. In the preview frame's console (DevTools, frame context): `document.cookie` is `""` and `fetch('/api/chats')` fails or returns 401 — never chat data.
  8. Run `while(true){}` in a JS app (ask for "a JavaScript program that loops forever") → Stop clears it and B-AI stays usable.
- [ ] **Step 3:** Fix anything that fails (with a test where it's unit-testable), then commit `docs: README note on building apps` plus any fixes.
