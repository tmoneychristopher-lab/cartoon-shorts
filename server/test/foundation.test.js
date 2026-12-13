import test from 'node:test'; import assert from 'node:assert/strict'; import { Readable } from 'node:stream';
import { openDb, migrate } from '../src/db.js'; import * as sec from '../src/security.js'; import { LocalStorage, sniffMime } from '../src/storage.js';
import { tmpCfg } from './helpers.js'; import crypto from 'node:crypto';

test('database: migrations create every table and run only once', () => {
  const db = openDb(':memory:'); const t = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name);
  for (const n of ['users', 'sessions', 'api_keys', 'projects', 'project_members', 'scenes', 'assets', 'workers', 'jobs', 'job_events', 'style_profiles', 'audit_log']) assert.ok(t.includes(n), n);
  assert.deepEqual(migrate(db), []); assert.equal(db.pragma('foreign_keys', { simple: true }), 1); });

test('passwords: scrypt hash verifies, wrong password fails, short password refused', () => {
  const h = sec.hashPassword('correct horse'); assert.ok(sec.verifyPassword('correct horse', h)); assert.ok(!sec.verifyPassword('wrong horse!', h)); assert.throws(() => sec.hashPassword('short')); });

test('API keys: AES-256-GCM round trip; tampering and wrong key detected', () => {
  const k = crypto.randomBytes(32); const enc = sec.encryptSecret(k, 'sk-test-123', 'user1:openai'); assert.equal(sec.decryptSecret(k, enc, 'user1:openai'), 'sk-test-123');
  assert.throws(() => sec.decryptSecret(k, enc, 'user2:openai')); assert.throws(() => sec.decryptSecret(crypto.randomBytes(32), enc, 'user1:openai'));
  const bad = { ...enc, ciphertext: Buffer.from(enc.ciphertext) }; bad.ciphertext[0] ^= 1; assert.throws(() => sec.decryptSecret(k, bad, 'user1:openai')); });

test('signed media URLs: valid, expired, altered', () => {
  const k = crypto.randomBytes(32); const { exp, sig } = sec.signMedia(k, 'p/1/video.mp4', 60); assert.ok(sec.verifyMedia(k, 'p/1/video.mp4', exp, sig));
  assert.ok(!sec.verifyMedia(k, 'p/1/other.mp4', exp, sig)); assert.ok(!sec.verifyMedia(k, 'p/1/video.mp4', exp, sig, Date.now() + 120000)); assert.ok(!sec.verifyMedia(k, 'p/1/video.mp4', exp + 1, sig)); });

test('storage: writes, hashes, size limit, path traversal blocked', async () => {
  const cfg = tmpCfg(); const st = new LocalStorage(cfg.storageDir); const r = await st.put('a/b.txt', Buffer.from('hello'));
  assert.equal(r.size, 5); assert.equal(r.sha256, crypto.createHash('sha256').update('hello').digest('hex')); assert.ok(st.exists('a/b.txt'));
  await assert.rejects(st.put('big.bin', Readable.from([Buffer.alloc(600), Buffer.alloc(600)]), { maxBytes: 1000 }), /too large/); assert.ok(!st.exists('big.bin'));
  for (const k of ['../x', '/etc/passwd', 'a/../../x', 'a b']) assert.throws(() => st.resolve(k)); });

test('upload sniffing recognises real file types', () => {
  assert.equal(sniffMime(Buffer.from('\0\0\0\x20ftypisom', 'latin1')), 'video/mp4'); assert.equal(sniffMime(Buffer.from('RIFF\0\0\0\0WAVEfmt ', 'latin1')), 'audio/wav');
  assert.equal(sniffMime(Buffer.from('glTF\x02\0\0\0', 'latin1')), 'model/gltf-binary'); assert.equal(sniffMime(Buffer.from('<html>', 'latin1')), null); });
