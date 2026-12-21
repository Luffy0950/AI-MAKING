# B-AI Phase 2: Documents — Design

Date: 2026-12-21
Status: Approved 2026-12-21
Builds on: `docs/superpowers/specs/2026-12-21-ai-assistant-design.md` (Phase 1, shipped)

## Intent and why

B-AI should make **any report the owner needs**: OJT weekly and narrative reports, incident or damage reports, inventory and monthly summaries, or anything else described in plain words. Input is rough notes or attached files. The output is a report the owner reviews in the chat and downloads as **Word, PDF or Excel**. It is still free, still on localhost, and still the same chat app. Reports are a new ability (a tool) added to the existing assistant, not a separate app.

## Goals

1. **Attach files in the chat:** PDF, Word (.docx), Excel (.xlsx), CSV and plain text (.txt, .md). Up to 5 files per message, each at most 10 MB.
2. **B-AI understands the files:** it can answer questions about them, summarize them, and use them as report material.
3. **Make a report:** when asked, B-AI produces a report and shows it in the chat as a **preview card**: the full report rendered on the page, with **Download .docx / .pdf / .xlsx** buttons.
4. **Clean standard style by default:** one consistent look for every report.
5. **Follow a sample's structure:** when the user attaches a sample report and asks to follow its format, the new report copies the sample's **section headings and order, table columns, and fixed lines** (header lines such as an organization name or "For the period of…", and signature blocks such as "Prepared by / Noted by" with name and position). It uses the clean standard style, not the sample's exact look.
6. **Code does the math:** totals, counts, averages and grouped sums from spreadsheets are calculated by code and given to the AI as facts. The AI never adds up numbers itself.
7. **Revise by chatting:** "make section 2 shorter" or "add a table of costs" produces a new version of the report as a new preview card. Earlier versions stay downloadable.

## Non-goals (Phase 2)

- Copying a sample's exact look: logos, fonts, margins, borders, letterhead images.
- Filling the owner's actual Word file in place (template placeholders).
- Typing edits directly into the preview. Revisions happen by chat.
- Charts and images inside reports.
- Old formats (.doc, .xls), PowerPoint, and image files as input. B-AI asks for .docx or .xlsx instead.
- Storing uploaded files permanently, and logins or hosting.

## Anti-goals (a failure even if it "works")

- **Invented numbers:** a total or count in a report that code didn't calculate, or that isn't in the source.
- **Invented people:** a signature name or position the user didn't give and the sample doesn't contain. Use a blank line (`________________`) instead.
- **Silent truncation:** if a file is too big to read fully (a sheet past the preview size, an unreadable PDF), B-AI says what it couldn't read.
- **Broken history:** attachments filling the browser's ~5 MB chat storage and breaking saving. File contents are never saved to chat history.
- **Lost reports:** a report preview from a saved chat that can't be downloaded again after a reload.

## Constraints

- Free only: Gemini free tier (`gemini-3.5-flash-lite`), free npm libraries, no paid services, no LibreOffice or headless browser.
- Gemini free-tier rate limits apply. Avoid wasting requests, and send spreadsheets as a preview plus a summary, not every row.
- Runs locally on Node 26 and Next.js 16 App Router, with AI SDK 7 (verify APIs against `node_modules/ai/docs`). Phase 1's patterns (route, `useChat`, `lib/` modules with Vitest tests) stay.
- Chat history stays in localStorage. See "History" below.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **Chosen** | **Report outline + code renders files (server)**. The AI calls a `create_report` tool with a structured outline. Server code renders that one outline to DOCX, PDF or XLSX on download. | Consistent clean style, real tables (so Excel export is real data), and a small outline that fits in chat history and can be re-downloaded. Costs one-time styling code for each format. |
| Considered | AI writes Markdown, then a converter makes the files | Converters mangle tables and headings. A good PDF needs headless Chrome (~150 MB). Excel export would have to guess at tables. |
| Considered | Outline, but files rendered in the browser | Heavier page, and B-AI couldn't produce files server-side for later tools (email in later phases). |

The owner picked the outline approach. The owner also decided that a sample's **structure** is enough; its exact look is not needed.

## Design

### 1. Attaching files

- A paperclip button next to the input opens a file picker (multiple files, with the accepted extensions). Chosen files show as removable chips above the input. Drag-and-drop onto the chat does the same.
- Sending uses `useChat`'s file support. Files travel as file parts in the user message (data URLs). The user's bubble shows file chips (icon, name, size).
- Validation happens in the browser before sending, with a clear inline message: no more than 5 files, no file over 10 MB, and only accepted types. Old `.doc` or `.xls` gets "Please save it as .docx/.xlsx and attach again."

### 2. Reading files (server, before calling the model)

A new `lib/files/` module turns each file part into something the model can use. Each reader is a pure function with tests:

