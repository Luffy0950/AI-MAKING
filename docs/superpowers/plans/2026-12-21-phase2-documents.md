# B-AI Phase 2 (Documents) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let B-AI read attached PDF, DOCX, XLSX, CSV and TXT files, make any report as a structured outline shown in a preview card, and export it to DOCX, PDF or XLSX, with code doing all the math.

**Architecture:**
- Pure `lib/` modules, each with Vitest tests:
  - `lib/report/`: the outline schema, its checks, version numbering, and the math.
  - `lib/files/`: accepting files, reading them, and preparing messages for the model.
  - `lib/export/`: one renderer per format.
- The chat route prepares messages, so only the latest attachments go in full, and registers three new tools: `create_report`, `analyze_table` and `calculate`.
- A new `/api/export` route renders a posted outline to a file.
- The UI adds attachments and a report card.
- Saved history drops file data but keeps outlines.

**Tech Stack:** Next.js 16 App Router, AI SDK 7 (`ai`, `@ai-sdk/react`, `@ai-sdk/google`), zod 4, `docx`, `pdfmake`, `exceljs`, `mammoth`, `papaparse`, Vitest + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-21-phase2-documents-design.md` (Phase 1 spec: `docs/superpowers/specs/2026-12-21-ai-assistant-design.md`)

## Global Constraints

- Free only: no paid services, no LibreOffice, no headless browser.
- Accepted input extensions: `.pdf .docx .xlsx .csv .txt .md`. At most **5 files per message**, each at most **10 MB**.
- `.doc` / `.xls` message, exactly: `Please save it as .docx/.xlsx and attach again.`
- Extracted text is capped at **60,000 characters per file**, with the marker `[Truncated: showed X of Y characters]`.
- The spreadsheet preview is the **first 30 rows**.
- Unreadable file note, exactly: `[Could not read <name>: <reason>]`.
- Earlier-attachment note, exactly: `[Earlier attachment <name> — re-attach it to use it again]`.
- Placeholder in saved history: a file part with `url: ''`. On the server it becomes `[File <name> was attached earlier but is no longer available. Ask the user to attach it again if needed.]`
- Paper is **Letter (8.5×11 in)** with **1-inch margins**, from one constant `PAGE` in `lib/export/style.ts`.
- Unknown signature name or position renders as `________________`.
- Route: `stopWhen: isStepCount(8)`.
- AI SDK 7: read `node_modules/ai/docs/` before writing SDK code. `sendMessage({ text, files })` takes `FileUIPart[]` (`{ type:'file', mediaType, filename, url }`). Tool UI parts are `tool-<name>` with `state` and `input` / `output`.
- **pdfmake:** check the installed version's server-side API and its bundled Roboto fonts in `node_modules/pdfmake` before writing the renderer (0.2 uses `PdfPrinter`, 0.3 differs).
- Never print or commit `.env.local`.

## Review Focus

1. **A spreadsheet with a title row, merged cells, or blank first rows:** the header is taken from the first row with at least 2 non-empty cells, and the rows above it are dropped. *(Task 3 test)*
2. **Numbers stored as text** (`"1,250"`, `"₱ 300.50"`, `" 12 "`): they're counted as numbers by `analyze_table`. Truly non-numeric cells are skipped and counted. *(Task 2 test)*
3. **Table rows with the wrong number of cells:** `validateOutline` reports the problem. The renderers pad short rows and cut long ones, and never crash. *(Task 1 test + Task 5 test)*
4. **A section heading that isn't a valid Excel sheet name** (`Costs / Repairs?`, longer than 31 characters, or a duplicate): it's sanitized and made unique. *(Task 5 test)*
5. **Reloading a chat that had a PDF:** the saved chat has no data URL, and the next request turns the placeholder into the "no longer available" note without crashing. *(Task 4 test)*

---

### Task 1: Dependencies, the outline schema and its checks

**Files:**
- Modify: `package.json`
- Create: `lib/report/outline.ts`, `lib/report/versions.ts`
- Test: `lib/report/outline.test.ts`, `lib/report/versions.test.ts`

**Interfaces:**
- Produces:
  - `ReportOutlineSchema` (zod) and `type ReportOutline`, exactly as in spec §4, plus `revises?: string`.
  - `validateOutline(o: ReportOutline): string[]`: an empty array when the outline is fine.
  - `slugify(title: string): string`
  - `reportVersions(messages: UIMessage[]): Map<string, number>`: keyed by the `toolCallId` of each `tool-create_report` part that has `state === 'output-available'`.

- [ ] **Step 1:** `npm i docx pdfmake exceljs mammoth papaparse` and `npm i -D @types/papaparse` (add `@types/pdfmake` if the installed pdfmake ships no types).
- [ ] **Step 2:** Write the failing tests:
  - a valid outline parses.
  - `validateOutline` returns `['Section "Costs": table row 2 has 2 cells, expected 3']` for a 3-column table with a 2-cell second row.
  - `validateOutline` flags `sections: []` (`'Report has no sections'`) and a section with no blocks.
  - `slugify('Weekly Report: Dec 15–19, 2026!')` → `'weekly-report-dec-15-19-2026'`, and `slugify('')` → `'report'`.
  - `reportVersions`: report "Weekly" → 1, then revision `{title:'Weekly (shorter)', revises:'Weekly'}` → 2, then unrelated "Incident" → 1, then `{title:'Weekly', revises:'Weekly'}` → 3. A part belongs to a report when its title or `revises` equals any title already in that report's chain.
  - parts that are not `output-available` are ignored.
- [ ] **Step 3:** Run `npm test`. Expected: FAIL (modules missing).
- [ ] **Step 4:** Implement the schema, `validateOutline`, `slugify` and `reportVersions` in the files above. `reportVersions` walks the messages in order, keeping chains of titles.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6:** Commit: `feat(report): outline schema, validation, versions`.

### Task 2: Code does the math (`calculate`, `analyzeTable`)

**Files:** Create `lib/report/math.ts`. Test: `lib/report/math.test.ts`.

**Interfaces:**
- Produces:
  - `type Cell = string | number | null`
  - `type Sheet = { name: string; columns: string[]; rows: Cell[][] }`
  - `type ParsedFile = { name: string; sheets: Sheet[] }`
  - `toNumber(c: Cell): number | null`
  - `calculate(op: 'sum'|'average'|'min'|'max'|'count', values: number[]): { result: number }`
  - `analyzeTable(files: ParsedFile[], args: AnalyzeArgs): AnalyzeResult`, where:
    - `AnalyzeArgs = { file: string; sheet?: string; operation: 'sum'|'count'|'average'|'min'|'max'|'count_distinct'; column?: string; groupBy?: string; filter?: { column: string; equals: string } }`
    - `AnalyzeResult = { result: number; skipped: number } | { groups: { key: string; value: number }[]; skipped: number } | { error: string }`

- [ ] **Step 1:** Write the failing tests:
  - `calculate('sum',[8,6,7.5])` → `{result:21.5}`; `calculate('average',[])` → `{result:0}`.
  - `toNumber('1,250')` → 1250; `toNumber('₱ 300.50')` → 300.5; `toNumber(' 12 ')` → 12; `toNumber('n/a')` → null *(Review Focus 2)*.
  - On a sheet `Item | Barangay | Qty` with rows `[Meter, Dao, 3] [Pipe, Dao, '2'] [Meter, Cortes, 5] [Valve, Cortes, 'n/a']`:
    - sum Qty → `{result:10, skipped:1}`.
    - sum Qty groupBy Barangay → `groups [{key:'Dao',value:5},{key:'Cortes',value:5}]`.
    - count with filter Item = Meter → `{result:2, skipped:0}`.
    - count_distinct Item → 3.
  - Column and file matching ignores case. An unknown file, sheet or column → `{error:'Unknown column "Qtty". Columns: Item, Barangay, Qty'}`.
  - The default sheet is the first one.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement. `count` counts rows that pass the filter. Numeric operations skip cells where `toNumber` returns null and count them in `skipped`. Round results to 2 decimals.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(report): calculate and analyzeTable`.

