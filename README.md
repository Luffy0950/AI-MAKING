# B-AI

B-AI is a personal AI assistant that runs on your own computer. Ask it anything and it answers. When facts matter, it searches the web (Tavily) and shows numbered sources you can click. Each answer ends with 2–3 follow-up suggestions, and your past chats are saved in the sidebar.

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
4. **Install the packages:**

   ```
   npm install
   ```

## Run

```
npm run dev
```

Open <http://localhost:3000>.

## Things to know

- **Free-tier limits:** Gemini's free tier allows only a limited number of requests per minute and per day. If you see "Free limit reached, try again in a minute.", wait and press **Retry**.
- **Privacy:** on the free tier, Google may use what you send to improve its products. Don't paste confidential or sensitive data.
- **Switching models:** change the one line in `lib/config.ts`.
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
| `app/api/chat/route.ts` | Backend: sends the chat to Gemini with Google Search turned on and streams the answer back |
| `app/page.tsx` | The page: sidebar plus chat |
| `components/` | Chat screen, messages, code blocks, sources, suggestion chips, sidebar |
| `lib/` | Small tested helpers: suggestions parser, sources, chat storage, error messages, model config, system prompt |
| `docs/superpowers/` | Design and build plan |
