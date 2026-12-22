# B-AI

B-AI is a personal AI assistant that runs on your own computer. Ask it anything and it answers. When facts matter, it searches the web (Tavily) and shows numbered sources you can click. Each answer ends with 2–3 follow-up suggestions, and your past chats are saved in the sidebar.

It also reads your files (Excel, CSV, PDF, Word) and writes reports you can download as Word, PDF or Excel.

It's free to run: it uses Google's Gemini free tier.

## Setup (one time)

1. **Get a free Gemini API key:** go to <https://aistudio.google.com>, click **Get API key**, then **Create API key**, and copy the key.
2. **Add the key:** copy `.env.local.example` to `.env.local`, then paste the key after the `=`:

   ```
   GOOGLE_GENERATIVE_AI_API_KEY=your-key-here
   ```

   `.env.local` is never committed to git.
3. **Optional: turn on web search with sources.** Get a free Tavily key at <https://app.tavily.com> (the free plan includes 1,000 searches a month) and add it to `.env.local`:

   ```
   TAVILY_API_KEY=tvly-your-key-here
   ```

   Without this key, B-AI still answers, just without web sources.
   **Optional: a backup AI for when Gemini's free limit runs out.** Get a free OpenRouter key at <https://openrouter.ai> (no credit card; set the key's credit limit to $1 so it can never spend money) and add it:

   ```
   OPENROUTER_API_KEY=sk-or-your-key-here
   ```

   B-AI only uses OpenRouter's free models. When Gemini says "free limit reached", B-AI answers the same message with OpenRouter instead, and a small note under the answer says so. For about a minute after that, it keeps using OpenRouter, then tries Gemini again.
4. **Install the packages:**

   ```
   npm install
   ```

## Run

```
npm run dev
```

Open <http://localhost:3000>.

## Reports and files

**Attach files:** click 📎 or drag files onto the chat. You can attach PDF, Word (.docx), Excel (.xlsx), CSV, .txt and .md files: up to 5 per message, 10 MB each. Old .doc/.xls files must be saved as .docx/.xlsx first.

**Ask about them:** for example "What's the total Qty per barangay?" B-AI computes totals, averages and counts with exact math tools, not by guessing.

**Make a report:** for example "Make my weekly accomplishment report: Mon fixed leak at Dao 8 hrs, Tue meeting 6 hrs". A preview card appears in the chat with **.docx**, **.pdf** and **.xlsx** buttons. Reports use Letter (short bond) paper with 1-inch margins. Unknown names and positions are left as `________________` for you to fill in.

**Use your own format:** attach a sample report and say "follow this format". B-AI copies its structure (header lines, labels, headings in order, table columns, signature labels), not its exact look.

**Change a report:** ask, for example "add Thursday". You get a new card marked Version 2, and the old one stays.

**After a reload:** reports stay downloadable, but attached files are not saved (they show as greyed "not saved" chips). Attach a file again to ask more about it.

## Things to know

- **Free-tier limits:** Gemini's free tier allows only a limited number of requests per minute and per day. If you see "Free limit reached, try again in a minute.", wait and press **Retry**.
- **Privacy:** on the free tier, Google may use what you send to improve its products. Don't paste confidential or sensitive data.
- **Switching models:** change the one line in `lib/config.ts` (`MODEL_ID` for Gemini, `BACKUP_MODEL_ID` for OpenRouter).
- **Backup AI and PDFs:** the backup can't read PDFs directly, so B-AI gives it the PDF's text. Scanned PDFs (pictures of pages) can't be read by the backup; wait a minute and try again with Gemini.
- **Web search limit:** Tavily's free plan allows 1,000 searches a month. When they run out, B-AI says so and answers without sources.
- **Where chats are saved:** in your browser's storage. They won't appear in a different browser or on another computer.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the app on localhost:3000 |
| `npm test` | Run the unit tests |
| `npm run lint` | Check code style |
| `npm run build` | Production build |

## Project layout

| Path | What it is |
|---|---|
| `app/api/chat/route.ts` | Backend: reads attached files, sends the chat to Gemini with its tools (web search, report, table math) and streams the answer back |
| `app/api/export/route.ts` | Turns a report into a .docx, .pdf or .xlsx download |
| `app/page.tsx` | The page: sidebar plus chat |
| `components/` | Chat screen, messages, attachments, report card and preview, code blocks, sources, suggestion chips, sidebar |
| `lib/` | Small tested helpers: suggestions, sources, chat storage, errors, config, system prompt, tools; `lib/files/` (reading uploads), `lib/report/` (outline, math, versions), `lib/export/` (Word/PDF/Excel renderers) |
| `docs/superpowers/` | Design and build plan |
