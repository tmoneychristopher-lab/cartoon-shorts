// Sessions in httpOnly cookies (token hashed in DB), double-submit CSRF token, role/permission helpers.
import { randomToken, sha256 } from './security.js';
export const COOKIE = 'twk_session', CSRF = 'twk_csrf';
export function createSession(app, reply, userId, req) { const token = randomToken(32); const t = Date.now(); const exp = t + app.cfg.sessionDays * 86400000;
  app.db.prepare('INSERT INTO sessions (id,user_id,created_at,expires_at,ip,user_agent) VALUES (?,?,?,?,?,?)').run(sha256(token), userId, t, exp, req.ip, String(req.headers['user-agent'] || '').slice(0, 200));
  const base = { path: '/', sameSite: 'lax', secure: app.cfg.prod, expires: new Date(exp) };
  reply.setCookie(COOKIE, token, { ...base, httpOnly: true }); const csrf = randomToken(18); reply.setCookie(CSRF, csrf, { ...base, httpOnly: false }); return csrf; }
export function destroySession(app, req, reply) { const tok = req.cookies[COOKIE]; if (tok) app.db.prepare('DELETE FROM sessions WHERE id=?').run(sha256(tok)); reply.clearCookie(COOKIE, { path: '/' }); reply.clearCookie(CSRF, { path: '/' }); }
export function authPlugin(app) {
  app.decorateRequest('user', null);
  app.addHook('onRequest', async (req, reply) => {
    const tok = req.cookies?.[COOKIE]; if (!tok) return;
    const row = app.db.prepare('SELECT u.id, u.email, u.display_name, u.role, u.disabled, s.expires_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=?').get(sha256(tok));
    if (!row || row.expires_at < Date.now() || row.disabled) return;
    req.user = { id: row.id, email: row.email, name: row.display_name, role: row.role };
    // CSRF: every state-changing request made with the session cookie must echo the csrf cookie in a header
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.url.startsWith('/api/') && !req.url.startsWith('/api/worker/')) {
      const h = req.headers['x-csrf-token']; if (!h || h !== req.cookies[CSRF]) return reply.code(403).send({ error: 'CSRF check failed' }); }
  });
}
export const requireUser = async (req, reply) => { if (!req.user) return reply.code(401).send({ error: 'Please log in' }); };
export const requireAdmin = async (req, reply) => { if (!req.user) return reply.code(401).send({ error: 'Please log in' }); if (req.user.role !== 'admin') return reply.code(403).send({ error: 'Admins only' }); };
// project access: owner > editor > viewer
export function projectRole(db, projectId, userId) { const p = db.prepare('SELECT owner_id FROM projects WHERE id=?').get(projectId); if (!p) return null; if (p.owner_id === userId) return 'owner';
  const m = db.prepare('SELECT role FROM project_members WHERE project_id=? AND user_id=?').get(projectId, userId); return m ? m.role : null; }
const RANK = { viewer: 1, editor: 2, owner: 3 };
export function needProject(db, req, reply, projectId, min = 'viewer') { const r = projectRole(db, projectId, req.user.id); if (!r) { reply.code(404).send({ error: 'Project not found' }); return null; } if (RANK[r] < RANK[min]) { reply.code(403).send({ error: 'You do not have permission for this' }); return null; } return r; }
