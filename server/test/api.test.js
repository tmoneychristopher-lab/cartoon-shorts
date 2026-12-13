import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http';
import { buildApp } from '../src/app.js'; import { tmpCfg } from './helpers.js';
// tiny client that keeps cookies + csrf like a browser would
function client(app) { const jar = {}; let csrf = null;
  const req = async (method, url, body, headers = {}) => { const h = { ...headers, cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') }; if (csrf && method !== 'GET') h['x-csrf-token'] = csrf;
    const opts = { method, url, headers: h }; if (body !== undefined) { if (Buffer.isBuffer(body) || typeof body === 'string') opts.payload = body; else { opts.payload = JSON.stringify(body); h['content-type'] = 'application/json'; } }
    const r = await app.inject(opts); for (const c of r.cookies) { if (c.value) jar[c.name] = c.value; else delete jar[c.name]; } if (jar.twk_csrf) csrf = jar.twk_csrf; return r; };
  return { req, get: (u) => req('GET', u), post: (u, b, h) => req('POST', u, b ?? {}, h), patch: (u, b) => req('PATCH', u, b), put: (u, b, h) => req('PUT', u, b, h), del: (u) => req('DELETE', u), jar, dropCsrf() { csrf = 'nope'; } }; }
const multipartBody = (name, buf) => { const b = '----twk' + Date.now(); return { headers: { 'content-type': `multipart/form-data; boundary=${b}` }, body: Buffer.concat([Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: application/octet-stream\r\n\r\n`), buf, Buffer.from(`\r\n--${b}--\r\n`)]) }; };

test('accounts: register (first = admin), login, wrong password, logout, me', async () => {
  const app = await buildApp(tmpCfg()); const a = client(app);
  let r = await a.post('/api/auth/register', { email: 'a@x.dev', password: 'short' }); assert.equal(r.statusCode, 400);
  r = await a.post('/api/auth/register', { email: 'a@x.dev', password: 'longenough1', displayName: 'Ann' }); assert.equal(r.statusCode, 200); assert.equal(r.json().user.role, 'admin');
  const cookie = r.cookies.find((c) => c.name === 'twk_session'); assert.ok(cookie.httpOnly); assert.equal(cookie.sameSite, 'Lax');
  r = await a.get('/api/auth/me'); assert.equal(r.json().user.email, 'a@x.dev');
  const b = client(app); r = await b.post('/api/auth/register', { email: 'a@x.dev', password: 'longenough1' }); assert.equal(r.statusCode, 409);
  r = await b.post('/api/auth/register', { email: 'b@x.dev', password: 'longenough2' }); assert.equal(r.json().user.role, 'user');
  await a.post('/api/auth/logout'); r = await a.get('/api/auth/me'); assert.equal(r.statusCode, 401);
  r = await a.post('/api/auth/login', { email: 'a@x.dev', password: 'wrongpass99' }); assert.equal(r.statusCode, 401);
  r = await a.post('/api/auth/login', { email: 'A@X.dev', password: 'longenough1' }); assert.equal(r.statusCode, 200);
  assert.ok(app.db.prepare("SELECT COUNT(*) n FROM audit_log WHERE action='user.login_failed'").get().n >= 1); await app.close(); });

test('security: CSRF required, login rate limit, sessions stored hashed', async () => {
  const app = await buildApp(tmpCfg()); const a = client(app); await a.post('/api/auth/register', { email: 'a@x.dev', password: 'longenough1' });
  assert.ok(!app.db.prepare('SELECT id FROM sessions').get().id.includes(a.jar.twk_session), 'raw token must not be in DB');
  a.dropCsrf(); let r = await a.post('/api/projects', { title: 'X' }); assert.equal(r.statusCode, 403);
  const c = client(app); let last; for (let i = 0; i < 12; i++) last = await c.post('/api/auth/login', { email: 'a@x.dev', password: 'badbadbad' + i }); assert.equal(last.statusCode, 429); await app.close(); });

test('projects: create, list, update, permissions, sharing, scenes, delete', async () => {
  const app = await buildApp(tmpCfg()); const a = client(app), b = client(app);
  await a.post('/api/auth/register', { email: 'a@x.dev', password: 'longenough1' }); await b.post('/api/auth/register', { email: 'b@x.dev', password: 'longenough2' });
  let r = await a.post('/api/projects', { title: 'Pharaoh cats', targetSeconds: 25, renderMode: 'auto', data: { story: 'If you...' } }); assert.equal(r.statusCode, 201); const id = r.json().project.id;
  r = await b.get(`/api/projects/${id}`); assert.equal(r.statusCode, 404, 'other users cannot see it');
  r = await a.patch(`/api/projects/${id}`, { title: 'Pharaoh cats 2' }); assert.equal(r.statusCode, 200);
  r = await a.post(`/api/projects/${id}/members`, { email: 'b@x.dev', role: 'viewer' }); assert.equal(r.statusCode, 200);
  r = await b.get(`/api/projects/${id}`); assert.equal(r.json().project.title, 'Pharaoh cats 2'); assert.equal(r.json().project.role, 'viewer');
  r = await b.patch(`/api/projects/${id}`, { title: 'hacked' }); assert.equal(r.statusCode, 403);
  r = await a.put(`/api/projects/${id}/scenes`, { scenes: [{ text: 'one' }, { text: 'two' }, { text: 'three' }] }); assert.equal(r.json().scenes.length, 3);
  app.db.prepare("UPDATE scenes SET status='rendered' WHERE project_id=?").run(id);
  r = await a.put(`/api/projects/${id}/scenes`, { scenes: [{ text: 'one' }, { text: 'TWO changed' }] }); const st = app.db.prepare('SELECT idx,status FROM scenes WHERE project_id=? ORDER BY idx').all(id);
  assert.deepEqual(st.map((s) => s.status), ['rendered', 'planned'], 'only the changed scene needs re-rendering');
  r = await a.get('/api/projects'); assert.equal(r.json().projects.length, 1); r = await b.get('/api/projects'); assert.equal(r.json().projects.length, 1);
  r = await b.del(`/api/projects/${id}`); assert.equal(r.statusCode, 403); r = await a.del(`/api/projects/${id}`); assert.equal(r.statusCode, 200); await app.close(); });

test('uploads: real audio accepted with signed playback URL; fake file and oversize refused', async () => {
  const app = await buildApp(tmpCfg({ maxUploadMb: 1 })); const a = client(app); await a.post('/api/auth/register', { email: 'a@x.dev', password: 'longenough1' }); const id = (await a.post('/api/projects', { title: 'p' })).json().project.id;
  const wav = Buffer.concat([Buffer.from('RIFF\0\0\0\0WAVEfmt ', 'latin1'), Buffer.alloc(1000)]); let m = multipartBody('voice.wav', wav);
  let r = await a.req('POST', `/api/projects/${id}/assets`, m.body, m.headers); assert.equal(r.statusCode, 201); assert.equal(r.json().asset.mime, 'audio/wav');
  m = multipartBody('evil.wav', Buffer.from('<script>alert(1)</script>')); r = await a.req('POST', `/api/projects/${id}/assets`, m.body, m.headers); assert.equal(r.statusCode, 415);
  m = multipartBody('big.wav', Buffer.concat([wav, Buffer.alloc(1.2 * 1048576)])); r = await a.req('POST', `/api/projects/${id}/assets`, m.body, m.headers); assert.equal(r.statusCode, 413);
  r = await a.get(`/api/projects/${id}/assets`); const as = r.json().assets; assert.equal(as.length, 1); r = await app.inject(as[0].url); assert.equal(r.statusCode, 200); assert.equal(r.headers['content-type'], 'audio/wav'); await app.close(); });

test('API keys: stored encrypted, never returned, per-user', async () => {
  const app = await buildApp(tmpCfg()); const a = client(app); await a.post('/api/auth/register', { email: 'a@x.dev', password: 'longenough1' });
  let r = await a.post('/api/keys', { provider: 'openai', key: 'sk-secret-ABCD' }); assert.equal(r.statusCode, 200); r = await a.get('/api/keys'); assert.equal(r.json().keys[0].last4, 'ABCD'); assert.ok(!r.body.includes('sk-secret'));
  const row = app.db.prepare('SELECT ciphertext FROM api_keys').get(); assert.ok(!Buffer.from(row.ciphertext).toString('latin1').includes('sk-secret')); r = await a.post('/api/keys', { provider: 'nope', key: 'x' }); assert.equal(r.statusCode, 400); await app.close(); });

test('AI provider: OpenAI-compatible call works through the server with the stored key (mock provider)', async () => {
  let seenAuth = null; const mock = http.createServer((q, s) => { let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => { seenAuth = q.headers.authorization; const body = JSON.parse(b); s.setHeader('content-type', 'application/json'); s.end(JSON.stringify({ choices: [{ message: { content: 'OK from ' + body.model } }] })); }); }).listen(0);
  await new Promise((r) => mock.on('listening', r)); const app = await buildApp(tmpCfg()); const a = client(app); await a.post('/api/auth/register', { email: 'a@x.dev', password: 'longenough1' });
  let r = await a.post('/api/ai/test', { provider: 'openai' }); assert.equal(r.statusCode, 502); assert.match(r.json().error, /No openai API key/);
  await a.post('/api/keys', { provider: 'openai', key: 'sk-mock-1234', baseUrl: `http://127.0.0.1:${mock.address().port}/v1` });
  r = await a.post('/api/ai/test', { provider: 'openai', model: 'test-model' }); assert.equal(r.statusCode, 200); assert.equal(r.json().reply, 'OK from test-model'); assert.equal(seenAuth, 'Bearer sk-mock-1234');
  await app.close(); mock.close(); });

test('jobs + worker protocol: register agent, check in, claim, progress, upload output, complete, cancel, auth', async () => {
  const app = await buildApp(tmpCfg()); const a = client(app); await a.post('/api/auth/register', { email: 'a@x.dev', password: 'longenough1' });
  const pid = (await a.post('/api/projects', { title: 'p', renderMode: 'local' })).json().project.id; const sid = (await a.put(`/api/projects/${pid}/scenes`, { scenes: [{ text: 's1' }] })).json().scenes[0].id;
  let r = await a.post(`/api/projects/${pid}/jobs`, { type: 'render.blender', sceneId: sid, payload: { frames: [1, 48] } }); assert.equal(r.statusCode, 201); assert.match(r.json().worker, /no verified local worker/); const jid = r.json().job.id;
  r = await a.post('/api/workers', { name: 'My PC' }); const token = r.json().token; assert.match(token, /^twk_/); const W = { authorization: `Bearer ${token}` };
  r = await app.inject({ method: 'POST', url: '/api/worker/claim', headers: W }); assert.equal(r.statusCode, 409, 'must check in before work');
  r = await app.inject({ method: 'POST', url: '/api/worker/checkin', headers: W, payload: { capabilities: ['blender:4.2.3', 'ffmpeg'], version: '0.1.0' } }); assert.equal(r.statusCode, 200);
  r = await a.get('/api/engines'); assert.equal(r.json().engines.blender_local.status, 'ready', 'Blender local is ready only after a real check-in');
  r = await app.inject({ method: 'POST', url: '/api/worker/claim', headers: W }); assert.equal(r.json().job.id, jid); assert.deepEqual(r.json().job.payload.frames, [1, 48]);
  r = await app.inject({ method: 'POST', url: `/api/worker/jobs/${jid}/heartbeat`, headers: W, payload: { progress: 0.5, checkpoint: { lastFrame: 24 }, message: 'frame 24/48' } }); assert.equal(r.json().cancel, false);
  const mp4 = Buffer.concat([Buffer.from('\0\0\0\x20ftypisom', 'latin1'), Buffer.alloc(500)]);
  r = await app.inject({ method: 'PUT', url: `/api/worker/jobs/${jid}/output`, headers: { ...W, 'content-type': 'video/mp4' }, payload: mp4 }); assert.equal(r.statusCode, 201); const assetId = r.json().assetId;
  r = await app.inject({ method: 'POST', url: `/api/worker/jobs/${jid}/complete`, headers: W, payload: { result: { assetId } } }); assert.equal(r.json().ok, true);
  r = await a.get(`/api/jobs/${jid}`); assert.equal(r.json().job.status, 'succeeded'); assert.ok(r.json().events.some((e) => e.message === 'frame 24/48'));
  assert.equal(app.db.prepare('SELECT status, output_asset_id FROM scenes WHERE id=?').get(sid).output_asset_id, assetId);
  // cancellation reaches the worker through its heartbeat
  const j2 = (await a.post(`/api/projects/${pid}/jobs`, { type: 'render.blender' })).json().job.id; await app.inject({ method: 'POST', url: '/api/worker/claim', headers: W });
  await a.post(`/api/jobs/${j2}/cancel`); r = await app.inject({ method: 'POST', url: `/api/worker/jobs/${j2}/heartbeat`, headers: W, payload: { progress: 0.1 } }); assert.equal(r.json().cancel, true);
  // bad and revoked tokens
  r = await app.inject({ method: 'POST', url: '/api/worker/claim', headers: { authorization: 'Bearer twk_wrong' } }); assert.equal(r.statusCode, 401);
  const wid = (await a.get('/api/workers')).json().workers[0].id; await a.del(`/api/workers/${wid}`); r = await app.inject({ method: 'POST', url: '/api/worker/claim', headers: W }); assert.equal(r.statusCode, 401);
  r = await a.post('/api/workers', { name: 'cloud', kind: 'cloud' }); assert.equal(r.statusCode, 201, 'first user is admin');
  await app.close(); });
