// AI video generation providers (text/image → short clip). Hosted model marketplaces cover many models
// (Kling, Wan, Veo, Luma, Seedance…) through one API, so the model is a setting, not code.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(url, { method = 'GET', headers = {}, body, timeoutMs = 60000 } = {}) { const ac = new AbortController(); const t = setTimeout(() => ac.abort(), timeoutMs);
  try { const r = await fetch(url, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined, signal: ac.signal }); const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch {}
    if (!r.ok) throw new Error(`${r.status} ${(j && (j.detail || j.error?.message || j.error || j.message)) || txt.slice(0, 200)}`); return j; } finally { clearTimeout(t); } }
const firstUrl = (o) => { if (!o) return null; if (typeof o === 'string') return /^https?:\/\//.test(o) ? o : null; if (Array.isArray(o)) { for (const x of o) { const u = firstUrl(x); if (u) return u; } return null; } for (const k of ['video', 'url', 'output', 'videos']) { const u = firstUrl(o[k]); if (u) return u; } return null; };
export const VIDEO = {
  replicate: { label: 'Replicate', defaultModel: 'kwaivgi/kling-v2.1',
    async check({ key, baseUrl = 'https://api.replicate.com' }) { const j = await call(`${baseUrl}/v1/account`, { headers: { authorization: `Bearer ${key}` } }); return `Signed in as ${j.username || 'account'}`; },
    async generate({ key, baseUrl = 'https://api.replicate.com', model, prompt, imageUrl, seconds = 5, aspect = '16:9', onProgress, isCancelled, pollMs = 4000 }) {
      const input = { prompt, duration: seconds, aspect_ratio: aspect, ...(imageUrl ? { start_image: imageUrl } : {}) };
      let p = await call(`${baseUrl}/v1/models/${model}/predictions`, { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: { input } });
      for (let i = 0; i < 900 && !['succeeded', 'failed', 'canceled'].includes(p.status); i++) { if (await isCancelled?.()) { await call(`${baseUrl}/v1/predictions/${p.id}/cancel`, { method: 'POST', headers: { authorization: `Bearer ${key}` } }).catch(() => {}); throw new Error('cancelled'); }
        await sleep(pollMs); p = await call(`${baseUrl}/v1/predictions/${p.id}`, { headers: { authorization: `Bearer ${key}` } }); onProgress?.(Math.min(0.9, 0.05 + i * 0.01), p.status); }
      if (p.status !== 'succeeded') throw new Error(`Video generation ${p.status}: ${p.error || ''}`); const url = firstUrl(p.output); if (!url) throw new Error('Provider returned no video URL'); return { url, providerId: p.id }; } },
  fal: { label: 'fal.ai', defaultModel: 'fal-ai/kling-video/v2.1/standard/text-to-video',
    async check({ key, baseUrl = 'https://queue.fal.run' }) { await call(`${baseUrl}/fal-ai/kling-video/requests/00000000-0000-0000-0000-000000000000/status`, { headers: { authorization: `Key ${key}` } }).catch((e) => { if (/^(401|403)/.test(e.message)) throw new Error('fal.ai rejected the key'); }); return 'Key accepted by fal.ai'; },
    async generate({ key, baseUrl = 'https://queue.fal.run', model, prompt, imageUrl, seconds = 5, aspect = '16:9', onProgress, isCancelled, pollMs = 4000 }) { const H = { authorization: `Key ${key}` };
      const sub = await call(`${baseUrl}/${model}`, { method: 'POST', headers: H, body: { prompt, duration: String(seconds), aspect_ratio: aspect, ...(imageUrl ? { image_url: imageUrl } : {}) } });
      const statusUrl = sub.status_url || `${baseUrl}/${model}/requests/${sub.request_id}/status`, resUrl = sub.response_url || `${baseUrl}/${model}/requests/${sub.request_id}`;
      for (let i = 0; i < 900; i++) { if (await isCancelled?.()) { await call(sub.cancel_url || `${resUrl}/cancel`, { method: 'PUT', headers: H }).catch(() => {}); throw new Error('cancelled'); }
        const s = await call(statusUrl, { headers: H }); onProgress?.(Math.min(0.9, 0.05 + i * 0.01), s.status); if (s.status === 'COMPLETED') break; if (s.status === 'FAILED' || s.error) throw new Error('Video generation failed: ' + (s.error || '')); await sleep(pollMs); }
      const r = await call(resUrl, { headers: H }); const url = firstUrl(r); if (!url) throw new Error('Provider returned no video URL'); return { url, providerId: sub.request_id }; } },
};
