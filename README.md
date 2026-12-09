# TriviYay

Host a trivia night from the browser. Players join with a short code. The host writes the questions, runs the timer, and reveals answers. Games can be traditional (fixed points) or wager-style.

## Run it locally

Node 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Create `.env.local` (it is gitignored):

```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
KEEPALIVE_SECRET=a_long_random_string
```

`NEXT_PUBLIC_SITE_URL` is the absolute origin used for join-link previews. In production set it to the real site, for example `https://your-site.netlify.app`. Without it, share images fall back to a placeholder host.

Restart `npm run dev` after changing `.env.local`.

## Database

New Supabase project: open the SQL editor and run [`supabase/schema.sql`](supabase/schema.sql) once.

That file is the current shape of the database. The `supabase-*.sql` files in the repo root are the incremental changes that were applied to the original project. Do not re-run those on a database that already has the tables. Policies in particular will error if they already exist.

Wager-mode columns (`game_type`, `wager_amounts`, `bonus_max_wager`, `round_number`, `is_bonus`, `wager_slot`, `player_round`, and `player_wager_slots`) are part of `supabase/schema.sql` because the app uses them. They were not checked in as their own migration.

A free Supabase project pauses after inactivity. `.github/workflows/keepalive.yml` pings `/api/keepalive` every three days. It needs GitHub Actions `SITE_URL` and `KEEPALIVE_SECRET`, and the same `KEEPALIVE_SECRET` in the host's environment.

## Routes

| Path | Who |
| --- | --- |
| `/` | Home |
| `/host` | Create a game |
| `/host/[code]` | Host controls |
| `/join` | Enter a code and name |
| `/play/[code]` | Player phone |
| `/game/[code]` | Room display (code, question, scores) |

Load-test helpers (`/api/simulate-*` and `dev/simulate-players.html`) respond only when `NODE_ENV` is not production. Open the HTML file directly while `npm run dev` is running; it is not served from the site.

Player and room-board requests do not receive the host password or the answer key. A question's answer is included only after the host reveals it, or after the game ends. The password itself is never sent back; the client only learns whether one is set. This stops casual lookups in the network tab. Database policies are still open, so this is not a lock against someone calling the host view of the game API on purpose.

## Deploy

Netlify, using `netlify.toml`. Set the same environment variables there, with `NEXT_PUBLIC_SITE_URL` pointing at the public URL. `npm run build` is the build command.
