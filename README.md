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
   **Optional: backup AIs for when Gemini's free limit runs out.** When Gemini says "free limit reached", B-AI answers the same message with the first backup that works, and a small note under the answer says which one. Each is free; add any you like to `.env.local`:

   | Backup | Where to get the key | Line in `.env.local` |
   |---|---|---|
   | GitHub Models | <https://github.com/settings/personal-access-tokens> → fine-grained token with **Models: read** | `GITHUB_MODELS_TOKEN=` |
   | Groq | <https://console.groq.com> → API Keys | `GROQ_API_KEY=` |
   | OpenRouter | <https://openrouter.ai> → Keys (set a $1 credit limit) | `OPENROUTER_API_KEY=` |
   | Cloudflare Workers AI | <https://dash.cloudflare.com> → AI → Workers AI → use REST API | `CLOUDFLARE_API_TOKEN=` and `CLOUDFLARE_ACCOUNT_ID=` |

   They're tried in that order. A backup that's busy or out of quota is skipped for about a minute. Models and order are in `lib/backups.ts`.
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

## Building apps

**Ask for an app** in any language, for example "Gawan mo ako ng simpleng calculator" or "make a BMI calculator in Python". An app card appears with **Preview**, **Code** (with Copy) and **Download**. Buttons and labels follow the language you asked in.

**Live preview** works for HTML, JavaScript and Python. HTML apps show right away; JavaScript and Python programs start when you press **Run**, and `input()` asks with a small box. Python downloads about 10 MB the first time each browser uses it, so it needs internet then. Java, C, C++, C#, PHP and others get the code, a **How to run** tab and Download.

**Change an app:** ask, for example "make the buttons blue". You get a new card marked v2.

**Safety:** previews run in a sealed frame that can't see your sign-in or chats. A program stuck in an endless loop is stopped after 3 seconds (B-AI pauses until then); **Stop** and **Run again** reset it.

## Things to know

- **Free-tier limits:** Gemini's free tier allows only a limited number of requests per minute and per day. If you see "Free limit reached, try again in a minute.", wait and press **Retry**.
- **Privacy:** on the free tier, Google may use what you send to improve its products. Don't paste confidential or sensitive data.
- **Switching models:** change the one line in `lib/config.ts` (`MODEL_ID` for Gemini, backups in `lib/backups.ts`).
- **Backup AI and PDFs:** the backup can't read PDFs directly, so B-AI gives it the PDF's text. Scanned PDFs (pictures of pages) can't be read by the backup; wait a minute and try again with Gemini.
- **Web search limit:** Tavily's free plan allows 1,000 searches a month. When they run out, B-AI says so and answers without sources.
- **Where chats are saved:** per account, on the office PC (see "Using B-AI at the office" below). Sign in from any computer to see your chats.

## Using B-AI at the office

B-AI can run on one office PC so co-workers sign in from their own computers and keep their chats in their account. Chats are stored in a database file on that PC (`data/b-ai.db`).

**1. Make the first admin.** On the office PC, in the project folder:

```
npm run user:add -- --admin yourname "Your Name"
```

It prints a starting password once. Keep it for step 2.

**2. Start it for the network.**

```
npm run office:start
npm run office:autostart
```

`office:start` runs the fast (production) version in the background, with no window. The first time, and after every code update (for example `git pull`), it rebuilds first, which takes about a minute. If B-AI crashes it restarts by itself within a few seconds. `office:autostart` makes it start whenever you sign in to Windows (a shortcut in your Startup folder; no admin needed).

- Stop it: `npm run office:stop`. Start it again: `npm run office:start`.
- Turn off the start at sign-in: `npm run office:autostart:off`.
- Logs: `logs/server.log` (B-AI's own output) and `logs/start.log` (starts, stops, rebuilds).
- `npm run dev` (the test version) can't run at the same time: stop one before starting the other.

The `.env.local` keys (`GOOGLE_GENERATIVE_AI_API_KEY` and the others you set up earlier) must be on this PC; everyone shares them.

Once it is running, open it in a browser and sign in with the starting password from step 1; B-AI asks you to choose a new one. After that, add co-workers from the Admin screen. Each gets a generated starting password to pass on.

**3. Let others reach it.**

- Allow port 3000 in Windows Firewall for **Private** networks only (Windows Defender Firewall > Advanced settings > Inbound Rules > New Rule > Port > TCP 3000 > Allow > tick only Private).
- Give the PC a fixed IP address (in the router, or in the PC's network settings), so the link does not change.
- Share `http://<that-ip>:3000` with co-workers.

**4. Back up the database.** Run:

```
npm run backup
```

It writes a safe copy to `backups/b-ai-YYYY-MM-DD.db` (a second backup the same day gets `-2`, `-3`). Copy that file off the PC (USB drive or a shared folder) regularly. If the database file is lost, chat history is lost.

**Known limits**

- **Plain http.** Passwords and the sign-in cookie travel unencrypted on the office network. That is fine for a trial on a trusted network; HTTPS on the network is a possible later step.
- **Shared free AI limits.** Everyone uses the same free keys, so "Free limit reached" will happen more often. The backup AIs help.
- **Don't paste sensitive personal data** (for example customer records). Gemini's free plan may use what people send to improve its models.
- **The PC must stay on and signed in.** B-AI starts when you sign in to Windows; if the PC is off or nobody is signed in, nobody can use B-AI.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the app on localhost:3000 |
| `npm test` | Run the unit tests |
| `npm run lint` | Check code style |
| `npm run build` | Production build |
| `npm run user:add -- [--admin] <username> "<Name>"` | Create an account and print its starting password |
| `npm run backup` | Save a copy of the database to `backups/` |
| `npm run office:start` / `office:stop` | Start (in the background, rebuilding if needed) or stop the fast version for the office |
| `npm run office:autostart` / `office:autostart:off` | Start B-AI at Windows sign-in, or stop doing that |

## Project layout

| Path | What it is |
|---|---|
| `app/api/chat/route.ts` | Backend: reads attached files, sends the chat to Gemini with its tools (web search, report, table math) and streams the answer back |
| `app/api/export/route.ts` | Turns a report into a .docx, .pdf or .xlsx download |
| `app/page.tsx` | The page: sidebar plus chat |
| `components/` | Chat screen, messages, attachments, report card and preview, code blocks, sources, suggestion chips, sidebar |
| `lib/` | Small tested helpers: suggestions, sources, chat storage, errors, config, system prompt, tools; `lib/files/` (reading uploads), `lib/report/` (outline, math, versions), `lib/export/` (Word/PDF/Excel renderers) |
| `docs/superpowers/` | Design and build plan |
