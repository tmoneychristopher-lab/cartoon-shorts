# Cutline: AI video production studio

Working name; change it in `src/lib/brand.ts`.

## Status: Stage 1 (foundation) complete

| Area | State |
|---|---|
| Email/password accounts (Argon2id, hashed DB sessions, httpOnly cookies) | Working |
| Dashboard: stats, quick-start modes, recent projects | Working |
| Projects: create, open, edit settings, rename, duplicate, delete, search, filter | Working, persisted in Postgres |
| Media library: streaming upload (up to 4 GB), real ffprobe metadata, video posters, preview/playback with seeking, categories, tags, attach to project, download, delete | Working, files on server storage |
| Brand profiles: all 12 fields, create/edit/delete, link to projects | Working |
| Integrations page: shows each provider as connected only if its key exists on the server | Working (no keys set yet) |
| Usage and Generation history: read real `usage_events` / `jobs` rows | Working; empty until Stages 2 and 4 write to them |
| Video editor, Voice Studio, Thumbnail Studio, Video Director | Not built; shown disabled with their stage |

## Run it

Requires Node 20+, PostgreSQL 14+ (or a Supabase project), and FFmpeg/ffprobe on the PATH.

```bash
npm install
cp .env.example .env.local        # set DATABASE_URL and any provider keys
npm run db:migrate
npm run build && npm start         # or: npm run dev
```

Open http://localhost:3000 and create an account.

**Storage:** with no Supabase settings, files go to `STORAGE_DIR` on local disk. Set `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` to use Supabase Storage instead; the private bucket is created automatically at startup. Supabase's free plan limits each file to 50 MB.

## Free deployment (Render + Supabase)

1. Create a free Supabase project. Copy the **Session pooler** connection string (Connect button), the **Project URL**, and the **secret/service_role key**.
2. On Render: **New > Blueprint**, pick this repo and branch, and paste those three values when asked.
3. Wait for the build, then open the `onrender.com` URL. The free server sleeps after 15 idle minutes; the next visit takes about a minute to wake it.

## Architecture

- `src/db/schema.ts`: Postgres schema (users, sessions, projects, media_assets, brand_profiles, jobs, usage_events). `projects.timeline` will hold the single timeline document that the editor, AI agent and renderer all share.
- `src/lib/providers.ts`: provider registry. Each AI service is an independent adapter; keys are read only on the server.
- `src/lib/storage.ts`: storage driver interface.
- `src/lib/probe.ts`: ffprobe and ffmpeg helpers.
- `drizzle/`: SQL migrations.

## Tests

`tests/e2e_stage1.py` drives the real app in Chromium (Playwright) against a running server. It covers 39 checks, including cross-account data isolation, HTTP range seeking and corrupt-upload rejection.

```bash
pip install playwright && playwright install chromium
python tests/e2e_stage1.py
```