### Task 3: File acceptance and readers

**Files:** Create `lib/files/accept.ts`, `lib/files/read.ts`. Test: `lib/files/accept.test.ts`, `lib/files/read.test.ts`.

**Interfaces:**
- Consumes: `Sheet`, `ParsedFile`, `toNumber` (Task 2).
- Produces:
  - `MAX_FILES = 5`, `MAX_BYTES = 10 * 1024 * 1024`, `ACCEPT = '.pdf,.docx,.xlsx,.csv,.txt,.md'`
  - `checkFiles(files: { name: string; size: number }[], alreadyAttached: number): string | null`: returns an error message, or null.
  - `kindOf(name: string, mediaType: string): 'pdf'|'docx'|'xlsx'|'csv'|'text'|null`
  - `readXlsx(buf: Buffer): Promise<Sheet[]>`, `readCsv(text: string): Sheet[]`, `readDocx(buf: Buffer): Promise<string>`
  - `describeFile(file: ParsedFile): string`: column names, row count, the first 30 rows as a Markdown table, and the totals of numeric columns.
  - `truncate(text: string, max = 60000): string`

- [ ] **Step 1:** Write the failing tests:
  - `checkFiles` rejects a 6th file: `'You can attach up to 5 files per message.'`
  - `checkFiles` rejects 11 MB: `'"big.pdf" is over 10 MB.'`
  - `checkFiles` rejects `.doc` / `.xls` with the exact Global Constraints copy, rejects `.png` with `'".png" files are not supported. Attach PDF, Word, Excel, CSV or text files.'`, and accepts a valid set.
  - `readXlsx` on a workbook built in the test with exceljs: 2 sheets, and in the first a title row `"Inventory Nov"`, a blank row, then the header `Item | Qty` *(Review Focus 1)*. The result has `columns ['Item','Qty']` with the data rows only.
  - `readCsv('a,b\n1,2\n')` → one sheet named `'Sheet1'`.
  - `readDocx` on a docx built in the test with `docx` (Heading 1 "Activities", a paragraph, a 2×2 table) → output contains `# Activities` and both table cell texts.
  - `describeFile` on 40 rows shows 30 rows plus `"(40 rows total; showing first 30)"` and `Qty total: <n>`.
  - `truncate('x'.repeat(70000))` ends with `[Truncated: showed 60000 of 70000 characters]`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement:
  - **Header detection:** use the first row with at least 2 non-empty cells. Blank headers become `Column N`.
  - **Cell values:** take the exceljs cell `.text` for display. Keep numbers as numbers.
  - **DOCX:** `mammoth.convertToMarkdown`.
  - **CSV:** `papaparse` with `skipEmptyLines`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(files): accept rules and file readers`.

### Task 4: Preparing messages, and stripping files for storage

**Files:** Create `lib/files/prepare.ts`. Test: `lib/files/prepare.test.ts`.

**Interfaces:**
- Consumes: `kindOf`, the readers, `describeFile`, `truncate` (Task 3), and `ParsedFile` (Task 2).
- Produces:
  - `prepareMessages(messages: UIMessage[]): Promise<{ messages: UIMessage[]; files: ParsedFile[] }>`
  - `stripFilesForStorage(messages: UIMessage[]): UIMessage[]`
  - `dataUrlToBuffer(url: string): Buffer`

- [ ] **Step 1:** Write the failing tests, with data URLs built in the test:
  - **Latest attachments go in full:** only the most recent user message that has file parts is treated as live.
    - Its PDF part stays a file part.
    - Its CSV becomes a text part starting `--- File: data.csv ---`, containing the `describeFile` output, and its parsed sheet is returned in `files`.
    - Its TXT becomes a text part with the text.
  - **Older attachments become notes:** a file part in an older user message becomes the text `[Earlier attachment old.xlsx — re-attach it to use it again]`.
  - **Follow-up with no files:** with messages `[user+file, assistant, user text only]`, the file in message 1 is still live.
  - **Saved placeholder** (`url: ''`): becomes the "no longer available" note, with no throw *(Review Focus 5)*.
  - **Corrupt XLSX:** a garbage base64 xlsx becomes `[Could not read bad.xlsx: …]`.
  - **`stripFilesForStorage`:** sets every file part's `url` to `''` and keeps `filename` and `mediaType`. Non-file parts, including `tool-create_report`, are unchanged, and the input isn't mutated.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement. Read the live files in parallel. `filename` falls back to `'file'`. Apply `truncate` to every extracted text part, and add a test: a 70,000-character TXT gives a part ending in the truncation marker.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(files): prepare messages and strip files for storage`.

