// Final soundtrack: cleaned voice + optional music (ducked under the voice) + cartoon sound effects, all made in the browser.
export const RATE = 48000;

function noiseBuf(ctx, sec) { const b = ctx.createBuffer(1, Math.ceil(sec * ctx.sampleRate), ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function env(g, t, a, peak, hold, rel) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel); }

// ---- synthesized SFX ----
const SFX = {
  whoosh(ctx, out, t, v = 0.25) { const n = ctx.createBufferSource(); n.buffer = noiseBuf(ctx, 0.6); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.22); f.frequency.exponentialRampToValueAtTime(700, t + 0.5); const g = ctx.createGain(); env(g, t, 0.12, v, 0.05, 0.33); n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + 0.6); },
  pop(ctx, out, t, v = 0.35) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(220, t + 0.08); const g = ctx.createGain(); env(g, t, 0.004, v, 0.01, 0.08); o.connect(g).connect(out); o.start(t); o.stop(t + 0.12); },
  ding(ctx, out, t, v = 0.22) { [1760, 2637, 3520].forEach((fr, i) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = fr; const g = ctx.createGain(); env(g, t, 0.003, v / (i + 1), 0.02, 0.9); o.connect(g).connect(out); o.start(t); o.stop(t + 1.0); }); },
  sparkle(ctx, out, t, v = 0.12) { for (let i = 0; i < 6; i++) SFX.ding(ctx, out, t + i * 0.05, v * (1 - i * 0.12)); },
  boing(ctx, out, t, v = 0.3) { const o = ctx.createOscillator(); o.type = 'triangle'; const lfo = ctx.createOscillator(); lfo.frequency.value = 14; const lg = ctx.createGain(); lg.gain.value = 40; lfo.connect(lg).connect(o.frequency); o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(420, t + 0.35); const g = ctx.createGain(); env(g, t, 0.01, v, 0.15, 0.3); o.connect(g).connect(out); o.start(t); lfo.start(t); o.stop(t + 0.5); lfo.stop(t + 0.5); },
  thud(ctx, out, t, v = 0.6) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18); const g = ctx.createGain(); env(g, t, 0.003, v, 0.03, 0.22); o.connect(g).connect(out); o.start(t); o.stop(t + 0.3); const n = ctx.createBufferSource(); n.buffer = noiseBuf(ctx, 0.2); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; const g2 = ctx.createGain(); env(g2, t, 0.002, v * 0.4, 0.01, 0.12); n.connect(f).connect(g2).connect(out); n.start(t); },
  drum(ctx, out, t, v = 0.55) { SFX.thud(ctx, out, t, v); const o = ctx.createOscillator(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.6); const g = ctx.createGain(); env(g, t, 0.005, v * 0.5, 0.05, 0.7); o.connect(g).connect(out); o.start(t); o.stop(t + 0.8); },
  swish(ctx, out, t, v = 0.3) { const n = ctx.createBufferSource(); n.buffer = noiseBuf(ctx, 0.3); const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.setValueAtTime(1200, t); f.frequency.exponentialRampToValueAtTime(5000, t + 0.15); const g = ctx.createGain(); env(g, t, 0.03, v, 0.02, 0.15); n.connect(f).connect(g).connect(out); n.start(t); },
  crowd(ctx, out, t, v = 0.12, len = 1.6) { // murmuring laughter: many short formant blips
    for (let k = 0; k < 9; k++) { const base = 180 + Math.random() * 200; for (let i = 0; i < Math.floor(len * 6); i++) { const tt = t + i / 6 + Math.random() * 0.06 + k * 0.013; const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(base * (1.1 - i * 0.01), tt); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700 + Math.random() * 500; f.Q.value = 4; const g = ctx.createGain(); env(g, tt, 0.015, v / 3 * (1 - i / (len * 7)), 0.04, 0.06); o.connect(f).connect(g).connect(out); o.start(tt); o.stop(tt + 0.14); } } },
  cheer(ctx, out, t, v = 0.18, len = 2) { const n = ctx.createBufferSource(); n.buffer = noiseBuf(ctx, len + 0.5); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.7; const g = ctx.createGain(); env(g, t, 0.25, v, len - 0.6, 0.6); n.connect(f).connect(g).connect(out); n.start(t); SFX.crowd(ctx, out, t, v * 0.8, len); },
  meow(ctx, out, t, v = 0.25) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(500, t); o.frequency.linearRampToValueAtTime(800, t + 0.15); o.frequency.linearRampToValueAtTime(450, t + 0.45); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1600, t + 0.15); f.frequency.linearRampToValueAtTime(700, t + 0.45); f.Q.value = 6; const g = ctx.createGain(); env(g, t, 0.05, v, 0.25, 0.15); o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + 0.5); },
};

