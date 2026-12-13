// Frame compositor (dissolves, glow, captions) + video encoder (WebCodecs -> MP4, or WebM fallback).
import { FPS } from './plan.js';

// Talks to the 3D engine frame: directly when allowed, otherwise by messages (frames come back as images)
export class EngineLink {
  constructor(frame) { this.fr = frame; this.direct = null; this.pending = new Map(); this.n = 0; this.plan = null;
    this.onMsg = (e) => { if (e.source !== frame.contentWindow) return; const d = e.data; if (d && d.type === 'frame') { const r = this.pending.get(d.id); if (r) { this.pending.delete(d.id); r(d.bmp); } } }; window.addEventListener('message', this.onMsg); }
  init() { try { const w = this.fr.contentWindow; if (w.engine && w.document.getElementById('c')) this.direct = w; } catch (e) { this.direct = null; } }
  setPlan(pl) { this.plan = pl; this.dirty = true; }
  async render(f, sid) { if (this.direct) { this.direct.engine.render(f, sid); return this.direct.document.getElementById('c'); }
    const id = ++this.n; const msg = { type: 'render', f, sid, id }; if (this.dirty) { msg.plan = this.plan; this.dirty = false; }
    return new Promise((r) => { this.pending.set(id, r); this.fr.contentWindow.postMessage(msg, '*'); }); }
  close() { window.removeEventListener('message', this.onMsg); }
}
const done = (img) => { if (img && img.close) img.close(); };