### Task 5: Renderers and the export route

**Files:**
- Create: `lib/export/style.ts`, `lib/export/docx.ts`, `lib/export/pdf.ts`, `lib/export/xlsx.ts`, `app/api/export/route.ts`
- Test: `lib/export/export.test.ts`

**Interfaces:**
- Consumes: `ReportOutline`, `ReportOutlineSchema`, `slugify` (Task 1).
- Produces:
  - `PAGE` (Letter, 1-inch margins), `BLANK = '________________'`, `normalizeRows(columns, rows): string[][]` (pads short rows, cuts long ones)
  - `renderDocx(o): Promise<Buffer>`, `renderPdf(o): Promise<Buffer>`, `renderXlsx(o): Promise<Buffer>`
  - `sheetNames(headings: string[]): string[]`
  - `POST /api/export` with body `{ format: 'docx'|'pdf'|'xlsx'; outline: ReportOutline }`

- [ ] **Step 1:** Write the failing tests, using one fixture outline that has headerLines, meta, 3 sections (paragraph, bullets, and a table with one short row) and 2 signatures (one with no name):
  - `renderDocx` → reading it back with `mammoth.extractRawText` contains the title, every heading, the cells of the short row (padded), `Prepared by` and `________________`.
  - `renderPdf` → the buffer starts with `%PDF` and its length is over 1000.
  - `renderXlsx` → reading it back with exceljs gives sheet `Report` first, then a sheet named from the table's section. The header row is bold, and the row count is the table rows + 1.
  - `sheetNames(['Costs / Repairs?', 'Costs / Repairs?', 'x'.repeat(40)])` → `['Costs - Repairs', 'Costs - Repairs (2)', 31 chars]` *(Review Focus 4)*.
  - `normalizeRows(['a','b','c'], [['1'],['1','2','3','4']])` → `[['1','',''],['1','2','3']]` *(Review Focus 3)*.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement the renderers to the spec §6 style:
  - one sans font, black text, one accent color for the table header shading;
  - header lines centered above the title;
  - meta as `Label: value` lines;
  - real tables;
  - signatures in a borderless two-column table, each with label, blank or name, and position.
