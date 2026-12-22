# B-AI: Users and Chat History — Design

Date: 2026-12-22
Status: draft, waiting for approval

## Why

B-AI is used by one person today. Chats live in the browser's localStorage (`lib/chat-store.ts`, key `ai-assistant:chats`), so they belong to one browser on one PC, and there are no accounts.

The goal is to let **co-workers at Bohol Water** use B-AI. Each person signs in with their own account and sees only their own chat history, from any PC on the office network.

## Goals

- Each co-worker has their own account: a username and a password.
- **The admin (the owner) creates every account.** There is no self sign-up.
- Every chat and message is saved in a database on the office PC, under the user who wrote it.
- After signing in, a user sees their own chat list and can open, continue and delete their chats, from any office PC.
- B-AI runs on one office PC and co-workers reach it in a browser over the office network.
- It stays free: no paid services, and no new outside service.

## Non-goals (for now)

- Running online or from outside the office network.
- Self sign-up, email, "forgot password" emails. Instead, the admin resets passwords.
- Sharing chats between users, team folders.
- Admins reading other users' chats. **The admin manages accounts only and cannot open anyone's chats** in the app.
- Saving uploaded file contents. As today, only the file chip (name and type) is kept; the AI's answer and reports are saved.
- Per-user AI usage limits.

## Anti-goals (would make this a failure even if it works)

- One user can see, open, change or delete another user's chats.
- Someone on the office network can use B-AI (and its AI keys) without signing in.
- Passwords stored in readable form, or printed in logs.
- The database file committed to git.
- A change that loses the chats already saved in the owner's browser.

## Constraints

- Free only. Stack stays as it is: Next.js 16.5.3 (App Router, Cache Components on), React 19, AI SDK 7, Node 26, Windows.
- Read `node_modules/next/dist/docs/` before writing Next code. Relevant pages: `app/guides/authentication-with-cache-components.md`, `app/guides/authentication.md`, `app/api-reference/file-conventions/proxy.md`, `app/guides/self-hosting.md`.
- With Cache Components, reading `cookies()` outside a `<Suspense>` boundary is a build error, and plain `use cache` cannot read cookies.
- No new outside service. Prefer Node's built-ins over new packages.

## Approaches considered

1. **Office PC + SQLite + accounts made by the admin (chosen).** One database file on the PC that runs B-AI. It's free, the data stays in the office, and it works without internet for history and login (the AI itself still needs internet). The trade-offs: that PC must stay on, and B-AI only works on the office network.
2. **Online: Vercel + a hosted database (for example Supabase or a Marketplace Postgres) + a login service.** Works from anywhere, but Vercel's free plan is for non-commercial use (a staff tool likely needs ~$20/month), work chats would be stored on outside servers (office IT may need to approve), and free hosted databases pause when unused.
3. **Office PC + Supabase as the database.** Rejected: data leaves the office, history and login break when the internet is down, and free Supabase projects pause after about a week without use.

The owner picked approach 1, with SQLite, and with the admin creating the accounts.

## Decided by the owner

- Runs on an office PC, reached over the office network.
- Database: SQLite.
- Accounts are created by the admin; no self sign-up.

## The design

### Database

- **Engine:** Node's built-in `node:sqlite` (`DatabaseSync`; SQLite 3.54 on this machine's Node 26). No new package.
- **File:** `data/b-ai.db`, created on first start. The path can be changed with the `DATABASE_PATH` env var. `data/` is added to `.gitignore`.
- Turn on WAL mode and foreign keys when opening.
- The schema is created by the app on start (`CREATE TABLE IF NOT EXISTS`), with a `schema_version` value so later changes can be applied in order.

Tables:

| Table | Columns |
|---|---|
| `users` | `id` (text, uuid), `username` (unique, stored lower-case), `display_name`, `password_hash`, `role` (`admin` or `user`), `must_change_password` (0/1), `disabled` (0/1), `created_at`, `updated_at` |
| `sessions` | `id` (hash of the session token), `user_id` → users, `created_at`, `expires_at` |
| `chats` | `id` (text, uuid, made in the browser as today), `user_id` → users, `title`, `created_at`, `updated_at` |
| `messages` | `id` (the AI SDK message id), `chat_id` → chats (delete cascades), `position` (order in the chat), `role`, `parts` (JSON text of the message parts), `metadata` (JSON text, for example `{backup: "OpenRouter"}`), `created_at` |

Index `chats(user_id, updated_at)` and `messages(chat_id, position)`.

Times are stored as Unix milliseconds, like `updatedAt` today.

### Passwords and sessions

- Passwords are hashed with Node's built-in `crypto.scrypt` with a random salt per user, and checked with `timingSafeEqual`. No new package.
- Rule: at least 8 characters.
- Signing in creates a random 32-byte token. The browser keeps it in an `httpOnly`, `SameSite=Lax` cookie (`b-ai-session`); the database stores only its SHA-256 hash. A session lasts 30 days.
- The cookie is not marked `Secure`, because the office network uses plain `http://`. (Known limit, see Risks.)
- Signing out deletes the session. Disabling a user or resetting their password deletes all their sessions.
- After 5 wrong passwords for one username, that username is blocked from signing in for 15 minutes. Kept in memory; a restart clears it.
- When `must_change_password` is set (new account, or after a reset), the user is sent to a "choose a new password" page before anything else.

