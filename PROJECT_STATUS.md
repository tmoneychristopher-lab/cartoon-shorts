# Taowak AI Studio — project status

_Last updated: 13 Dec 2026, session 1 (Phases 1–4 done, Phase 5 mostly done, AI video provider added)._

**The old browser-only video website is no longer part of this project.** It is kept only in the backup and on the separate `gh-pages` branch. The new app in `app/` talks only to this backend.

## Phase 1 — inspection of the existing project (done)

What existed before this session:

| Part | Actual state |
|---|---|
| Frontend | Static site, no framework, no build step: plain ES modules (`web/js/*.js`), HTML, CSS. |
| Backend | **None.** No server, database, accounts or package.json. |
| 3D engine | three.js r160 (vendored) with five worlds (Egypt, Japan, pirate ship, road, castle), billboarded 2D "card" characters drawn on canvas (`toon.js`), post-processing. Runs in the browser. |
| Working features | Script → character creator (new looks, avoids reused ones) → voice upload → word sync (Whisper in-browser, or quick sync) → auto scene plan → storyboard → MP4/WebM export with WebCodecs, captions, music ducking, synthesized SFX, loudness normalisation. |
| Integrations | Hosted copy on claude.ai uses Claude-only features (file save, "send to Claude"). The self-hosted copy in `web/` does not need Claude. |
| Broken / weak | Export speed depends on the device. Characters are 2D cards, not rigged 3D models (no GLB). No server-side rendering. No accounts. Remotion, Blender, Roblox, 2D engine: absent. |
| Deployment | Only as static files (GitHub Pages or the Claude link). |
| Environment variables | None existed. |
| Master specification | The "full master specification" mentioned in the instructions was **not received** in this conversation; work follows the implementation instructions only. |

Backup: `backups/taowak-studio-backup-20261213.tgz` (web app, hosted copy, original video projects). The working web app is kept unchanged in `web/`.

## Phase 2 — architecture, database, backend foundations (done)

`server/` — Node 20+, Fastify 5, SQLite (better-sqlite3, WAL mode). Can move to Postgres later; the SQL is standard.

- **Database** (`migrations/001_init.sql`): users, sessions, encrypted api_keys, projects, project_members, scenes, assets, workers, jobs, job_events, style_profiles, audit_log. Migrations are applied once each.
- **Security primitives** (`src/security.js`): scrypt password hashing, AES-256-GCM encryption for users' API keys (bound to user+provider), HMAC-signed expiring media URLs, random tokens. MASTER_KEY comes from the environment and is required in production.
- **Storage** (`src/storage.js`): local disk driver with streaming writes, size limits, sha256, path-traversal protection, file-type sniffing. S3/cloud driver is a declared slot (Phase 7).
- **Job queue** (`src/queue.js`): persistent, atomic claim with leases, capability matching (e.g. `blender`, `gpu`), LOCAL/CLOUD/AUTO targets, local agents only take their owner's jobs, progress + checkpoint heartbeats, retry with exponential backoff, cancellation, automatic requeue of jobs from vanished workers (resume from checkpoint), manual retry, event log.
- **Engine and AI provider registry** (`src/providers/registry.js`): Three.js, FFmpeg, Blender local, Blender cloud, Remotion, 2D, Roblox. Each reports a status from a real check. AUTOMATIC mode only chooses verified, online workers. AI providers: OpenAI-compatible, Anthropic, Ollama (local), ElevenLabs, Fish, own recording.
- **HTTP**: `/api/health`, `/api/engines`, `/media/*` (signed links, byte-range for video), the web app served from `/`, rate limiting, security headers, audit-log helper.

## Phase 3 — accounts and project management (done)
- Register / log in / log out / "me". The first account becomes admin; `ALLOW_SIGNUP=false` closes sign-up afterwards.
- Sessions: random token in an httpOnly, SameSite=Lax cookie (Secure in production); only its sha256 is stored. Double-submit CSRF token required on every state-changing request.
- Login and sign-up limited to 10 per minute per IP; failed logins are audited.
- Projects: create, list, read, update, delete; owner / editor / viewer permissions; share by email.
- Scenes: saved per project; when the scene list is saved again, only changed scenes are reset to "planned", so finished scenes are not re-rendered.
- Uploads (voice, music, models, video): size limit, real file-type check by content, sha256, playback through signed expiring links.
- API keys per user and provider (OpenAI-compatible incl. custom base URL, Anthropic, Ollama, ElevenLabs, Fish): encrypted, only the last 4 characters shown.