| Type | How | What the model gets |
|---|---|---|
| PDF | Passed through as a file part. Gemini reads PDFs natively, including scanned ones. | The PDF itself |
| DOCX | `mammoth` converts to simple Markdown, keeping headings, lists and tables | `--- File: name.docx ---` + the Markdown |
| XLSX | `exceljs` reads every sheet into rows | Per sheet: column names, row count, column types, the first 30 rows as a Markdown table, and numeric column totals |
| CSV | Parsed into rows (`papaparse`) | Same as XLSX (one sheet) |
| TXT/MD | Decoded as UTF-8 | The text |

- Each file is cut at about 60,000 characters of extracted text. When it's cut, the text says `[Truncated: showed X of Y …]` so the model can tell the user (the silent-truncation anti-goal).
- A file that fails to parse becomes a short note, `[Could not read name.xlsx: <reason>]`, and doesn't crash the request.
- Parsed spreadsheets are kept for that request so the `analyze_table` tool (below) can run on the **full** data, not just the 30-row preview.
- **Which attachments are sent to the model (saves free-tier tokens):** only the files of the **most recent user message that has attachments** are sent in full. That means PDFs as file parts, and other files as extracted text, and those spreadsheets are the ones `analyze_table` can use. Attachments in older messages become a one-line note: `[Earlier attachment name.xlsx — re-attach it to use it again]`.
  - A follow-up with no new files ("now make it shorter") still has the last files available.
  - Attaching new files replaces the older ones.
  - Reports already made (outlines) are always in the history, so revisions work either way.

### 3. Code does the math: `analyze_table` tool

A server tool the model calls whenever a report or answer needs numbers from a spreadsheet:

- **Input:** `{ file, sheet?, operation: "sum"|"count"|"average"|"min"|"max"|"count_distinct", column?, groupBy?, filter?: { column, equals } }`
- **Output:** `{ result: number }`, or `{ groups: [{ key, value }] }` when grouped, or `{ error }`.
- It's pure code over the parsed rows and fully unit-tested. Blank and non-numeric cells are skipped and counted, and the output reports how many were skipped.
- The system prompt says to never calculate totals or counts yourself, and to call `analyze_table` and use its numbers.

**Numbers that are not in a spreadsheet:** a `calculate` tool handles them. Examples are hours typed in notes ("Mon 8 hrs, Tue 6 hrs…") and figures in a table inside a DOCX or PDF.
- **Input:** `{ operation: "sum"|"average"|"min"|"max"|"count", values: number[] }`
- **Output:** `{ result }`
- The model copies the numbers it read from the source into `values`, and code does the arithmetic. It's pure code, unit-tested.
- The prompt rule is: any total, average or count in a report must come from `analyze_table` or `calculate`, or be stated in the source as-is.

### 4. Making a report: `create_report` tool

The model calls `create_report` with the outline. It's validated with zod and is the single source of truth for every format:

```ts
type ReportOutline = {
  title: string;
  subtitle?: string;               // e.g. "Week 12 · December 15–19, 2026"
  headerLines?: string[];          // fixed lines above the title, e.g. organization name
  meta?: { label: string; value: string }[];   // e.g. Name / Department / Period
  sections: {
    heading: string;
    blocks: (
      | { type: 'paragraph'; text: string }
      | { type: 'bullets'; items: string[] }
      | { type: 'numbered'; items: string[] }
      | { type: 'table'; columns: string[]; rows: string[][] }
    )[];
  }[];
  signatures?: { label: string; name?: string; position?: string }[]; // "Prepared by", "Noted by"
};
```

- The tool's execute step checks the outline (for example, each table row has as many cells as there are columns) and returns `{ ok: true }` or a list of problems for the model to fix.
- **Following a sample:** when the user asks to follow an attached sample, the model copies the sample's `headerLines`, `meta` labels, section headings in order, table `columns`, and `signatures` labels and names. The new content goes into them. The system prompt carries this rule.
- **Revisions:** a revision is a new `create_report` call with the full revised outline, and it shows as its own preview card. Versions are counted **per report, not per chat**:
  - The outline has an optional `revises?: string` field holding the title of the report it revises.
  - The card's version number is 1 + the number of earlier `create_report` parts in the chat that belong to the same report. A part belongs when its title or its `revises` value equals this one's.
  - So an unrelated incident report made after a weekly report starts at "Version 1".
  - The prompt rule is: when revising, set `revises` to the earlier report's title.

### 5. Preview card (in the chat)

When a `create_report` part has output, the message shows a card in the clean standard style: header lines, title, subtitle, meta, sections, tables and the signature block. Above it is a toolbar with the title and **[.docx] [.pdf] [.xlsx]** buttons. While the tool input is still streaming, the card shows "Writing report…".

