import test from 'node:test'; import assert from 'node:assert/strict';
import { openDb } from '../src/db.js'; import { JobQueue } from '../src/queue.js'; import { chooseTarget } from '../src/providers/registry.js'; import { addUser, addWorker } from './helpers.js';
const setup = () => { const db = openDb(':memory:'); addUser(db, 'u1'); addUser(db, 'u2'); return { db, q: new JobQueue(db, { leaseMs: 50 }) }; };

test('queue: claim respects capabilities, target and owner of local agents', () => {
  const { db, q } = setup(); const blender = q.enqueue({ ownerId: 'u1', type: 'render.blender', requires: ['blender'], target: 'auto' });
  const wNo = addWorker(db, { id: 'w0', caps: ['ffmpeg'] }); assert.equal(q.claim(wNo), null);
  const wOther = addWorker(db, { id: 'w2', owner: 'u2', caps: ['blender:4.2'] }); assert.equal(q.claim(wOther), null, 'local agent must not take another user\'s job');
  const w = addWorker(db, { id: 'w1', caps: ['blender:4.2', 'gpu'] }); const j = q.claim(w); assert.equal(j.id, blender); assert.equal(j.status, 'running'); assert.equal(j.attempts, 1);
  const cloudOnly = q.enqueue({ ownerId: 'u1', type: 'render.blender', requires: ['blender'], target: 'cloud' }); assert.equal(q.claim(w), null);
  const cw = addWorker(db, { id: 'c1', kind: 'cloud', owner: null, caps: ['blender:4.2'] }); assert.equal(q.claim(cw).id, cloudOnly); });

test('queue: progress, checkpoint, complete', () => {
  const { db, q } = setup(); const id = q.enqueue({ ownerId: 'u1', type: 'ffmpeg.concat' }); const w = addWorker(db, {}); q.claim(w);
  assert.equal(q.heartbeat(id, 'w1', { progress: 0.5, checkpoint: { frame: 120 } }).ok, true); assert.equal(q.get(id).checkpoint.frame, 120);
  assert.equal(q.heartbeat(id, 'someone-else').ok, false); assert.ok(q.complete(id, 'w1', { asset: 'a1' })); const j = q.get(id); assert.equal(j.status, 'succeeded'); assert.equal(j.result.asset, 'a1'); });

test('queue: failure retries with backoff, then fails for good; manual retry', () => {
  const { db, q } = setup(); const id = q.enqueue({ ownerId: 'u1', type: 't', maxAttempts: 2 }); const w = addWorker(db, {});
  q.claim(w); q.fail(id, 'w1', 'boom'); let j = q.get(id); assert.equal(j.status, 'queued'); assert.ok(j.run_after > Date.now()); assert.equal(q.claim(w), null, 'not before backoff');
  db.prepare('UPDATE jobs SET run_after=0 WHERE id=?').run(id); q.claim(w); q.fail(id, 'w1', 'boom again'); j = q.get(id); assert.equal(j.status, 'failed'); assert.match(j.error, /boom again/);
  assert.ok(q.retry(id)); assert.equal(q.get(id).status, 'queued'); assert.ok(q.events(id).some((e) => e.kind === 'retry')); });

test('queue: cancel queued and running jobs', () => {
  const { db, q } = setup(); const a = q.enqueue({ ownerId: 'u1', type: 't' }); assert.ok(q.cancel(a)); assert.equal(q.get(a).status, 'cancelled');
  const b = q.enqueue({ ownerId: 'u1', type: 't' }); const w = addWorker(db, {}); q.claim(w); assert.ok(q.cancel(b)); assert.equal(q.heartbeat(b, 'w1').cancel, true);
  q.fail(b, 'w1', 'stopped by user'); assert.equal(q.get(b).status, 'cancelled'); });

test('queue: a vanished worker\'s job is requeued with its checkpoint (resume)', async () => {
  const { db, q } = setup(); const id = q.enqueue({ ownerId: 'u1', type: 'render.blender' }); const w = addWorker(db, {}); q.claim(w); q.heartbeat(id, 'w1', { progress: 0.4, checkpoint: { frame: 300 } });
  await new Promise((r) => setTimeout(r, 80)); assert.equal(q.recoverExpired(), 1); const j = q.get(id); assert.equal(j.status, 'queued'); assert.equal(j.checkpoint.frame, 300);
  const w2 = addWorker(db, { id: 'w9' }); assert.equal(q.claim(w2).checkpoint.frame, 300); });

test('AUTOMATIC rendering picks only verified, online workers', () => {
  const { db } = setup(); assert.deepEqual(chooseTarget(db, { needs: ['blender'] }), { target: 'auto', available: false });
  addWorker(db, { id: 'x', caps: ['blender:4.2'], verified: false }); assert.equal(chooseTarget(db, { needs: ['blender'] }).available, false, 'unverified worker is not counted');
  addWorker(db, { id: 'c', kind: 'cloud', owner: null, caps: ['blender:4.1', 'gpu'] }); assert.deepEqual(chooseTarget(db, { needs: ['blender'] }), { target: 'cloud', available: true });
  addWorker(db, { id: 'l', caps: ['blender:4.2'] }); assert.deepEqual(chooseTarget(db, { needs: ['blender'] }), { target: 'local', available: true });
  assert.equal(chooseTarget(db, { mode: 'local', needs: ['gpu'] }).available, false); });