## Phase 4 — job queue API, workers, provider interfaces (done)
- Job API: create (render.blender, render.blender.gpu, render.remotion, ffmpeg.concat/mux, render.threejs, render.roblox, llm.script, llm.scenes, tts.narration), list, status with event log, cancel, retry. LOCAL / CLOUD / AUTOMATIC from the project or per job. The reply says honestly whether a verified worker is online.
- Workers: a user registers a local agent (token shown once, stored hashed); only an admin adds cloud workers; revoke.
- Worker protocol (Bearer token): check-in with capabilities (marks the worker verified), claim, heartbeat with progress / checkpoint / log, upload output (type-checked), complete, fail (with retry), cancel signal through the heartbeat. Blender shows "ready" only after a real agent check-in.
- Language models: interchangeable adapters for OpenAI-compatible APIs, Anthropic and Ollama (local). Keys are decrypted on the server only. `/api/ai/test` makes a tiny real call to confirm a key works.

## New app (`app/`) — replaces the old website
- Login / create account.
- Studio home built from the requested design: TAOWAK AI STUDIO, four tiles (2D Animation, 3D Animation, Roblox Studio, AI Video) each showing its real engine status, "Create a new project" (title, story, 16:9 / 9:16, 720p / 1080p / 4K, 30 s to 20 min or custom).
- Project page: story, AI script + scene writing, character list, Three.js 3D preview, scenes with camera preview and "Make AI video shot", file uploads, job list with progress / cancel / retry (auto-refresh).
- Settings: AI provider keys with Test button, render-computer connection tokens, engine status.

## Phase 5 — Three.js preview (mostly done)
- Real three.js scene (PBR lighting, shadows, orbit controls) served from the app's own server.
- Loads uploaded GLB characters keeping materials, textures, skeleton and animation clips; plays the first clip; validation report (meshes, rigged meshes, bones, materials, textures, clips, problems).
- Camera moves per scene type (wide, medium, close, low, high, orbit).
- Built-in stand-in character with idle animation when no GLB is uploaded.
- Still to do: timeline playback of a whole scene list, several characters per scene, saving camera/blocking edits.

## Built-in server worker (new)
- Runs jobs that need no Blender: `llm.script` (writes script + characters + scenes with the user's own language model, following the channel rules: starts with "If", "You see" about a quarter in, hero / trick / mocker / twist / payoff) and `video.generate`.
- AI video providers: Replicate and fal.ai (each hosts Kling, Wan, Veo, Luma, Seedance and more; model is a setting). Polls the provider, downloads the clip, checks it is a real video, stores it and attaches it to the scene.

## Test results (actual, `cd server && npm test`)

23 of 23 passing:
database migrations · password hashing · API-key encryption + tamper detection · signed URLs · storage limits + traversal · upload type sniffing · queue capability/target/owner matching · progress + checkpoint · retries/backoff/final failure · cancellation · resume after a vanished worker · AUTOMATIC worker choice · server health/engines/static/signed media with Range · accounts · CSRF + rate limit + hashed sessions · project permissions/sharing/scenes · uploads (accept real audio, reject fake and oversize) · encrypted API keys · OpenAI-compatible call through the server (against a local mock; no real provider key was available) · full worker protocol (register, check-in, claim, progress, output upload, complete, cancel, bad/revoked token) · AI script job end to end (mock model) · AI video job end to end with polling, download and storage (mock Replicate) · missing key fails clearly; server worker never takes Blender jobs.

Browser test (headless Chrome, phone size): sign up → studio home → create project → 3D preview renders → GLB with a rig and a "wave" clip uploaded, validated (1 rigged mesh, 2 bones, 1 clip) and animating → settings → connection token. Real-provider tests are pending until you add real keys.

Live engine check on this machine: three.js ready (browser), ffmpeg ready, Blender local unavailable (no agent), Blender cloud unavailable (no worker), Remotion / 2D / Roblox not implemented.

## Working features
- Everything in the existing web app (browser pipeline, see Phase 1).
- Backend: database, accounts, projects, uploads, API keys, job queue, worker protocol, AI provider adapters — tested.

## Not done yet (phases 5–15)
5 three.js preview of GLB characters · 6 Windows Blender agent · 7 cloud Blender worker + S3 storage · 8 Remotion + FFmpeg production · 9 first 20–30 s end-to-end demo · 10 2D engine · 11 Roblox · 12 advanced 3D · 13 channel analysis · 14 long-form · 15 hardening and deployment.

## Failed tests
None.

## Credentials you will need later (none needed yet)
- `MASTER_KEY` (you create it; see `server/.env.example`).
- At least one language model: an OpenAI-compatible key, an Anthropic API key, or a local Ollama install.
- Optional voice: ElevenLabs or Fish Audio key (or upload your own recording).
- Phase 7: a cloud host with Blender workers (e.g. a GPU VM provider) and S3-compatible storage credentials.
- Phase 6: a Windows PC with Blender 4.x installed.

## Install and run
```
cd server
npm install
npm test
npm start          # http://127.0.0.1:8080 (development creates a local key in data/)
```
Production: set the variables from `server/.env.example`, run `npm start` behind HTTPS.

## Next implementation task
Phase 6: Windows local Blender agent — detects Blender, checks in with its version, claims render jobs, runs approved Blender Python scripts in background mode, reports progress, uploads output, supports cancel and resume; plus the Blender scene script that turns a scene (characters as GLB, camera, timing) into frames.