- [ ] **Step 4:** Implement the route:
  - zod-validate the body; respond `400 {error}` when it's invalid.
  - Respond with the buffer, the right `Content-Type`, and `Content-Disposition: attachment; filename="<slug>.<ext>"`.
- [ ] **Step 5:** Run `npm test` and `npx tsc --noEmit`. Expected: PASS, and no errors other than the generated `LayoutProps` one.
- [ ] **Step 6:** Commit: `feat(export): docx, pdf, xlsx renderers and export route`.

### Task 6: Tools, prompt and chat route

**Files:**
- Create: `lib/tools.ts`
- Modify: `app/api/chat/route.ts`, `lib/system-prompt.ts`
- Test: `lib/tools.test.ts`, `lib/config.test.ts`

**Interfaces:**
- Consumes: `prepareMessages` (Task 4), `analyzeTable` and `calculate` (Task 2), `ReportOutlineSchema` and `validateOutline` (Task 1), `tavilySearch` (Phase 1).
- Produces: `buildTools(opts: { files: ParsedFile[]; tavilyKey?: string; googleSearch: boolean }): ToolSet`, with:
  - `create_report`: input `ReportOutlineSchema`; output `{ ok: true }` or `{ ok: false, problems }`.
  - `analyze_table`
  - `calculate`
  - `web_search`, only when `tavilyKey` is set.

- [ ] **Step 1:** Write the failing tests:
  - `buildTools({files:[], googleSearch:false})` has the keys `create_report`, `analyze_table`, `calculate` and not `web_search`. With `tavilyKey` it also has `web_search`.
  - `create_report.execute` with a bad table → `{ok:false, problems:[…]}`.
  - `analyze_table.execute` sums the Task 2 fixture.
  - `calculate.execute({operation:'sum', values:[8,6]})` → `{result:14}`.
  - `SYSTEM_PROMPT` contains `create_report`, `analyze_table`, `calculate` and `________________`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement `buildTools`, moving Phase 1's `web_search` and google-search choice into it. Extend `SYSTEM_PROMPT` with these rules (spec §3, §4, §8):
  - use `create_report` for any report or document, and never write the report as chat text;
  - every total, average or count must come from `analyze_table` or `calculate`, or be stated in the source;
  - never invent names or positions, and use `________________` instead;
  - follow a sample's headerLines, meta labels, headings in order, table columns and signature labels when asked;
  - when revising, set `revises` to the earlier title;
  - after `create_report` returns ok, reply with one short line plus suggestions.
