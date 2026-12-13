// Interchangeable language-model providers. Keys are decrypted only on the server, per request, from the user's api_keys rows.
import { decryptSecret } from '../security.js';
export function loadKey(db, masterKey, userId, provider, label = 'default') { const r = db.prepare('SELECT * FROM api_keys WHERE user_id=? AND provider=? AND label=?').get(userId, provider, label); if (!r) return null;
  return JSON.parse(decryptSecret(masterKey, { ciphertext: r.ciphertext, iv: r.iv, tag: r.tag }, `${userId}:${provider}`)); }
async function post(url, headers, body, timeoutMs = 120000) { const ac = new AbortController(); const t = setTimeout(() => ac.abort(), timeoutMs);
  try { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ac.signal }); const txt = await r.text(); let j; try { j = JSON.parse(txt); } catch { j = null; }
    if (!r.ok) throw new Error(`${r.status} ${(j && (j.error?.message || j.error)) || txt.slice(0, 200)}`); return j; } finally { clearTimeout(t); } }
export const LLM = {
  openai: { async generate({ key, baseUrl = 'https://api.openai.com/v1', model = 'gpt-4o-mini', system, prompt, json: wantJson, maxTokens = 2000 }) {
    const j = await post(`${baseUrl.replace(/\/$/, '')}/chat/completions`, key ? { authorization: `Bearer ${key}` } : {}, { model, max_tokens: maxTokens, messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: prompt }], ...(wantJson ? { response_format: { type: 'json_object' } } : {}) });
    return j.choices?.[0]?.message?.content ?? ''; } },
  anthropic: { async generate({ key, baseUrl = 'https://api.anthropic.com', model = 'claude-sonnet-4-5', system, prompt, maxTokens = 2000 }) {
    const j = await post(`${baseUrl.replace(/\/$/, '')}/v1/messages`, { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, { model, max_tokens: maxTokens, ...(system ? { system } : {}), messages: [{ role: 'user', content: prompt }] });
    return (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join(''); } },
  ollama: { async generate({ baseUrl = 'http://127.0.0.1:11434', model = 'llama3.1', system, prompt, json: wantJson }) {
    const j = await post(`${baseUrl.replace(/\/$/, '')}/api/chat`, {}, { model, stream: false, ...(wantJson ? { format: 'json' } : {}), messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: prompt }] });
    return j.message?.content ?? ''; } },
};
export async function generateText(db, cfg, userId, { provider, model, label, ...rest }) { const ad = LLM[provider]; if (!ad) throw new Error(`Unknown language model provider: ${provider}`);
  const k = loadKey(db, cfg.masterKey, userId, provider, label) || {}; if (provider !== 'ollama' && !k.key) throw new Error(`No ${provider} API key saved. Add one under Settings → API keys.`);
  return ad.generate({ key: k.key, baseUrl: k.baseUrl || undefined, model, ...rest }); }
// parse JSON even if a model wraps it in prose or code fences
export function parseJsonLoose(s) { try { return JSON.parse(s); } catch {} const m = /```(?:json)?\s*([\s\S]*?)```/.exec(s) || /(\{[\s\S]*\}|\[[\s\S]*\])/.exec(s); if (m) { try { return JSON.parse(m[1]); } catch {} } throw new Error('The model did not return valid JSON'); }
