// HTTP server: accounts, projects, jobs/workers, AI providers, signed media delivery, static web app.
import Fastify from 'fastify'; import fastifyStatic from '@fastify/static'; import rateLimit from '@fastify/rate-limit'; import cookie from '@fastify/cookie'; import multipart from '@fastify/multipart'; import { authPlugin } from './auth.js'; import accountRoutes from './routes/account.js'; import projectRoutes from './routes/projects.js'; import jobRoutes from './routes/jobs.js'; import aiRoutes from './routes/ai.js'; import { ServerRunner } from './runner.js'; import path from 'node:path';
import fs from 'node:fs'; import { openDb } from './db.js'; import { makeStorage } from './storage.js'; import { JobQueue } from './queue.js'; import { verifyMedia } from './security.js'; import { engineStatus, AI_PROVIDERS } from './providers/registry.js';
export async function buildApp(cfg, { logger = false } = {}) {
  const app = Fastify({ logger, bodyLimit: 2 * 1024 * 1024, trustProxy: true });
  const db = openDb(cfg.dbFile); const storage = makeStorage(cfg); const queue = new JobQueue(db, { leaseMs: cfg.jobLeaseSeconds * 1000 });
  app.decorate('cfg', cfg); app.decorate('db', db); app.decorate('storage', storage); app.decorate('queue', queue);
  await app.register(cookie); await app.register(rateLimit, { max: cfg.rateLimitPerMin, timeWindow: '1 minute' }); await app.register(multipart, { limits: { fileSize: cfg.maxUploadMb * 1048576, files: 1 } });
  authPlugin(app); await app.register(accountRoutes); await app.register(projectRoutes); await app.register(jobRoutes); await app.register(aiRoutes);
  app.addHook('onSend', async (req, reply, payload) => { reply.header('X-Content-Type-Options', 'nosniff'); reply.header('Referrer-Policy', 'same-origin'); reply.header('X-Frame-Options', 'SAMEORIGIN'); return payload; });
  app.get('/api/health', async () => { const ok = db.prepare('SELECT 1 AS ok').get().ok === 1; return { ok, db: ok ? 'ok' : 'error', storage: storage.kind, time: new Date().toISOString() }; });
  app.get('/api/engines', async () => ({ engines: await engineStatus(cfg, db), aiProviders: AI_PROVIDERS }));
  // signed, expiring media links: /media/<key>?exp=..&sig=..  (supports Range for video seeking)
  app.get('/media/*', async (req, reply) => { const key = req.params['*']; const { exp, sig } = req.query;
    if (!verifyMedia(cfg.masterKey, key, exp, sig)) return reply.code(403).send({ error: 'Link expired or invalid' });
    let st; try { st = storage.stat(key); } catch { return reply.code(404).send({ error: 'Not found' }); }
    const a = db.prepare('SELECT mime FROM assets WHERE storage_key=?').get(key); reply.header('Content-Type', a?.mime || 'application/octet-stream'); reply.header('Accept-Ranges', 'bytes'); reply.header('Cache-Control', 'private, max-age=300');
    const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || ''); if (m) { const start = m[1] ? +m[1] : st.size - +m[2], end = m[1] && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
      if (start < 0 || start >= st.size || end < start) return reply.code(416).header('Content-Range', `bytes */${st.size}`).send();
      reply.code(206).header('Content-Range', `bytes ${start}-${end}/${st.size}`).header('Content-Length', end - start + 1); return reply.send(storage.createReadStream(key, { start, end })); }
    reply.header('Content-Length', st.size); return reply.send(storage.createReadStream(key)); });
  const threeDir = path.join(path.dirname(new URL(import.meta.url).pathname), '../node_modules/three');
  if (fs.existsSync(threeDir)) await app.register(fastifyStatic, { root: threeDir, prefix: '/vendor/three/', decorateReply: false });
  if (fs.existsSync(cfg.webDir)) await app.register(fastifyStatic, { root: cfg.webDir, prefix: '/', index: ['index.html'] });
  const runner = new ServerRunner(app, { pollMs: cfg.runnerPollMs }); app.decorate('runner', runner); if (cfg.runServerWorker) runner.start();
  // background housekeeping: requeue jobs from vanished workers
  const timer = setInterval(() => { try { queue.recoverExpired(); } catch (e) { app.log.error(e); } }, 15000); timer.unref();
  app.addHook('onClose', async () => { clearInterval(timer); runner.stop(); db.close(); });
  return app;
}
