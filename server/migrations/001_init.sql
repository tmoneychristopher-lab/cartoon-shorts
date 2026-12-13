-- Users and sessions
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  display_name TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at INTEGER NOT NULL,
  disabled INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,            -- sha256 of the session token (token itself never stored)
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  ip TEXT, user_agent TEXT
);
CREATE INDEX sessions_user ON sessions(user_id);

-- Per-user provider credentials, encrypted at rest (AES-256-GCM)
CREATE TABLE api_keys (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,          -- e.g. openai, anthropic, ollama, elevenlabs, fish
  label TEXT,
  ciphertext BLOB NOT NULL, iv BLOB NOT NULL, tag BLOB NOT NULL,
  last4 TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE(user_id, provider, label)
);

-- Projects and their parts
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'short' CHECK (kind IN ('short','long')),
  target_seconds INTEGER,
  engine TEXT NOT NULL DEFAULT 'threejs',
  render_mode TEXT NOT NULL DEFAULT 'auto' CHECK (render_mode IN ('local','cloud','auto')),
  style_profile_id TEXT,
  data TEXT NOT NULL DEFAULT '{}',  -- JSON: story, script, cast, settings
  status TEXT NOT NULL DEFAULT 'draft',
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX projects_owner ON projects(owner_id);
CREATE TABLE project_members (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('viewer','editor')),
  PRIMARY KEY (project_id, user_id)
);
CREATE TABLE scenes (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL,
  data TEXT NOT NULL DEFAULT '{}',  -- JSON: description, shots, cast, camera, timing
  status TEXT NOT NULL DEFAULT 'planned',  -- planned|rendering|rendered|failed
  output_asset_id TEXT,
  updated_at INTEGER NOT NULL,
  UNIQUE(project_id, idx)
);
CREATE TABLE assets (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  kind TEXT NOT NULL,              -- audio|video|image|model|scene|other
  storage_key TEXT NOT NULL UNIQUE,
  mime TEXT NOT NULL, size_bytes INTEGER NOT NULL, sha256 TEXT NOT NULL,
  meta TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);

-- Render / processing workers (local Blender agents, cloud workers)
CREATE TABLE workers (
  id TEXT PRIMARY KEY,
  owner_id TEXT REFERENCES users(id) ON DELETE CASCADE,  -- NULL = shared cloud worker
  kind TEXT NOT NULL CHECK (kind IN ('local','cloud')),
  name TEXT NOT NULL,
  token_hash TEXT NOT NULL,        -- sha256 of the worker's secret
  capabilities TEXT NOT NULL DEFAULT '[]',  -- JSON list, e.g. ["blender:4.2","gpu","ffmpeg"]
  verified_at INTEGER,             -- set only after a real check-in with capability report
  last_seen_at INTEGER,
  created_at INTEGER NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0
);

-- Persistent job queue
CREATE TABLE jobs (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
  scene_id TEXT REFERENCES scenes(id) ON DELETE CASCADE,
  type TEXT NOT NULL,              -- e.g. render.blender, render.remotion, ffmpeg.concat, llm.script
  payload TEXT NOT NULL DEFAULT '{}',
  requires TEXT NOT NULL DEFAULT '[]',   -- capabilities the worker must have
  target TEXT NOT NULL DEFAULT 'auto' CHECK (target IN ('local','cloud','auto','server')),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','succeeded','failed','cancelled')),
  priority INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  run_after INTEGER NOT NULL,
  worker_id TEXT REFERENCES workers(id) ON DELETE SET NULL,
  lease_until INTEGER,
  progress REAL NOT NULL DEFAULT 0,
  checkpoint TEXT,                 -- JSON the worker saves so an interrupted job can resume
  result TEXT, error TEXT,
  cancel_requested INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX jobs_claim ON jobs(status, run_after, priority);
CREATE INDEX jobs_project ON jobs(project_id);
CREATE TABLE job_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  at INTEGER NOT NULL, kind TEXT NOT NULL, message TEXT
);

-- Style profiles (from channel analysis) and audit trail
CREATE TABLE style_profiles (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sources TEXT NOT NULL DEFAULT '[]',   -- what was actually analysed: metadata / uploaded footage
  profile TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);
CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL, user_id TEXT, worker_id TEXT,
  action TEXT NOT NULL, target TEXT, ip TEXT, detail TEXT
);
