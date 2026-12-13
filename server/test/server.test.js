import test from 'node:test'; import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js'; import { signMedia } from '../src/security.js'; import { tmpCfg } from './helpers.js';
test('server: health, engines report truthfully, static web app, signed media with range', async () => {
  const cfg = tmpCfg(); const app = await buildApp(cfg);
  let r = await app.inject('/api/health'); assert.equal(r.statusCode, 200); assert.equal(r.json().db, 'ok');
  r = await app.inject('/api/engines'); const e = r.json().engines; assert.equal(e.ffmpeg.status, 'ready'); assert.equal(e.blender_local.status, 'unavailable'); assert.equal(e.remotion.status, 'not_implemented');
  r = await app.inject('/'); assert.equal(r.statusCode, 200); assert.match(r.body, /Taowak AI Studio/); assert.equal(r.headers['x-content-type-options'], 'nosniff');
  await app.storage.put('u1/v.mp4', Buffer.from('0123456789')); app.db.prepare("INSERT INTO users (id,email,password_hash,created_at) VALUES ('u1','a@b.c','x',0)").run();
  app.db.prepare("INSERT INTO assets (id,owner_id,kind,storage_key,mime,size_bytes,sha256,created_at) VALUES ('a1','u1','video','u1/v.mp4','video/mp4',10,'x',0)").run();
  const { exp, sig } = signMedia(cfg.masterKey, 'u1/v.mp4', 60);
  r = await app.inject(`/media/u1/v.mp4?exp=${exp}&sig=${sig}`); assert.equal(r.statusCode, 200); assert.equal(r.body, '0123456789'); assert.equal(r.headers['content-type'], 'video/mp4');
  r = await app.inject({ url: `/media/u1/v.mp4?exp=${exp}&sig=${sig}`, headers: { range: 'bytes=2-5' } }); assert.equal(r.statusCode, 206); assert.equal(r.body, '2345');
  r = await app.inject(`/media/u1/v.mp4?exp=${exp}&sig=AAAA`); assert.equal(r.statusCode, 403); r = await app.inject('/media/u1/v.mp4'); assert.equal(r.statusCode, 403);
  await app.close(); });
