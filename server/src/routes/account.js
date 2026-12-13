import { z } from 'zod'; import { hashPassword, verifyPassword, newId, encryptSecret } from '../security.js'; import { createSession, destroySession, requireUser } from '../auth.js'; import { audit } from '../audit.js'; import { AI_PROVIDERS } from '../providers/registry.js';
const Cred = z.object({ email: z.string().email().max(200), password: z.string().min(8).max(200), displayName: z.string().max(80).optional() });
export default async function (app) {
  const { db } = app; const strict = { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } };
  app.post('/api/auth/register', strict, async (req, reply) => { if (!app.cfg.allowSignup && db.prepare('SELECT COUNT(*) n FROM users').get().n > 0) return reply.code(403).send({ error: 'Sign-up is closed' });
    const b = Cred.safeParse(req.body); if (!b.success) return reply.code(400).send({ error: 'Enter a valid email and a password of at least 8 characters' });
    if (db.prepare('SELECT 1 FROM users WHERE email=?').get(b.data.email)) return reply.code(409).send({ error: 'That email already has an account' });
    const id = newId('usr_'); const first = db.prepare('SELECT COUNT(*) n FROM users').get().n === 0;
    db.prepare('INSERT INTO users (id,email,password_hash,display_name,role,created_at) VALUES (?,?,?,?,?,?)').run(id, b.data.email, hashPassword(b.data.password), b.data.displayName || null, first ? 'admin' : 'user', Date.now());
    audit(db, { userId: id, action: 'user.register', ip: req.ip }); const csrf = createSession(app, reply, id, req); return { user: { id, email: b.data.email, role: first ? 'admin' : 'user' }, csrf }; });
  app.post('/api/auth/login', strict, async (req, reply) => { const b = Cred.pick({ email: true, password: true }).safeParse(req.body); if (!b.success) return reply.code(400).send({ error: 'Enter your email and password' });
    const u = db.prepare('SELECT * FROM users WHERE email=?').get(b.data.email); const ok = u && !u.disabled && verifyPassword(b.data.password, u.password_hash);
    audit(db, { userId: u?.id, action: ok ? 'user.login' : 'user.login_failed', ip: req.ip, detail: ok ? null : { email: b.data.email } });
    if (!ok) return reply.code(401).send({ error: 'Wrong email or password' }); const csrf = createSession(app, reply, u.id, req); return { user: { id: u.id, email: u.email, role: u.role }, csrf }; });
  app.post('/api/auth/logout', async (req, reply) => { destroySession(app, req, reply); return { ok: true }; });
  app.get('/api/auth/me', { preHandler: requireUser }, async (req) => ({ user: req.user }));
  // API keys for AI providers: stored encrypted, only the last 4 characters are ever shown again
  app.get('/api/keys', { preHandler: requireUser }, async (req) => ({ keys: db.prepare('SELECT id, provider, label, last4, created_at FROM api_keys WHERE user_id=? ORDER BY created_at').all(req.user.id) }));
  app.post('/api/keys', { preHandler: requireUser }, async (req, reply) => { const b = z.object({ provider: z.string(), label: z.string().max(40).default('default'), key: z.string().min(1).max(4000), baseUrl: z.string().url().optional() }).safeParse(req.body);
    if (!b.success || !AI_PROVIDERS[b.data.provider]) return reply.code(400).send({ error: 'Unknown provider or empty key' });
    const secret = JSON.stringify({ key: b.data.key, baseUrl: b.data.baseUrl }); const enc = encryptSecret(app.cfg.masterKey, secret, `${req.user.id}:${b.data.provider}`); const id = newId('key_');
    db.prepare('INSERT INTO api_keys (id,user_id,provider,label,ciphertext,iv,tag,last4,created_at) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,provider,label) DO UPDATE SET ciphertext=excluded.ciphertext, iv=excluded.iv, tag=excluded.tag, last4=excluded.last4, created_at=excluded.created_at')
      .run(id, req.user.id, b.data.provider, b.data.label, enc.ciphertext, enc.iv, enc.tag, b.data.key.slice(-4), Date.now());
    audit(db, { userId: req.user.id, action: 'key.save', target: b.data.provider, ip: req.ip }); return { ok: true }; });
  app.delete('/api/keys/:id', { preHandler: requireUser }, async (req, reply) => { const r = db.prepare('DELETE FROM api_keys WHERE id=? AND user_id=?').run(req.params.id, req.user.id); if (!r.changes) return reply.code(404).send({ error: 'Not found' });
    audit(db, { userId: req.user.id, action: 'key.delete', target: req.params.id, ip: req.ip }); return { ok: true }; });
}
