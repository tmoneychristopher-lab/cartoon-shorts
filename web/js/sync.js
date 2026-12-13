// Voice sync: finds when each script word is spoken in the user's recording.
// 1) Auto (Whisper AI, runs in the browser, ~40 MB download the first time)  2) Quick (speech/silence detection, instant)
import { tokenize } from './plan.js';

export async function decodeFile(file) {
  const buf = await file.arrayBuffer(); const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const ab = await ctx.decodeAudioData(buf.slice(0)); ctx.close(); return ab;
}
export async function resample(ab, rate, channels = 1) {
  const oc = new OfflineAudioContext(channels, Math.ceil(ab.duration * rate), rate); const s = oc.createBufferSource(); s.buffer = ab; s.connect(oc.destination); s.start(); return oc.startRendering();
}
const norm = (w) => w.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]/g, '');

// --- speech / silence detection ---
export function speechSegments(ab, { win = 0.02, minGap = 0.16, minLen = 0.06 } = {}) {
  const d = ab.getChannelData(0), sr = ab.sampleRate, n = Math.floor(win * sr), E = [];
  for (let i = 0; i + n <= d.length; i += n) { let s = 0; for (let j = i; j < i + n; j++) s += d[j] * d[j]; E.push(Math.sqrt(s / n)); }
  const sorted = [...E].sort((a, b) => a - b); const floor = sorted[Math.floor(sorted.length * 0.1)] || 0, peak = sorted[Math.floor(sorted.length * 0.95)] || 1;
  const th = floor + (peak - floor) * 0.12; const segs = []; let on = -1;
  E.forEach((e, i) => { if (e > th && on < 0) on = i; if (e <= th && on >= 0) { segs.push([on * win, i * win]); on = -1; } }); if (on >= 0) segs.push([on * win, E.length * win]);
  const merged = []; for (const s of segs) { const l = merged[merged.length - 1]; if (l && s[0] - l[1] < minGap) l[1] = s[1]; else merged.push([...s]); }
  return merged.filter((s) => s[1] - s[0] >= minLen);
}