- [ ] **Step 4:** Route: `const { messages: prepared, files } = await prepareMessages(messages)`, then `convertToModelMessages(prepared)`, `tools: buildTools(...)` and `stopWhen: isStepCount(8)`.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6:** Check that Gemini accepts the nested `blocks` schema. Run `npm run dev` with real keys and `curl` `/api/chat` with "Make a short weekly report: Mon fixed leak at Dao 8 hrs, Tue meeting 6 hrs". Expected: the stream contains a `tool-input-available` chunk for `create_report` and a `calculate` call. If Gemini rejects the schema, flatten the tool input (blocks as `{type, text?, items?, columns?, rows?}` with zod `.optional()` fields), convert it to `ReportOutline` in `execute`, and ledger a ruling.
- [ ] **Step 7:** Commit: `feat(chat): report, table and calculate tools`.

### Task 7: UI (attachments, report card, storage)

**Files:**
- Create: `components/AttachmentBar.tsx`, `components/ReportCard.tsx`, `components/ReportPreview.tsx`
- Modify: `components/Chat.tsx`, `components/Message.tsx`, `app/page.tsx`

**Interfaces:**
- Consumes: `checkFiles`, `ACCEPT`, `MAX_FILES` (Task 3); `stripFilesForStorage` (Task 4); `reportVersions` (Task 1); `ReportOutline` (Task 1); `/api/export` (Task 5).
- Produces:
  - `<AttachmentBar files onAdd(FileList) onRemove(i) error />`
  - `<ReportCard outline version />`, containing `<ReportPreview outline />`

- [ ] **Step 1: Attachments in Chat.**
  - Add a paperclip button and a hidden `<input type=file multiple accept={ACCEPT}>`.
  - Add a drag-and-drop handler on the chat area.
  - Pending files show as chips. `checkFiles` errors show inline in red under the chips.
  - On send, convert the files to `FileUIPart[]` (data URLs) and call `sendMessage({ text, files })`, then clear the chips.
  - Send is enabled when there is text **or** at least one file.
- [ ] **Step 2: Message.**
  - The user bubble shows a chip per file part (icon by kind, filename). A part with `url === ''` shows greyed with "not saved".
  - Assistant messages render `tool-create_report` parts:
    - `input-streaming` / `input-available` → "Writing report…"
    - `output-available` with `output.ok` → a `ReportCard` using `version` from `reportVersions(allMessages)`, so `Chat` passes the messages down.
  - `analyze_table` / `calculate` parts show nothing.
- [ ] **Step 3: ReportCard.**
  - Toolbar: `📄 {title} · Version {n}` and the buttons `.docx`, `.pdf`, `.xlsx`.
  - Each button POSTs to `/api/export` and downloads the blob through a temporary `<a download>`.
  - While a download runs, its button shows `…`. A failure shows `Download failed. Try again.`
  - `ReportPreview` renders the outline with the spec §5 layout, using `not-prose` plus Tailwind classes.
- [ ] **Step 4: Storage.** In `app/page.tsx`, `save` runs `saveChat({ …, messages: stripFilesForStorage(messages) })`.
- [ ] **Step 5:** Run `npm test`, `npm run lint` and `npm run build`. Expected: all pass.
- [ ] **Step 6:** Commit: `feat(ui): attachments and report preview card`.

### Task 8: End-to-end check against "Done when", plus README

**Files:** Modify `README.md` (add a "Reports and files" section: attach, ask, download, the limits, and re-attaching after a reload).

- [ ] **Step 1:** With `npm run dev` and the real keys, check each spec "Done when" item in the browser. Make the fixtures in the scratchpad with a small script using exceljs and docx:
  1. xlsx item/qty total matches the sheet.
  2. A weekly report from notes, with .docx, .pdf and .xlsx all downloading. Open each downloaded file to confirm it isn't corrupt.
  3. A sample .docx with headings A/B/C and "Prepared by / Noted by" gives the same headings and labels.
  4. After a reload, the card downloads all three formats, and `localStorage['ai-assistant:chats']` contains no `data:` URL.
  5. A 6th file, an 11 MB file and a `.doc` file are refused with the exact copy.
  6. A PDF summary.
  7. No invented signature names.

  Record each result in the ledger.
- [ ] **Step 2:** Commit: `docs: reports and files in README`.