// choose SFX events from the plan
export function sfxEvents(plan, world) {
  const ev = []; const sec = (f) => f / 30; let lastSet = null;
  plan.shots.forEach((s, i) => { const t = sec(s.a);
    if (i > 0 && s.set !== lastSet) ev.push([world === 'japan' ? 'drum' : 'whoosh', t]); else if (i > 0 && !s.part) ev.push(['swish', t, 0.12]);
    lastSet = s.set;
    if (s.fx === 'sparkle') ev.push(['sparkle', t + 0.2]); if (s.fx === 'confetti') ev.push(['pop', t + 0.05], ['pop', t + 0.18], ['pop', t + 0.3]); if (s.fx === 'puff') ev.push(['thud', t + 0.07]); if (s.fx === 'stars') ev.push(['boing', t + 0.1]); if (s.fx === 'text') ev.push(['pop', t + 0.15, 0.45]);
    if (s.crowd === 'laugh') ev.push(['crowd', t + 0.15, 0.14, Math.min(2.4, sec(s.b - s.a))]); if (s.crowd === 'cheer') ev.push(['cheer', t + 0.1, 0.16, Math.min(2.6, sec(s.b - s.a))]);
    for (const a of s.actors || []) { if (a.action === 'fall') { const f0 = sec(s.a + Math.round((s.b - s.a) * 0.3) + 8); ev.push(['thud', f0], ['boing', f0 + 0.1, 0.2]); } if (a.action === 'strike') ev.push(['swish', t + 0.3], ['swish', t + 1.3]); }
    if ((s.actors || []).some((a) => plan.cast.find((c) => c.id === a.cast)?.preset?.startsWith('cat.')) && i % 3 === 0) ev.push(['meow', t + 0.4, 0.14]);
  });
  return ev;
}

// voice envelope (for music ducking)
function envelope(ab, step = 0.05) { const d = ab.getChannelData(0), n = Math.floor(step * ab.sampleRate), out = []; for (let i = 0; i < d.length; i += n) { let s = 0; for (let j = i; j < Math.min(d.length, i + n); j++) s = Math.max(s, Math.abs(d[j])); out.push(s); } return out; }