// --- quick sync: phrases (split at punctuation) are matched to the pauses in your voice, words spread inside each phrase ---
export function quickSync(script, ab) {
  const words = tokenize(script); if (!words.length) return [];
  let segs = speechSegments(ab); if (!segs.length) segs = [[0, ab.duration]];
  const wW = (w) => Math.max(2, norm(w).length) + 1.5;
  // phrases
  const ph = []; let cur = []; words.forEach((w, i) => { cur.push(i); if (/[.!?…]["”]?$/.test(w) || i === words.length - 1) { ph.push(cur); cur = []; } });
  const pw = ph.map((p) => p.reduce((n, i) => n + wW(words[i]), 0)); const K = ph.length;
  const strong = ph.map((p) => /[.!?…]["”]?$/.test(words[p[p.length - 1]]));
  // speech time helpers
  const M = segs.length; const cum = [0]; segs.forEach(([a, b]) => cum.push(cum[cum.length - 1] + b - a)); const totalSpeech = cum[M]; const rate = totalSpeech / pw.reduce((a, b) => a + b, 0);
  // DP: phrase k ends at the end of segment j (boundaries only at pauses). cost = squared error of phrase speech length.
  const INF = 1e18; const D = Array.from({ length: K + 1 }, () => new Float64Array(M + 1).fill(INF)), B = Array.from({ length: K + 1 }, () => new Int32Array(M + 1).fill(-1)); D[0][0] = 0;
  for (let k = 1; k <= K; k++) { const exp = pw[k - 1] * rate; for (let j = k; j <= M - (K - k); j++) { for (let i = k - 1; i < j; i++) { if (D[k - 1][i] >= INF) continue; const len = cum[j] - cum[i]; let c = (len - exp) * (len - exp); if (k < K) { const gap = segs[j] ? segs[j][0] - segs[j - 1][1] : 0; c -= 3 * Math.min(0.8, gap); } const v = D[k - 1][i] + c; if (v < D[k][j]) { D[k][j] = v; B[k][j] = i; } } } }
  let ends = []; if (D[K][M] < INF) { let j = M; for (let k = K; k >= 1; k--) { ends.unshift(j); j = B[k][j]; } }
  const out = new Array(words.length);
  const realAt = (st) => { for (let j = 0; j < M; j++) if (st <= cum[j + 1] + 1e-9) return segs[j][0] + (st - cum[j]); return segs[M - 1][1]; };
  if (ends.length !== K) { // fewer pauses than phrases: plain proportional spread
    const W = words.reduce((n, w) => n + wW(w), 0); let c = 0; words.forEach((w, i) => { const s0 = realAt(c / W * totalSpeech); c += wW(w); out[i] = { w, s: s0, e: realAt(c / W * totalSpeech) }; });
  } else { let j0 = 0; ph.forEach((p, k) => { const j1 = ends[k]; const a = cum[j0], len = cum[j1] - cum[j0]; let c = 0; p.forEach((i) => { const s0 = realAt(a + c / pw[k] * len + 1e-6); c += wW(words[i]); out[i] = { w: words[i], s: s0, e: realAt(a + c / pw[k] * len - 1e-6) }; }); j0 = j1; }); }
  return out.map((o) => ({ w: o.w, s: +o.s.toFixed(3), e: +Math.max(o.s + 0.08, o.e).toFixed(3) }));
}

// --- auto sync with Whisper (transformers.js) ---
let asr = null;
export async function whisperSync(script, ab, onStatus = () => {}, model = 'Xenova/whisper-tiny.en') {
  onStatus('Loading speech AI (first time ~40 MB)…');
  const tf = await import(window.TAOWAK_TF ? new URL(window.TAOWAK_TF + 'transformers.min.js', location.href).href : 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1');
  if (window.TAOWAK_TF) { tf.env.backends.onnx.wasm.wasmPaths = new URL(window.TAOWAK_TF, location.href).href; tf.env.backends.onnx.wasm.numThreads = 1; }
  try { if (!window.caches) tf.env.useBrowserCache = false; } catch (e) { tf.env.useBrowserCache = false; }
  if (window.TAOWAK_MODEL_PATH) { tf.env.allowLocalModels = true; tf.env.localModelPath = new URL(window.TAOWAK_MODEL_PATH, location.href).href; tf.env.allowRemoteModels = false; } else tf.env.allowLocalModels = false;
  if (!asr) asr = await tf.pipeline('automatic-speech-recognition', model, { progress_callback: (p) => { if (p.status === 'progress' && p.total) onStatus(`Downloading AI: ${Math.round(p.loaded / p.total * 100)}%`); } });
  onStatus('Listening to your voice…');
  const mono = await resample(ab, 16000, 1); const out = await asr(mono.getChannelData(0), { return_timestamps: 'word', chunk_length_s: 30, stride_length_s: 5 });
  const rec = (out.chunks || []).map((c) => ({ w: c.text.trim(), s: c.timestamp[0], e: c.timestamp[1] ?? c.timestamp[0] + 0.3 })).filter((c) => norm(c.w));
  onStatus(`Heard ${rec.length} words, matching to your script…`);
  return alignToScript(script, rec, ab.duration);
}

// align recognised words to script words (edit-distance alignment), fill gaps by interpolation
export function alignToScript(script, rec, duration) {
  const sw = tokenize(script); const A = sw.map(norm), B = rec.map((r) => norm(r.w)); const n = A.length, m = B.length;
  const sim = (a, b) => { if (a === b) return 2; if (!a || !b) return -1; if (a.length > 3 && b.length > 3 && (a.startsWith(b.slice(0, 3)) || b.startsWith(a.slice(0, 3)))) return 1; return -1; };
  const D = Array.from({ length: n + 1 }, () => new Float32Array(m + 1)), P = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
  for (let i = 1; i <= n; i++) { D[i][0] = -i; P[i][0] = 1; } for (let j = 1; j <= m; j++) { D[0][j] = -j; P[0][j] = 2; }
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) { const d = D[i - 1][j - 1] + sim(A[i - 1], B[j - 1]), u = D[i - 1][j] - 1, l = D[i][j - 1] - 1; if (d >= u && d >= l) { D[i][j] = d; P[i][j] = 0; } else if (u >= l) { D[i][j] = u; P[i][j] = 1; } else { D[i][j] = l; P[i][j] = 2; } }
  const map = new Array(n).fill(null); let i = n, j = m;
  while (i > 0 && j > 0) { const p = P[i][j]; if (p === 0) { if (sim(A[i - 1], B[j - 1]) > 0) map[i - 1] = rec[j - 1]; i--; j--; } else if (p === 1) i--; else j--; }
  const out = sw.map((w, k) => ({ w, s: map[k] ? map[k].s : null, e: map[k] ? map[k].e : null }));
  // interpolate missing
  for (let k = 0; k < n; k++) if (out[k].s === null) { let a = k - 1; while (a >= 0 && out[a].s === null) a--; let b = k + 1; while (b < n && out[b].s === null) b++;
    const t0 = a >= 0 ? out[a].e : 0, t1 = b < n ? out[b].s : duration; const cnt = b - a - 1, idx = k - a - 1, step = (t1 - t0) / Math.max(1, cnt); out[k].s = t0 + step * idx; out[k].e = t0 + step * (idx + 0.9); }
  out.forEach((o) => { o.s = +o.s.toFixed(3); o.e = +Math.max(o.s + 0.06, o.e).toFixed(3); });
  return out;
}
