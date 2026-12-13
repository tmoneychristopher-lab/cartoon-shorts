// Runtime configuration from environment variables. Secrets never have defaults in production.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const env = process.env;
export function loadConfig(over = {}) {
  const prod = (over.nodeEnv ?? env.NODE_ENV) === 'production';
  const dataDir = path.resolve(over.dataDir ?? env.DATA_DIR ?? './data'); fs.mkdirSync(dataDir, { recursive: true });
  let masterKey = over.masterKey ?? env.MASTER_KEY; // 32 bytes, base64 — encrypts API keys and signs media URLs
  if (!masterKey) {
    if (prod) throw new Error('MASTER_KEY is required in production (32 random bytes, base64).');
    const f = path.join(dataDir, '.dev-master-key'); if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('base64'), { mode: 0o600 }); masterKey = fs.readFileSync(f, 'utf8').trim();
  }
  let key = Buffer.from(masterKey, 'base64'); if (key.length !== 32) { if (masterKey.length < 32) throw new Error('MASTER_KEY must be 32 random bytes (base64) or a random string of at least 32 characters.'); key = crypto.createHash('sha256').update(masterKey).digest(); }
  return {
    prod, port: +(over.port ?? env.PORT ?? 8080), host: over.host ?? env.HOST ?? '127.0.0.1', dataDir,
    dbFile: over.dbFile ?? env.DB_FILE ?? path.join(dataDir, 'taowak.db'),
    storageDir: over.storageDir ?? env.STORAGE_DIR ?? path.join(dataDir, 'storage'),
    webDir: path.resolve(over.webDir ?? env.WEB_DIR ?? path.join(path.dirname(new URL(import.meta.url).pathname), '../../app')),
    runServerWorker: (over.runServerWorker ?? env.RUN_SERVER_WORKER ?? 'true') !== false && (over.runServerWorker ?? env.RUN_SERVER_WORKER ?? 'true') !== 'false', runnerPollMs: +(over.runnerPollMs ?? env.RUNNER_POLL_MS ?? 2000),
    publicUrl: over.publicUrl ?? env.PUBLIC_URL ?? '',
    masterKey: key,
    maxUploadMb: +(over.maxUploadMb ?? env.MAX_UPLOAD_MB ?? 500),
    sessionDays: +(over.sessionDays ?? env.SESSION_DAYS ?? 14),
    jobLeaseSeconds: +(over.jobLeaseSeconds ?? env.JOB_LEASE_SECONDS ?? 120),
    rateLimitPerMin: +(over.rateLimitPerMin ?? env.RATE_LIMIT_PER_MIN ?? 300),
    allowSignup: (over.allowSignup ?? env.ALLOW_SIGNUP ?? 'true') !== 'false',
    ffmpegPath: over.ffmpegPath ?? env.FFMPEG_PATH ?? 'ffmpeg',
  };
}
