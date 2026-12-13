// Job API for users, worker registration, and the authenticated worker protocol used by the local Blender agent and cloud workers.
import { z } from 'zod'; import { newId, randomToken, sha256 } from '../security.js'; import { requireUser, requireAdmin, needProject } from '../auth.js'; import { audit } from '../audit.js'; import { json } from '../db.js'; import { chooseTarget } from '../providers/registry.js';
const JOB_TYPES = { 'render.blender': ['blender'], 'render.blender.gpu': ['blender', 'gpu'], 'render.remotion': ['remotion'], 'ffmpeg.concat': ['ffmpeg'], 'ffmpeg.mux': ['ffmpeg'], 'render.threejs': ['threejs'], 'render.roblox': ['roblox'], 'llm.script': [], 'llm.scenes': [], 'tts.narration': [], 'video.generate': [] };
const pub = (j) => ({ id: j.id, type: j.type, status: j.status, target: j.target, progress: j.progress, attempts: j.attempts, maxAttempts: j.max_attempts, error: j.error, result: j.result, sceneId: j.scene_id, createdAt: j.created_at, updatedAt: j.updated_at });
export default async function (app) {
  const { db, queue } = app;
  // ---- users ----
  app.post('/api/projects/:id/jobs', { preHandler: requireUser }, async (req, reply) => { if (!needProject(db, req, reply, req.params.id, 'editor')) return;
    const b = z.object({ type: z.string(), payload: z.record(z.any()).default({}), sceneId: z.string().optional(), mode: z.enum(['local', 'cloud', 'auto', 'server']).optional(), priority: z.number().int().min(-10).max(10).default(0) }).safeParse(req.body);
    if (!b.success || !(b.data.type in JOB_TYPES)) return reply.code(400).send({ error: 'Unknown job type', types: Object.keys(JOB_TYPES) });
    if (b.data.sceneId && !db.prepare('SELECT 1 FROM scenes WHERE id=? AND project_id=?').get(b.data.sceneId, req.params.id)) return reply.code(400).send({ error: 'Scene not in this project' });
    const p = db.prepare('SELECT render_mode FROM projects WHERE id=?').get(req.params.id); const requires = JOB_TYPES[b.data.type];
    const mode = b.data.mode || (requires.length ? p.render_mode : 'server'); const pick = mode === 'server' ? { target: 'server', available: false } : chooseTarget(db, { mode, needs: requires });
    const id = queue.enqueue({ ownerId: req.user.id, projectId: req.params.id, sceneId: b.data.sceneId || null, type: b.data.type, payload: b.data.payload, requires, target: mode === 'auto' ? 'auto' : mode, priority: b.data.priority });
    audit(db, { userId: req.user.id, action: 'job.create', target: id, detail: { type: b.data.type, mode } });
    // the job is queued either way; we only say a worker is ready when one has actually checked in
    return reply.code(201).send({ job: pub(queue.get(id)), worker: mode === 'server' ? 'server' : pick.available ? `a verified ${pick.target} worker is online` : `no verified ${mode === 'auto' ? '' : mode + ' '}worker with ${requires.join(' + ') || 'this ability'} is online yet; the job will wait in the queue` }); });
  app.get('/api/projects/:id/jobs', { preHandler: requireUser }, async (req, reply) => { if (!needProject(db, req, reply, req.params.id)) return; return { jobs: db.prepare('SELECT * FROM jobs WHERE project_id=? ORDER BY created_at DESC LIMIT 200').all(req.params.id).map((j) => pub({ ...j, result: json(j.result) })) }; });
  const ownJob = (req, reply) => { const j = queue.get(req.params.id); if (!j || (j.owner_id !== req.user.id && !(j.project_id && needProject(db, req, { code: () => ({ send() {} }) }, j.project_id)))) { reply.code(404).send({ error: 'Job not found' }); return null; } return j; };
  app.get('/api/jobs/:id', { preHandler: requireUser }, async (req, reply) => { const j = ownJob(req, reply); if (!j) return; return { job: pub(j), events: queue.events(j.id) }; });
  app.post('/api/jobs/:id/cancel', { preHandler: requireUser }, async (req, reply) => { const j = ownJob(req, reply); if (!j) return; return { ok: queue.cancel(j.id) }; });
  app.post('/api/jobs/:id/retry', { preHandler: requireUser }, async (req, reply) => { const j = ownJob(req, reply); if (!j) return; return { ok: queue.retry(j.id) }; });
  // ---- worker registration (the secret is shown once) ----
  app.get('/api/workers', { preHandler: requireUser }, async (req) => ({ workers: db.prepare('SELECT id, kind, name, capabilities, verified_at, last_seen_at, revoked FROM workers WHERE id != \'server\' AND (owner_id=? OR (owner_id IS NULL AND ?)) ORDER BY created_at').all(req.user.id, req.user.role === 'admin' ? 1 : 0)
    .map((w) => ({ id: w.id, kind: w.kind, name: w.name, capabilities: json(w.capabilities, []), revoked: !!w.revoked, verified: !!w.verified_at, online: !!w.last_seen_at && w.last_seen_at > Date.now() - 90000, lastSeenAt: w.last_seen_at })) }));
  app.post('/api/workers', { preHandler: requireUser }, async (req, reply) => { const b = z.object({ name: z.string().min(1).max(60), kind: z.enum(['local', 'cloud']).default('local') }).safeParse(req.body); if (!b.success) return reply.code(400).send({ error: 'Invalid worker' });
    if (b.data.kind === 'cloud' && req.user.role !== 'admin') return reply.code(403).send({ error: 'Only an admin can add cloud workers' });
    const id = newId('wkr_'), secret = 'twk_' + randomToken(32); db.prepare('INSERT INTO workers (id,owner_id,kind,name,token_hash,created_at) VALUES (?,?,?,?,?,?)').run(id, b.data.kind === 'cloud' ? null : req.user.id, b.data.kind, b.data.name, sha256(secret), Date.now());
    audit(db, { userId: req.user.id, action: 'worker.create', target: id }); return reply.code(201).send({ worker: { id, kind: b.data.kind }, token: secret, note: 'Copy this token into the agent now. It will not be shown again.' }); });
  app.delete('/api/workers/:id', { preHandler: requireUser }, async (req, reply) => { const w = db.prepare('SELECT owner_id FROM workers WHERE id=?').get(req.params.id); if (!w || (w.owner_id !== req.user.id && !(w.owner_id === null && req.user.role === 'admin'))) return reply.code(404).send({ error: 'Not found' });
    db.prepare('UPDATE workers SET revoked=1 WHERE id=?').run(req.params.id); audit(db, { userId: req.user.id, action: 'worker.revoke', target: req.params.id }); return { ok: true }; });
  // ---- worker protocol: Authorization: Bearer <worker token> ----
  const worker = async (req, reply) => { const m = /^Bearer (twk_[A-Za-z0-9_-]+)$/.exec(req.headers.authorization || ''); const w = m && db.prepare('SELECT * FROM workers WHERE token_hash=? AND revoked=0').get(sha256(m[1]));
    if (!w) { audit(db, { action: 'worker.auth_failed', ip: req.ip }); return reply.code(401).send({ error: 'Bad worker token' }); }
    db.prepare('UPDATE workers SET last_seen_at=? WHERE id=?').run(Date.now(), w.id); req.worker = { id: w.id, kind: w.kind, ownerId: w.owner_id, capabilities: json(w.capabilities, []), verified: !!w.verified_at }; };
  const wopts = { preHandler: worker, config: { rateLimit: { max: 600, timeWindow: '1 minute' } } };
  app.post('/api/worker/checkin', wopts, async (req, reply) => { const b = z.object({ capabilities: z.array(z.string().max(60)).max(50), version: z.string().max(40).optional(), info: z.record(z.any()).optional() }).safeParse(req.body); if (!b.success) return reply.code(400).send({ error: 'Invalid check-in' });
    db.prepare('UPDATE workers SET capabilities=?, verified_at=?, last_seen_at=? WHERE id=?').run(JSON.stringify(b.data.capabilities), Date.now(), Date.now(), req.worker.id);
    audit(db, { workerId: req.worker.id, action: 'worker.checkin', detail: { caps: b.data.capabilities, version: b.data.version } }); return { ok: true, workerId: req.worker.id, pollSeconds: 5 }; });
  const needVerified = (req, reply) => { if (!req.worker.verified) { reply.code(409).send({ error: 'Check in first' }); return false; } return true; };
  app.post('/api/worker/claim', wopts, async (req, reply) => { if (!needVerified(req, reply)) return; const j = queue.claim(req.worker); if (!j) return reply.code(204).send(); return { job: { id: j.id, type: j.type, payload: j.payload, checkpoint: j.checkpoint, attempt: j.attempts, projectId: j.project_id, sceneId: j.scene_id } }; });
  const mine = (req, reply) => { const j = queue.get(req.params.id); if (!j || j.worker_id !== req.worker.id) { reply.code(404).send({ error: 'Not your job' }); return null; } return j; };
  app.post('/api/worker/jobs/:id/heartbeat', wopts, async (req, reply) => { const b = req.body || {}; const r = queue.heartbeat(req.params.id, req.worker.id, { progress: typeof b.progress === 'number' ? Math.max(0, Math.min(1, b.progress)) : undefined, checkpoint: b.checkpoint, message: b.message }); if (!r.ok) return reply.code(409).send(r); return r; });
  app.post('/api/worker/jobs/:id/complete', wopts, async (req, reply) => { const j = mine(req, reply); if (!j) return; const ok = queue.complete(j.id, req.worker.id, req.body?.result || {});
    if (ok && j.scene_id) db.prepare("UPDATE scenes SET status='rendered', output_asset_id=COALESCE(?, output_asset_id), updated_at=? WHERE id=?").run(req.body?.result?.assetId || null, Date.now(), j.scene_id); return { ok }; });
  app.post('/api/worker/jobs/:id/fail', wopts, async (req, reply) => { const j = mine(req, reply); if (!j) return; const ok = queue.fail(j.id, req.worker.id, req.body?.error || 'unknown error', { retryable: req.body?.retryable !== false });
    if (j.scene_id && queue.get(j.id).status === 'failed') db.prepare("UPDATE scenes SET status='failed', updated_at=? WHERE id=?").run(Date.now(), j.scene_id); return { ok }; });
  // worker uploads its output (raw body, e.g. video/mp4); content is type-checked
  app.addContentTypeParser(['video/mp4', 'video/webm', 'image/png', 'model/gltf-binary', 'application/octet-stream'], (req, payload, done) => done(null, payload));
  app.put('/api/worker/jobs/:id/output', wopts, async (req, reply) => { const j = mine(req, reply); if (!j) return; const { sniffMime } = await import('../storage.js'); const id = newId('ast_'), key = `${j.owner_id}/${j.project_id || 'misc'}/${id}`;
    const head = []; let n = 0; const tee = async function* (s) { for await (const c of s) { if (n < 64) { head.push(c); n += c.length; } yield c; } };
    let r; try { r = await app.storage.put(key, tee(req.body), { maxBytes: app.cfg.maxUploadMb * 1048576 * 4 }); } catch (e) { return reply.code(e.code === 'too_large' ? 413 : 400).send({ error: e.message }); }
    const mime = sniffMime(Buffer.concat(head)); if (!mime) { await app.storage.remove(key); return reply.code(415).send({ error: 'Unsupported output type' }); }
    db.prepare('INSERT INTO assets (id,owner_id,project_id,kind,storage_key,mime,size_bytes,sha256,meta,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)').run(id, j.owner_id, j.project_id, mime.split('/')[0] === 'model' ? 'model' : mime.split('/')[0], key, mime, r.size, r.sha256, JSON.stringify({ job: j.id }), Date.now());
    return reply.code(201).send({ assetId: id, size: r.size, sha256: r.sha256 }); });
}