export async function mixSoundtrack({ voice, music, plan, world, duration, musicVol = 0.22, sfx = true, voiceGain = 1 }) {
  const len = Math.ceil(duration * RATE); const ctx = new OfflineAudioContext(2, len, RATE);
  const master = ctx.createDynamicsCompressor(); master.threshold.value = -8; master.ratio.value = 6; master.attack.value = 0.003; master.release.value = 0.15; master.connect(ctx.destination);
  // voice chain: high-pass, gentle presence, de-ess, compressor
  if (voice) { const src = ctx.createBufferSource(); src.buffer = voice; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 85; const lo = ctx.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 180; lo.gain.value = -1.5; const pr = ctx.createBiquadFilter(); pr.type = 'peaking'; pr.frequency.value = 3200; pr.Q.value = 0.9; pr.gain.value = 2; const ds = ctx.createBiquadFilter(); ds.type = 'peaking'; ds.frequency.value = 7000; ds.Q.value = 2; ds.gain.value = -3;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -22; comp.ratio.value = 3.5; comp.attack.value = 0.005; comp.release.value = 0.12; comp.knee.value = 8;
    const pk = peakOf(voice); const g = ctx.createGain(); g.gain.value = voiceGain * 0.7 / Math.max(0.05, pk);
    src.connect(hp).connect(lo).connect(pr).connect(ds).connect(comp).connect(g).connect(master); src.start(0); }
  // music, looped, ducked under speech
  if (music) { const src = ctx.createBufferSource(); src.buffer = music; src.loop = true; const g = ctx.createGain(); const base = musicVol / Math.max(0.1, peakOf(music)) * 0.5;
    if (voice) { const E = envelope(voice); const pk = Math.max(...E) || 1; g.gain.setValueAtTime(base, 0); let cur = base; E.forEach((e, i) => { const tgt = e / pk > 0.08 ? base * 0.45 : base; if (Math.abs(tgt - cur) > 1e-4) { g.gain.setTargetAtTime(tgt, i * 0.05, tgt < cur ? 0.04 : 0.35); cur = tgt; } }); }
    else g.gain.value = base;
    g.gain.setTargetAtTime(0.0001, Math.max(0, duration - 1.2), 0.35);
    src.connect(g).connect(master); src.start(0); }
  if (sfx && plan) { const bus = ctx.createGain(); bus.gain.value = 0.8; bus.connect(master); for (const [name, t, v, l] of sfxEvents(plan, world)) if (SFX[name] && t < duration) SFX[name](ctx, bus, t, v, l); }
  const out = await ctx.startRendering(); loudnorm(out, -14); return out;
}
function peakOf(ab) { let p = 0; for (let c = 0; c < ab.numberOfChannels; c++) { const d = ab.getChannelData(c); for (let i = 0; i < d.length; i += 3) p = Math.max(p, Math.abs(d[i])); } return p || 1; }
// loudness normalisation (ITU BS.1770 K-weighting, gated) + soft limit at -1 dBFS
function kweight(x) { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const b0 = 1.53512485958697, b1 = -2.69169618940638, b2 = 1.19839281085285, a1 = -1.69065929318241, a2 = 0.73248077421585;
  for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  const z = new Float32Array(x.length); x1 = x2 = y1 = y2 = 0; const c1 = -1.99004745483398, c2 = 0.99007225036621;
  for (let i = 0; i < y.length; i++) { const v = y[i] - 2 * x1 + x2 - c1 * y1 - c2 * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; z[i] = v; } return z; }
export function measureLufs(ab) { const ch = []; for (let c = 0; c < ab.numberOfChannels; c++) ch.push(kweight(ab.getChannelData(c))); const n = Math.floor(0.4 * ab.sampleRate), hop = Math.floor(n / 4); const L = [];
  for (let i = 0; i + n <= ch[0].length; i += hop) { let s = 0; for (const d of ch) { let t = 0; for (let j = i; j < i + n; j++) t += d[j] * d[j]; s += t / n; } L.push(s); }
  const lk = (m) => -0.691 + 10 * Math.log10(m + 1e-12); const g1 = L.filter((m) => lk(m) > -70); if (!g1.length) return -70; const rel = lk(g1.reduce((a, b) => a + b, 0) / g1.length) - 10; const g2 = g1.filter((m) => lk(m) > rel); return lk(g2.reduce((a, b) => a + b, 0) / Math.max(1, g2.length)); }
function loudnorm(ab, target = -14) { const lufs = measureLufs(ab); const gain = Math.pow(10, (target - lufs) / 20); const ceil = Math.pow(10, -1 / 20), knee = 0.7 * ceil;
  for (let c = 0; c < ab.numberOfChannels; c++) { const d = ab.getChannelData(c); for (let i = 0; i < d.length; i++) { let x = d[i] * gain; const a = Math.abs(x); if (a > knee) x = Math.sign(x) * (knee + (ceil - knee) * Math.tanh((a - knee) / (ceil - knee))); d[i] = x; } } }
