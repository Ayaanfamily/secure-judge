# Secure Judge

IOI-style algorithmic online judge built with Next.js App Router, TypeScript, Tailwind CSS, Prisma, and PostgreSQL, styled with a warm editorial paper aesthetic (`#FAF9F5` / `#111111`, `0px` border radius, Newsreader + JetBrains Mono + Inter, `#00C843` full-score subtask cards).

## Features

- **JWT Auth**: HttpOnly cookie sessions (`jose` HS256) + `bcryptjs` password hashing with `CONTESTANT` and `ADMIN` roles. Public signup can be toggled via `ALLOW_REGISTRATION`.
- **Contestant Pages**:
  - `/login`, `/register`
  - `/settings` (self-service Change Password for all logged-in users)
  - `/contests` (live status badges & countdowns)
  - `/contests/[slug]` (live countdown / `UPCOMING` / `UPSOLVING`, problem table & scores)
  - `/contests/[slug]/score` (personal IOI max-per-subtask breakdown)
  - `/contests/[slug]/scoreboard` (live IOI standings with proper tie ranking)
  - `/contests/[slug]/problems/[id]` (embedded PDF statement from PostgreSQL `Bytes`, language selector, code editor, sample cases)
  - `/submissions`, `/submissions/[id]` (verdict hero score, metadata, `MAKE PUBLIC` toggle, `#00C843` subtask cards, numbered source viewer)
- **Admin Dashboard (`/admin` & `/admin/users`)**:
  - Overview metrics & active runner mode
  - Create / hide / publish / delete contests
  - Add / edit / delete problems with PDF uploads stored in PostgreSQL `Bytes` (served via `/api/problems/[id]/pdf`)
  - Subtask & test case builder
  - User role management (`CONTESTANT` ↔ `ADMIN`) + **Reset Password** control
  - All submissions archive with one-click **Rejudge**
- **Pluggable Runner**:
  - `RUNNER_MODE="judge0"` — sends base64-encoded submissions to OnlineCompiler.io, RapidAPI Judge0 CE, or a self-hosted Judge0 CE instance with polling and HTTP 429 exponential backoff retries.
  - `RUNNER_MODE="local"` — compiles & runs `g++` (C++17) and `python3` locally on macOS/Linux.
- **Search Engine Blocking**: `public/robots.txt` (`Disallow: /`) plus `X-Robots-Tag: noindex, nofollow, noarchive` header.

## Local Development

```bash
cp .env.example .env
# Fill in DATABASE_URL, DATABASE_URL_UNPOOLED, JWT_SECRET, RUNNER_MODE, and JUDGE0_* values
npm install
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```

## Deploy to Vercel + Neon + Judge0 CE (`judge.jainayaan.com`)

1. Push this repository to GitHub and import it into Vercel.
2. Create a PostgreSQL database in Neon and copy both the **pooled** (`DATABASE_URL`) and **direct** (`DATABASE_URL_UNPOOLED`) connection strings.
3. Add the required Environment Variables in Vercel (see `.env.example`).
4. Attach custom domain `judge.jainayaan.com` in **Vercel Settings → Domains** and add the `CNAME` record at your DNS provider.
5. Push schema & seed Neon once:
   ```bash
   npx prisma db push && npx tsx prisma/seed.ts
   ```
6. Redeploy on Vercel.
