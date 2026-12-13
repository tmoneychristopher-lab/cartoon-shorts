// Built-in server worker: runs jobs that need no Blender/GPU — AI script writing and AI video shots — so the site works on its own.
import { generateText, parseJsonLoose, loadKey } from './providers/llm.js'; import { VIDEO } from './providers/video.js'; import { newId } from './security.js'; import { sniffMime } from './storage.js'; import { json } from './db.js';
export const SERVER_WORKER = { id: 'server', kind: 'server', ownerId: null, capabilities: [] };
export class ServerRunner {
  constructor(app, { pollMs = 2000 } = {}) { this.app = app; this.pollMs = pollMs; this.busy = false;
    app.db.prepare("INSERT OR IGNORE INTO workers (id, owner_id, kind, name, token_hash, capabilities, verified_at, last_seen_at, created_at) VALUES ('server', NULL, 'cloud', 'Built-in server worker', '-', '[]', ?, ?, ?)").run(Date.now(), Date.now(), Date.now()); }
  start() { this.timer = setInterval(() => this.tick().catch((e) => this.app.log.error(e)), this.pollMs); this.timer.unref(); }
  stop() { clearInterval(this.timer); }
  async tick() { if (this.busy) return false; this.busy = true; try { const j = this.app.queue.claim(SERVER_WORKER); if (!j) return false; await this.run(j); return true; } finally { this.busy = false; } }
  async run(j) { const { queue } = this.app; const hb = (progress, message) => queue.heartbeat(j.id, 'server', { progress, message });
    try { const h = HANDLERS[j.type]; if (!h) throw Object.assign(new Error(`The server cannot run "${j.type}" jobs; they need a Blender/render worker.`), { fatal: true });
      const result = await h(this.app, j, { progress: hb, isCancelled: () => !!this.app.db.prepare('SELECT cancel_requested c FROM jobs WHERE id=?').get(j.id)?.c }); queue.complete(j.id, 'server', result); }
    catch (e) { queue.fail(j.id, 'server', e.message || String(e), { retryable: !e.fatal && !/No .* key|cancelled/.test(e.message) }); } }
}
const SCRIPT_SYSTEM = `You write original short animated story scripts for a YouTube channel.
Rules: the narration must start with "If". Put the phrase "You see," about a quarter of the way in, never at the start.
Every story has a hero, a clever trick, a mocker who laughs at the hero, a twist and a satisfying payoff.
Settings are historic, exotic or mysterious. Plain, vivid narration. No real living people.
Reply with JSON only.`;
const HANDLERS = {
  async 'llm.script'(app, j, { progress }) { const { db } = app; const p = db.prepare('SELECT * FROM projects WHERE id=?').get(j.project_id); if (!p) throw Object.assign(new Error('Project is gone'), { fatal: true });
    const data = json(p.data, {}); const secs = p.target_seconds || 60; const n = Math.max(4, Math.min(120, Math.round(secs / 6)));
    progress(0.1, 'writing script');
    const prompt = `Story idea:\n${data.story || p.title}\n\nTarget length: ${secs} seconds of narration (about ${Math.round(secs * 2.6)} words), ${n} scenes.\nStyle: ${data.style || 'animated story short'}. Engine: ${p.engine}.\n\nReturn JSON: {"title": string, "script": string (full narration), "characters": [{"name": string, "role": "hero"|"mocker"|"other", "look": string (clothes, hair, colours)}], "scenes": [{"narration": string (the exact part of the script), "setting": string, "description": string (what we see), "characters": [names], "action": string, "camera": "wide"|"medium"|"close"|"low"|"high"|"orbit", "seconds": number}]}`;
    const txt = await generateText(db, app.cfg, j.owner_id, { provider: j.payload.provider, model: j.payload.model, label: j.payload.label, system: SCRIPT_SYSTEM, prompt, json: true, maxTokens: Math.min(16000, 1500 + n * 250) });
    const out = parseJsonLoose(txt); if (!out.script || !Array.isArray(out.scenes) || !out.scenes.length) throw new Error('The model reply had no script or scenes');
    progress(0.8, 'saving scenes');
    const t = Date.now(); db.transaction(() => { db.prepare('UPDATE projects SET title=COALESCE(?, title), data=?, updated_at=? WHERE id=?').run(data.title ? null : out.title || null, JSON.stringify({ ...data, script: out.script, characters: out.characters || [] }), t, p.id);
      db.prepare('DELETE FROM scenes WHERE project_id=?').run(p.id); out.scenes.forEach((s, i) => db.prepare('INSERT INTO scenes (id,project_id,idx,data,updated_at) VALUES (?,?,?,?,?)').run(newId('scn_'), p.id, i, JSON.stringify(s), t)); })();
    return { scenes: out.scenes.length, words: out.script.split(/\s+/).length }; },
  async 'video.generate'(app, j, { progress, isCancelled }) { const { db, storage, cfg } = app; const pl = j.payload; const ad = VIDEO[pl.provider]; if (!ad) throw Object.assign(new Error('Unknown video provider'), { fatal: true });
    const k = loadKey(db, cfg.masterKey, j.owner_id, pl.provider, pl.label || 'default'); if (!k?.key) throw new Error(`No ${pl.provider} API key saved. Add one in Settings.`);
    progress(0.02, 'sending to ' + ad.label);
    const r = await ad.generate({ key: k.key, baseUrl: k.baseUrl || undefined, model: pl.model || ad.defaultModel, prompt: pl.prompt, imageUrl: pl.imageUrl, seconds: pl.seconds || 5, aspect: pl.aspect || '16:9', pollMs: pl._pollMs, onProgress: (p, s) => progress(p, s), isCancelled });
    progress(0.92, 'downloading clip'); const res = await fetch(r.url); if (!res.ok || !res.body) throw new Error('Could not download the generated clip');
    const id = newId('ast_'), key = `${j.owner_id}/${j.project_id || 'misc'}/${id}`; const head = []; let n = 0; const tee = async function* (s) { for await (const c of s) { if (n < 64) { head.push(Buffer.from(c)); n += c.length; } yield c; } };
    const put = await storage.put(key, tee(res.body), { maxBytes: 1024 * 1048576 }); const mime = sniffMime(Buffer.concat(head)); if (!mime || !mime.startsWith('video/')) { await storage.remove(key); throw new Error('The provider did not return a video file'); }
    db.prepare('INSERT INTO assets (id,owner_id,project_id,kind,storage_key,mime,size_bytes,sha256,meta,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)').run(id, j.owner_id, j.project_id, 'video', key, mime, put.size, put.sha256, JSON.stringify({ job: j.id, provider: pl.provider, model: pl.model || ad.defaultModel, prompt: String(pl.prompt).slice(0, 500) }), Date.now());
    if (j.scene_id) db.prepare("UPDATE scenes SET status='rendered', output_asset_id=?, updated_at=? WHERE id=?").run(id, Date.now(), j.scene_id);
    return { assetId: id, providerId: r.providerId }; },
};