### Who can reach what

- `proxy.ts` (Next 16's replacement for middleware) sends any request without a session cookie to `/login`, except `/login` itself and static files. This is only a fast first check.
- **Every API route and every server action checks the session itself** against the database. That includes `/api/chat` and `/api/export`, so the AI keys can't be used without signing in. Not signed in → 401.
- Every chat read, save and delete is filtered by the signed-in user's id. A chat id that belongs to someone else behaves exactly like one that doesn't exist (404).
- Admin pages and admin actions also check `role = admin`.

### Saving chats

The chat screen works as it does now; only where chats are saved changes.

- `lib/chat-store.ts` (localStorage) is replaced by server calls with the same jobs: list chats, load a chat, save a chat, delete a chat.
- When a reply finishes, the browser sends the whole chat (id, messages with file data already stripped by `stripFilesForStorage`) to the server, as `save()` does today. The server sets the title with `titleFrom`, then replaces that chat's messages in one transaction. If the chat id is new, it's created for this user. If the id belongs to another user, the save is refused.
- Size cap for one save: 5 MB. Larger is refused with a clear message.
- The sidebar list comes from the server, newest first.

### Chats already saved in the owner's browser

After signing in, if this browser still has chats under `ai-assistant:chats`, the sidebar shows a one-time offer: "Move N chats saved in this browser into your account". Accepting uploads them through the same save path, then clears the local key. Dismissing hides the offer for that browser. Nothing is deleted from the browser unless the upload succeeded.

### Screens

```
/login                       /change-password
┌──────────────────────┐     ┌────────────────────────────┐
│  B-AI                │     │ Choose a new password      │
│  Username [________] │     │ New password     [______]  │
│  Password [________] │     │ Type it again    [______]  │
│  [ Sign in ]         │     │ [ Save ]                   │
└──────────────────────┘     └────────────────────────────┘

Main screen (as today, plus the user's name and Sign out under the sidebar)

/admin  (admins only)
┌──────────────────────────────────────────────────────────────┐
│ Accounts                                     [ + Add person ] │
│ Name          Username   Role   Status                        │
│ Maria Santos  maria      user   Active   [Reset password]     │
│                                          [Disable]            │
│ Troy          troy       admin  Active                        │
└──────────────────────────────────────────────────────────────┘
```

- **Add person:** name, username, role. B-AI makes a random starting password and shows it **once** so the admin can give it to the person. They must change it on first sign-in.
- **Reset password:** makes a new starting password, shown once, and signs that person out everywhere.
- **Make admin / Make user:** changes a person's role.
- **Disable / Enable:** a disabled person can't sign in; their chats stay. There is no delete in the app.
- An admin can't disable themselves or remove their own admin role, so there is always at least one active admin.

### Making the first admin

A command on the office PC: `npm run user:add -- --admin <username> "<Display Name>"`. It creates the account and prints a starting password once. It refuses if that username already exists. The same command without `--admin` makes a regular user.

### Running it for the office

Written up in the README:

- `npm run build`, then `npm start -- -H 0.0.0.0 -p 3000` on the office PC.
- Allow port 3000 in Windows Firewall (private network only).
- Give the PC a fixed address on the office network, and share `http://<that address>:3000` with co-workers.
- Optional: start B-AI when the PC starts (Windows Task Scheduler).
- **Backup:** `npm run backup` writes a safe copy (`VACUUM INTO`) to `backups/b-ai-YYYY-MM-DD.db` (gitignored). The README recommends copying that file to a USB drive or shared folder regularly.

### Tests

- Database layer against an in-memory database: users, sessions (expiry, deletion on disable/reset), chats (ownership: user B can't load, save over or delete user A's chat), message order, cascade delete.
- Passwords: hash and verify; a wrong password fails; the hash is not the password.
- Sign-in: wrong password, disabled user, lock after 5 tries, must-change-password flow.
- Routes: `/api/chat`, `/api/export` and the chat routes return 401 without a session.
- Admin actions refused for a non-admin; an admin can't disable themselves.
- Browser check (end to end): admin makes a user → user signs in with the starting password → must change it → chats → reloads on another browser profile and sees the same history → a second user sees none of it.

## Risks and known limits

- **Plain http on the office network.** Passwords and the session cookie travel unencrypted on the office network. That's acceptable for a trial on a trusted network. HTTPS on the LAN is a possible later step.
- **One shared set of free AI keys.** Several people use up Gemini's free daily limit faster. The backup AIs help, but "limit reached" will happen more.
- **Gemini's free plan may use what people send to train models.** Co-workers should be told not to paste sensitive personal data (for example customer records) until this is cleared with the office.
- **The PC must stay on.** If it's off, nobody can use B-AI.
- **A lost database file means lost history.** Regular backups protect against this.

## Left to the builder

- Exact file layout (suggested: `lib/db/` for the database, `lib/auth/` for passwords and sessions, `app/login`, `app/change-password`, `app/admin`, `app/api/chats`).
- Server actions vs route handlers for each call.
- Exact UI styling, matching the current look.
- Messages for each error, in plain language.
