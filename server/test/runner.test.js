import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http';
import { buildApp } from '../src/app.js'; import { tmpCfg } from './helpers.js';
const listen = (h) => new Promise((r) => { const s = http.createServer(h).listen(0, () => r(s)); });
async function login(app) { const r = await app.inject({ method: 'POST', url: '/api/auth/register', payload: { email: 'a@x.dev', password: 'longenough1' } }); const ck = r.cookies.map((c) => `${c.name}=${c.value}`).join('; '); const csrf = r.cookies.find((c) => c.name === 'twk_csrf').value;
  return (method, url, payload) => app.inject({ method, url, payload, headers: { cookie: ck, 'x-csrf-token': csrf } }); }

test('AI script job: built-in worker writes script, characters and scenes into the project (mock model)', async () => {
  const script = { title: 'The Cat Guards', script: 'If you lived in Egypt... You see, the rats...', characters: [{ name: 'Kafi', role: 'hero', look: 'linen kilt' }], scenes: [{ narration: 'If you lived in Egypt', setting: 'Nile', description: 'granaries at dawn', characters: ['Kafi'], camera: 'wide', seconds: 4 }, { narration: 'You see', setting: 'granary', description: 'rats in grain', characters: [], camera: 'close', seconds: 3 }] };
  let body; const mock = await listen((q, s) => { let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => { body = JSON.parse(b); s.setHeader('content-type', 'application/json'); s.end(JSON.stringify({ choices: [{ message: { content: '```json\n' + JSON.stringify(script) + '\n```' } }] })); }); });
  const app = await buildApp(tmpCfg()); const call = await login(app);
  await call('POST', '/api/keys', { provider: 'openai', key: 'sk-x', baseUrl: `http://127.0.0.1:${mock.address().port}/v1` });
  const pid = (await call('POST', '/api/projects', { title: 'Cats', targetSeconds: 30, data: { story: 'cats guard grain' } })).json().project.id;
  const r = await call('POST', `/api/projects/${pid}/script`, { provider: 'openai', model: 'm1' }); assert.equal(r.statusCode, 201); const jid = r.json().jobId;
  assert.equal(await app.runner.tick(), true); const j = (await call('GET', `/api/jobs/${jid}`)).json().job; assert.equal(j.status, 'succeeded', j.error); assert.equal(j.result.scenes, 2);
  assert.match(body.messages[0].content, /start with "If"/); const pr = (await call('GET', `/api/projects/${pid}`)).json(); assert.match(pr.project.data.script, /^If you lived/); assert.equal(pr.scenes.length, 2); assert.equal(pr.scenes[1].data.camera, 'close'); assert.equal(pr.project.data.story, 'cats guard grain');
  await app.close(); mock.close(); });

test('AI video job: Replicate-style provider is polled, clip downloaded, stored and attached to the scene (mock provider)', async () => {
  const mp4 = Buffer.concat([Buffer.from('\0\0\0\x20ftypisom', 'latin1'), Buffer.alloc(2000, 7)]); let polls = 0, sawInput;
  const mock = await listen((q, s) => { let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => { const port = mock.address().port; s.setHeader('content-type', 'application/json');
    if (q.method === 'POST' && q.url === '/v1/models/kwaivgi/kling-v2.1/predictions') { sawInput = JSON.parse(b).input; return s.end(JSON.stringify({ id: 'p1', status: 'starting' })); }
    if (q.url === '/v1/predictions/p1') { polls++; return s.end(JSON.stringify(polls < 2 ? { id: 'p1', status: 'processing' } : { id: 'p1', status: 'succeeded', output: `http://127.0.0.1:${port}/out.mp4` })); }
    if (q.url === '/out.mp4') { s.setHeader('content-type', 'video/mp4'); return s.end(mp4); } if (q.url === '/v1/account') return s.end(JSON.stringify({ username: 'tester' })); s.statusCode = 404; s.end('{}'); }); });
  const app = await buildApp(tmpCfg()); const call = await login(app);
  await call('POST', '/api/keys', { provider: 'replicate', key: 'r8_x', baseUrl: `http://127.0.0.1:${mock.address().port}` });
  let r = await call('POST', '/api/ai/test', { provider: 'replicate' }); assert.equal(r.json().reply, 'Signed in as tester');
  const pid = (await call('POST', '/api/projects', { title: 'v' })).json().project.id; const sid = (await call('PUT', `/api/projects/${pid}/scenes`, { scenes: [{ description: 'a cat on a wall' }] })).json().scenes[0].id;
  r = await call('POST', `/api/projects/${pid}/video-shots`, { provider: 'replicate', prompt: 'a cat guarding grain, animated', sceneId: sid, seconds: 5, aspect: '9:16' }); assert.equal(r.statusCode, 201);
  app.db.prepare("UPDATE jobs SET payload=json_set(payload,'$._pollMs',10) WHERE id=?").run(r.json().jobId);
  await app.runner.tick(); const j = (await call('GET', `/api/jobs/${r.json().jobId}`)).json().job; assert.equal(j.status, 'succeeded', j.error); assert.equal(sawInput.aspect_ratio, '9:16'); assert.ok(polls >= 2);
  const sc = (await call('GET', `/api/projects/${pid}`)).json().scenes[0]; assert.equal(sc.status, 'rendered'); const as = (await call('GET', `/api/projects/${pid}/assets`)).json().assets; assert.equal(as[0].mime, 'video/mp4'); assert.equal(as[0].size, mp4.length);
  const v = await app.inject(as[0].url); assert.equal(v.statusCode, 200); assert.equal(v.rawPayload.length, mp4.length);
  await app.close(); mock.close(); });

test('AI video job without a key fails clearly and does not retry; render jobs are left for render workers', async () => {
  const app = await buildApp(tmpCfg()); const call = await login(app); const pid = (await call('POST', '/api/projects', { title: 'v' })).json().project.id;
  const jid = (await call('POST', `/api/projects/${pid}/video-shots`, { provider: 'fal', prompt: 'a ship at night' })).json().jobId; await app.runner.tick();
  const j = (await call('GET', `/api/jobs/${jid}`)).json().job; assert.equal(j.status, 'failed'); assert.match(j.error, /No fal API key/);
  await call('POST', `/api/projects/${pid}/jobs`, { type: 'render.blender' }); assert.equal(await app.runner.tick(), false, 'server worker must not take Blender jobs');
  await app.close(); });
