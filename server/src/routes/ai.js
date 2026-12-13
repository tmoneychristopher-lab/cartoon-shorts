import { z } from 'zod'; import { requireUser } from '../auth.js'; import { generateText } from '../providers/llm.js'; import { audit } from '../audit.js';
export default async function (app) {
  // checks a saved key/model with a tiny real request — a provider is only "working" after this succeeds
  app.post('/api/ai/test', { preHandler: requireUser, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, reply) => {
    const b = z.object({ provider: z.enum(['openai', 'anthropic', 'ollama']), model: z.string().max(100).optional(), label: z.string().optional() }).safeParse(req.body); if (!b.success) return reply.code(400).send({ error: 'Choose a provider' });
    const t = Date.now(); try { const text = await generateText(app.db, app.cfg, req.user.id, { ...b.data, prompt: 'Reply with exactly: OK', maxTokens: 10 }); audit(app.db, { userId: req.user.id, action: 'ai.test_ok', target: b.data.provider }); return { ok: true, reply: text.slice(0, 50), ms: Date.now() - t }; }
    catch (e) { audit(app.db, { userId: req.user.id, action: 'ai.test_failed', target: b.data.provider, detail: { error: String(e.message).slice(0, 200) } }); return reply.code(502).send({ ok: false, error: String(e.message).slice(0, 300) }); } });
}