```
┌─ 📄 Weekly Accomplishment Report · Version 1 ──[.docx][.pdf][.xlsx]┐
│  BOHOL WATER UTILITIES INC.                                         │
│  Weekly Accomplishment Report                                       │
│  Week 12 · December 15–19, 2026                                     │
│  Name: …            Department: …                                   │
│  1. Activities                                                      │
│     • Fixed pipe leak at Dao …                                      │
│  2. Summary of Work   ┌──────┬──────────┬──────┐                    │
│                       │ Date │ Activity │ Hours│                    │
│  Prepared by: ________          Noted by: ________                  │
└─────────────────────────────────────────────────────────────────────┘
```

### 6. Downloads: `POST /api/export`

- **Body:** `{ format: "docx"|"pdf"|"xlsx", outline: ReportOutline }`. The outline comes from the message part in the browser, so downloads work for any saved chat with no server storage.
- The body is validated with the same zod schema. The response is the file with `Content-Disposition: attachment; filename="<slugified title>.<ext>"`.
- Renderers are in `lib/export/`, one per format, each a pure `(outline) => Buffer`:
  - **DOCX** (`docx`): Letter size (8.5×11 in, "short bond"), 1-inch margins, a clean sans font, bold heading styles, real Word tables with a shaded header row, and a signature block in a borderless two-column table.
  - **PDF** (`pdfmake` with its bundled Roboto font): the same layout and paper size.
  - **XLSX** (`exceljs`): one sheet per table, named after its section heading (made safe for Excel and kept unique), with a bold header row and auto column widths. A first sheet, "Report", holds the title, meta and section text, one paragraph per row. A report with no tables gets only the "Report" sheet.

### 7. History (localStorage)

- Before a chat is saved, file parts in user messages are **replaced by a small placeholder**, `{ name, mediaType, size }`, with no data. The bubble still shows the chip, greyed and marked "not saved".
- `create_report` parts (the outline) **are** saved, since they're small, so preview cards and downloads keep working after a reload.
- On the server, a placeholder without data becomes `[File name.xlsx was attached earlier but is no longer available. Ask the user to attach it again if needed.]`
- In a live session (no reload), `useChat` keeps the real files in memory, so follow-up questions about the same file still work.

### 8. Prompt and route changes

- `SYSTEM_PROMPT` gains rules for reports: use `create_report` whenever the user asks for a report or document; never write the full report as chat text; take every number from files or `analyze_table`; never invent people; follow a sample's structure when asked; after creating a report, reply with one short line plus suggestions.
- The chat route adds the `create_report` and `analyze_table` tools next to `web_search`, turns file parts into model content (section 2) before `convertToModelMessages`, and raises `stopWhen` to `isStepCount(8)` so the model can analyze, then report, in one turn.

## Owner decisions

- Make any report, not one fixed type.
- No official format. Use one clean standard style.
- When a sample is given, follow its structure (headings, columns, fixed lines and signatures), not its exact look.
- Use the report outline approach.

## The assistant's calls (owner can override)

- Limits of 5 files per message, 10 MB per file, about 60,000 characters of text per file, and a 30-row spreadsheet preview.
- Letter paper ("short bond"), with the size in one constant.
- Revisions by chat only. No typing in the preview.
- File contents aren't saved in history, so after a reload you re-attach the file.
- Libraries: `docx`, `pdfmake`, `exceljs`, `mammoth`, `papaparse`, `zod`. All are free.
- Totals from typed notes or document tables go through a `calculate` tool, so code does every sum.
- Version numbers count per report, not per chat, using an optional `revises` field.
- Only the most recent message's attachments are sent to the model in full. Older ones become a note to re-attach. This saves the free-tier limit.
- If Gemini handles the nested `blocks` shape badly, the tool input may use a flatter shape that code converts to `ReportOutline`. The outline itself stays as written.

## Left to the builder

- Component split for the preview card, attachment chips and drop zone.
- Exact fonts and colors within "clean standard style": neutral and printable, black text, one accent color.
- Filename slug rules, and Excel sheet-name sanitizing details.
- How to show tool errors such as a failed outline check. Prefer letting the model retry silently, up to the step limit.

## Done when

1. Attaching a `.xlsx` with item and quantity columns and asking "how many items in total" gives a number that matches the sheet exactly, calculated by `analyze_table`.
2. Typing notes and asking "make my weekly accomplishment report" shows a preview card, and .docx, .pdf and .xlsx downloads open correctly in Word, a PDF viewer and Excel.
3. Attaching a sample .docx with headings A/B/C and a "Prepared by / Noted by" block, then asking for a new report in that format, gives a report with the same headings in order and the same signature labels.
4. After reloading the page, the old report card still downloads all three formats, and the chat saved without file data.
5. A 6th file, an 11 MB file, or a `.doc` file is refused in the browser with a clear message.
6. A PDF attachment can be summarized correctly.
7. A report never shows a signature name the user didn't provide or the sample didn't contain.
