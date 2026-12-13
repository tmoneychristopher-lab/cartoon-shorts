// Persistent job queue on SQLite: atomic claim with a lease, heartbeats with progress + checkpoint (for resume),
// retries with exponential backoff, cancellation, and recovery of jobs whose worker vanished.
import { newId } from './security.js'; import { now, json } from './db.js';
export class JobQueue {
  constructor(db, { leaseMs = 120000 } = {}) { this.db = db; this.leaseMs = leaseMs; }
  event(jobId, kind, message = null) { this.db.prepare('INSERT INTO job_events (job_id, at, kind, message) VALUES (?,?,?,?)').run(jobId, now(), kind, message); }
  enqueue({ ownerId, type, payload = {}, projectId = null, sceneId = null, requires = [], target = 'auto', priority = 0, maxAttempts = 3, runAfter = now() }) {
    const id = newId('job_'); const t = now();
    this.db.prepare(`INSERT INTO jobs (id, owner_id, project_id, scene_id, type, payload, requires, target, priority, max_attempts, run_after, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(id, ownerId, projectId, sceneId, type, JSON.stringify(payload), JSON.stringify(requires), target, priority, maxAttempts, runAfter, t, t);
    this.event(id, 'queued'); return id; }
  get(id) { const j = this.db.prepare('SELECT * FROM jobs WHERE id = ?').get(id); if (!j) return null; return { ...j, payload: json(j.payload, {}), requires: json(j.requires, []), checkpoint: json(j.checkpoint), result: json(j.result) }; }
  // A worker asks for work. Only jobs whose requirements it meets, whose target matches its kind, and (for local agents) that belong to its owner.
  claim(worker) { const caps = new Set(worker.capabilities || []); const t = now();
    return this.db.transaction(() => { this.recoverExpired();
      const rows = this.db.prepare(`SELECT * FROM jobs WHERE status = 'queued' AND run_after <= ? AND cancel_requested = 0 AND (target = 'auto' OR target = ?) ORDER BY priority DESC, created_at ASC LIMIT 50`).all(t, worker.kind);
      for (const r of rows) { if (worker.kind === 'local' && worker.ownerId && r.owner_id !== worker.ownerId) continue; const req = json(r.requires, []);
        if (!req.every((c) => caps.has(c) || [...caps].some((h) => h.startsWith(c + ':')))) continue;
        const ok = this.db.prepare(`UPDATE jobs SET status='running', worker_id=?, lease_until=?, attempts=attempts+1, updated_at=? WHERE id=? AND status='queued'`).run(worker.id, t + this.leaseMs, t, r.id);
        if (ok.changes) { this.event(r.id, 'claimed', worker.id); return this.get(r.id); } }
      return null; })(); }
  heartbeat(jobId, workerId, { progress, checkpoint, message } = {}) { const j = this.get(jobId); if (!j || j.worker_id !== workerId || j.status !== 'running') return { ok: false, cancel: true };
    this.db.prepare(`UPDATE jobs SET lease_until=?, progress=COALESCE(?, progress), checkpoint=COALESCE(?, checkpoint), updated_at=? WHERE id=?`).run(now() + this.leaseMs, progress ?? null, checkpoint === undefined ? null : JSON.stringify(checkpoint), now(), jobId);
    if (message) this.event(jobId, 'log', String(message).slice(0, 2000)); return { ok: true, cancel: !!j.cancel_requested }; }
  complete(jobId, workerId, result = {}) { const r = this.db.prepare(`UPDATE jobs SET status='succeeded', progress=1, result=?, lease_until=NULL, updated_at=? WHERE id=? AND worker_id=? AND status='running'`).run(JSON.stringify(result), now(), jobId, workerId);
    if (r.changes) this.event(jobId, 'succeeded'); return !!r.changes; }
  fail(jobId, workerId, error, { retryable = true } = {}) { const j = this.get(jobId); if (!j || j.worker_id !== workerId || j.status !== 'running') return false; const msg = String(error).slice(0, 4000);
    if (j.cancel_requested) { this.db.prepare(`UPDATE jobs SET status='cancelled', error=?, lease_until=NULL, updated_at=? WHERE id=?`).run(msg, now(), jobId); this.event(jobId, 'cancelled'); return true; }
    if (retryable && j.attempts < j.max_attempts) { const delay = Math.min(15 * 60000, 2000 * 2 ** (j.attempts - 1));
      this.db.prepare(`UPDATE jobs SET status='queued', worker_id=NULL, lease_until=NULL, error=?, run_after=?, updated_at=? WHERE id=?`).run(msg, now() + delay, now(), jobId); this.event(jobId, 'retry', `${msg} (retry in ${Math.round(delay / 1000)}s)`); }
    else { this.db.prepare(`UPDATE jobs SET status='failed', error=?, lease_until=NULL, updated_at=? WHERE id=?`).run(msg, now(), jobId); this.event(jobId, 'failed', msg); } return true; }
  cancel(jobId) { const j = this.get(jobId); if (!j) return false;
    if (j.status === 'queued') { this.db.prepare(`UPDATE jobs SET status='cancelled', updated_at=? WHERE id=?`).run(now(), jobId); this.event(jobId, 'cancelled'); return true; }
    if (j.status === 'running') { this.db.prepare(`UPDATE jobs SET cancel_requested=1, updated_at=? WHERE id=?`).run(now(), jobId); this.event(jobId, 'cancel_requested'); return true; } return false; }
  // running jobs whose lease ran out go back to the queue, keeping their checkpoint so the next worker resumes
  recoverExpired() { const t = now(); const rows = this.db.prepare(`SELECT id, attempts, max_attempts, cancel_requested FROM jobs WHERE status='running' AND lease_until < ?`).all(t);
    for (const r of rows) { if (r.cancel_requested) { this.db.prepare(`UPDATE jobs SET status='cancelled', worker_id=NULL, lease_until=NULL, updated_at=? WHERE id=?`).run(t, r.id); this.event(r.id, 'cancelled', 'lease expired'); }
      else if (r.attempts < r.max_attempts) { this.db.prepare(`UPDATE jobs SET status='queued', worker_id=NULL, lease_until=NULL, updated_at=? WHERE id=?`).run(t, r.id); this.event(r.id, 'requeued', 'worker stopped responding; will resume from checkpoint'); }
      else { this.db.prepare(`UPDATE jobs SET status='failed', error='worker stopped responding', lease_until=NULL, updated_at=? WHERE id=?`).run(t, r.id); this.event(r.id, 'failed', 'lease expired, no attempts left'); } }
    return rows.length; }
  retry(jobId) { const r = this.db.prepare(`UPDATE jobs SET status='queued', attempts=0, error=NULL, cancel_requested=0, run_after=?, updated_at=? WHERE id=? AND status IN ('failed','cancelled')`).run(now(), now(), jobId); if (r.changes) this.event(jobId, 'requeued', 'manual retry'); return !!r.changes; }
  events(jobId) { return this.db.prepare('SELECT at, kind, message FROM job_events WHERE job_id=? ORDER BY id').all(jobId); }
}