export class Compositor {
  constructor(link, W, H) {
    this.link = link; this.W = W; this.H = H;
    this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H; this.g = this.out.getContext('2d', { alpha: false });
    this.tail = document.createElement('canvas'); this.tail.width = W; this.tail.height = H; this.tg = this.tail.getContext('2d', { alpha: false });
    this.small = document.createElement('canvas'); this.small.width = Math.round(W / 10); this.small.height = Math.round(H / 10); this.sg = this.small.getContext('2d');
  }
  // plan: engine plan (frames), words: [{w,s,e}]
  async frame(f, plan, opts = {}) {
    const { g, W, H } = this; const S = plan.shots; let i = S.findIndex((s) => f >= s.a && f <= s.b); if (i < 0) i = S.length - 1;
    const sh = S[i]; const D = i > 0 ? (S[i - 1].set !== sh.set ? 8 : 5) : 0; const inD = opts.dissolve !== false && i > 0 && f - sh.a < D;
    if (inD) { const t = await this.link.render(f, 'S' + (i - 1)); this.tg.drawImage(t, 0, 0, W, H); done(t); }
    const m = await this.link.render(f, 'S' + i); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(m, 0, 0, W, H); done(m);
    if (inD) { g.globalAlpha = 1 - (f - sh.a + 1) / (D + 1); g.drawImage(this.tail, 0, 0); g.globalAlpha = 1; }
    if (opts.glow !== false) { this.sg.drawImage(this.out, 0, 0, this.small.width, this.small.height); g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.16; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(this.small, 0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    if (opts.captions !== false) this.caption(f / FPS, plan.words || [], opts.capStyle);
    return this.out;
  }
  caption(t, words, style = 'white') {
    let k = -1; for (let j = 0; j < words.length; j++) { const w = words[j]; const next = words[j + 1]; const end = next && next.s - w.e < 0.35 ? next.s : w.e + 0.12; if (t >= w.s && t < end) { k = j; break; } }
    if (k < 0) return; const w = words[k]; const word = w.w.replace(/^["“(]+|["”),.;:]+$/g, ''); if (!word) return;
    const { g, W, H } = this; const age = (t - w.s) * FPS; const sc = age < 3 ? 0.88 + 0.12 * (age / 3) : 1; let size = 104 * W / 1080;
    g.save(); g.font = `${size}px Lilita`; let tw = g.measureText(word).width; if (tw > W * 0.86) { size *= W * 0.86 / tw; g.font = `${size}px Lilita`; }
    g.translate(W / 2, 1250 * H / 1920); g.scale(sc, sc); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = size * 0.2; g.strokeStyle = '#000'; g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = size * 0.12; g.shadowOffsetY = size * 0.05; g.strokeText(word, 0, 0); g.shadowColor = 'transparent';
    g.fillStyle = style === 'yellow' ? '#ffd23a' : '#ffffff'; g.fillText(word, 0, 0); g.restore();
  }
}

async function pickVideoCodec(W, H) {
  const tries = [
    { kind: 'mp4', cfg: { codec: 'avc1.640028', width: W, height: H, bitrate: W >= 1080 ? 10e6 : 6e6, framerate: FPS, avc: { format: 'avc' } }, muxCodec: 'avc' },
    { kind: 'mp4', cfg: { codec: 'avc1.4d0028', width: W, height: H, bitrate: W >= 1080 ? 10e6 : 6e6, framerate: FPS, avc: { format: 'avc' } }, muxCodec: 'avc' },
    { kind: 'mp4', cfg: { codec: 'avc1.42003e', width: W, height: H, bitrate: W >= 1080 ? 10e6 : 6e6, framerate: FPS, avc: { format: 'avc' } }, muxCodec: 'avc' },
    { kind: 'webm', cfg: { codec: 'vp09.00.40.08', width: W, height: H, bitrate: W >= 1080 ? 9e6 : 5e6, framerate: FPS }, muxCodec: 'V_VP9' },
    { kind: 'webm', cfg: { codec: 'vp8', width: W, height: H, bitrate: W >= 1080 ? 9e6 : 5e6, framerate: FPS }, muxCodec: 'V_VP8' },
  ];
  for (const t of tries) { try { const r = await VideoEncoder.isConfigSupported(t.cfg); if (r.supported) return t; } catch (e) {} }
  return null;
}
async function pickAudioCodec(kind, sampleRate) {
  const tries = kind === 'mp4' ? [{ codec: 'mp4a.40.2', mux: 'aac' }, { codec: 'opus', mux: 'opus' }] : [{ codec: 'opus', mux: 'A_OPUS' }];
  for (const t of tries) { const cfg = { codec: t.codec, sampleRate, numberOfChannels: 2, bitrate: 160000 }; try { const r = await AudioEncoder.isConfigSupported(cfg); if (r.supported) return { cfg, mux: t.mux }; } catch (e) {} }
  return null;
}

export function canExport() { return typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined'; }

// renders every frame and returns a Blob
async function makeWriter(W, H, audio, bitrate) {
  const vc = await pickVideoCodec(W, H); if (!vc) throw new Error('This browser cannot encode video. Please use Chrome or Edge (desktop or Android).');
  if (bitrate) vc.cfg.bitrate = bitrate;
  const ac = audio ? await pickAudioCodec(vc.kind, audio.sampleRate) : null; const M = vc.kind === 'mp4' ? window.Mp4Muxer : window.WebMMuxer;
  const muxer = new M.Muxer({ target: new M.ArrayBufferTarget(), video: { codec: vc.muxCodec, width: W, height: H, frameRate: FPS }, audio: ac ? { codec: ac.mux, numberOfChannels: 2, sampleRate: audio.sampleRate } : undefined, ...(vc.kind === 'mp4' ? { fastStart: 'in-memory' } : {}), firstTimestampBehavior: 'offset' });
  const st = { err: null }; const venc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: (e) => (st.err = e) }); venc.configure(vc.cfg);
  if (ac) { const aenc = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: (e) => (st.err = e) }); aenc.configure(ac.cfg);
    const sr = audio.sampleRate, N = audio.length, step = 4800, L = audio.getChannelData(0), R = audio.numberOfChannels > 1 ? audio.getChannelData(1) : L;
    for (let i = 0; i < N; i += step) { const n = Math.min(step, N - i); const buf = new Float32Array(n * 2); buf.set(L.subarray(i, i + n), 0); buf.set(R.subarray(i, i + n), n); const ad = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / sr * 1e6), data: buf }); aenc.encode(ad); ad.close(); }
    await aenc.flush(); aenc.close(); }
  return { venc, st, kind: vc.kind,
    async add(cv, f) { if (st.err) throw st.err; const vf = new VideoFrame(cv, { timestamp: Math.round(f * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); venc.encode(vf, { keyFrame: f % 60 === 0 }); vf.close(); while (venc.encodeQueueSize > 3 && !st.err && venc.state === 'configured') await new Promise((r) => setTimeout(r, 5)); if (st.err) throw st.err; },
    async finish() { await venc.flush(); venc.close(); muxer.finalize(); if (st.err) throw st.err; return new Blob([muxer.target.buffer], { type: vc.kind === 'mp4' ? 'video/mp4' : 'video/webm' }); },
    close() { try { venc.close(); } catch (e) {} } };
}

// renders every frame; returns { blob, review } — review is a small copy (540 wide) for sending to Claude
export async function exportVideo({ comp, plan, audio, opts = {}, onProgress = () => {}, cancelled = () => false, review = false }) {
  const { W, H } = comp; const main = await makeWriter(W, H, audio);
  let rev = null, rc = null, rg = null; if (review) { try { rc = document.createElement('canvas'); rc.width = 540; rc.height = 960; rg = rc.getContext('2d'); rev = await makeWriter(540, 960, audio, 1400000); } catch (e) { rev = null; } }
  const total = plan.total; const t0 = performance.now();
  try {
    for (let f = 0; f < total; f++) {
      if (cancelled()) throw new Error('cancelled');
      const cv = await comp.frame(f, plan, opts); await main.add(cv, f);
      if (rev) { try { rg.drawImage(cv, 0, 0, 540, 960); await rev.add(rc, f); } catch (e) { console.warn('review copy stopped', e); rev.close(); rev = null; } }
      if (f % 3 === 0) { const el = (performance.now() - t0) / 1000; onProgress(f / total, el / (f + 1) * (total - f - 1), cv); await new Promise((r) => setTimeout(r, 0)); }
    }
  } catch (e) { main.close(); if (rev) rev.close(); throw e; }
  const blob = await main.finish(); let small = null; if (rev) { try { small = await rev.finish(); } catch (e) { small = null; } }
  return { blob, review: small };
}
