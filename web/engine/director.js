// Director: turns a simple scene plan (what the website edits) into camera, actors, lights, FX for each frame.
import { WORLDS } from './worlds.js';
import { PRESETS, LIGHTS } from './presets.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const hsh = (n) => { const s = Math.sin(n * 127.1 + 1.7) * 43758.5453; return s - Math.floor(s); };
const rot = ([x, z], a) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
const norm2 = ([x, z]) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };

export function makeDirector(WD, worldId, getPlan, T) {
  const WLD = WORLDS[worldId]; const plan = () => getPlan();
  const FPS = 30;
  // ---------- set frames (origin + axes) ----------
  const frameOf = (setId, f = 0) => {
    const st = WLD.sets[setId] || Object.values(WLD.sets)[0];
    if (st.road) { const a = WD.roadAt(st.road[0], st.road[1]); const r = [a.r[0], a.r[1]]; const cd = st.camSide === 'road' ? (st.road[1] < 0 ? r : [-r[0], -r[1]]) : (st.road[1] < 0 ? [-r[0], -r[1]] : r); return { st, o: [a.p[0], 0, a.p[2]], ex: [cd[1], -cd[0]], ez: cd, y: 0, camDir: cd, road: a }; }
    let y = st.at[1] === 'DECK' ? WD.DECK : st.at[1]; if (st.bob && WD.shipBob) y += WD.shipBob(f / 30 + 1.3);
    const cd = norm2([st.cam[0], st.cam[2]]);
    return { st, o: [st.at[0], y, st.at[2]], ex: [cd[1], -cd[0]], ez: cd, y, camDir: cd };
  };
  const place = (fr, [sx, sz]) => [fr.o[0] + fr.ex[0] * sx + fr.ez[0] * sz, fr.o[2] + fr.ex[1] * sx + fr.ez[1] * sz];
  const camDir = (fr) => (fr.camDir ? fr.camDir : fr.ez);

  // ---------- timing ----------
  const shotList = () => plan().shots || [];
  const total = () => plan().total || 300;
  const shotAt = (f, sid) => { const L = shotList(); if (sid) { const i = +sid.slice(1); return { ...L[i], id: sid, idx: i }; } let i = L.findIndex((s) => f >= s.a && f <= s.b); if (i < 0) i = f < (L[0]?.a ?? 0) ? 0 : L.length - 1; return { ...L[i], id: 'S' + i, idx: i }; };
  const castById = (id) => (plan().cast || []).find((c) => c.id === id);
  const wordAt = (t) => { const W = plan().words || []; for (const w of W) if (t >= w.s && t <= w.e + 0.02) return w; return null; };

  // ---------- actor positions for a shot ----------
  const actorPos = (S, a, f) => {
    const fr = frameOf(S.set, f); const st = fr.st; const sp = st.spots[a.spot] || st.spots.C || [0, 0];
    let [x, z] = place(fr, sp); let y = sp[2] !== undefined ? sp[2] : fr.y;
    if (a.action === 'walkin' || a.action === 'walkout') { const side = sp[0] >= 0 ? 1 : -1; const u = a.action === 'walkin' ? 1 - smooth(ramp(f, S.a, S.a + 40)) : smooth(ramp(f, S.b - 45, S.b)); const off = side * 3.2 * u; x += fr.ex[0] * off; z += fr.ex[1] * off; }
    return [x, y, z];
  };
  const subjects = (S, f) => (S.actors || []).filter((a) => castById(a.cast)).map((a) => ({ a, p: actorPos(S, a, f) }));

  // ---------- camera ----------
  const camAt = (f, S) => {
    const fr = frameOf(S.set, f), st = fr.st, lim = st.limits || {}; const subs = subjects(S, f); const seed = S.idx * 7.31 + 1;
    const u = (f - S.a) / Math.max(1, S.b - S.a);
    // drive set: chase camera on the hero car
    if (st.drive) { const car = driveCar(S, f); if (car) { const a = WD.roadAt(car.s, car.lane); const back = S.camera === 'side' || S.camera === 'close' ? 0 : 1; const side = S.camera === 'wide' ? 8 : 4.2; const p = [a.p[0] - a.t[0] * 6 * back + a.r[0] * side, 1.6 + (S.camera === 'high' ? 4 : 0), a.p[2] - a.t[1] * 6 * back + a.r[1] * side]; return { pos: p, look: [a.p[0] + a.t[0] * 2, 0.9, a.p[2] + a.t[1] * 2], fov: 46, roll: 0, flash: 0, shadowAt: a.p }; } }
    let center = subs.length ? [subs.reduce((s, o) => s + o.p[0], 0) / subs.length, subs.reduce((s, o) => s + o.p[1], 0) / subs.length, subs.reduce((s, o) => s + o.p[2], 0) / subs.length] : [...fr.o];
    const focus = subs.find((o) => o.a.cast === S.focus) || subs[0]; let type = S.camera || 'auto';
    if (type === 'auto') { const n = subs.length; type = S.idx === 0 ? 'wide' : S.part === 1 ? (n > 1 ? 'close' : 'medium') : n === 0 ? 'wide' : n === 1 ? (S.idx % 2 ? 'close' : 'medium') : (S.idx % 3 === 2 ? 'side' : 'medium'); }
    let dir = camDir(fr); let ang = (hsh(seed) - 0.5) * 0.5; if (type === 'side') ang = (hsh(seed) > 0.5 ? 1 : -1) * 0.7; if (type === 'orbit') ang = lerp(-0.35, 0.35, smooth(u));
    dir = rot(dir, ang);
    const vf = { wide: 48, medium: 42, close: 36, low: 46, high: 46, side: 42, orbit: 42 }[type] || 42; const hf = 2 * Math.atan(Math.tan(vf * Math.PI / 360) * 9 / 16);
    let spread = 0; for (const o of subs) for (const p of subs) spread = Math.max(spread, Math.hypot(o.p[0] - p.p[0], o.p[2] - p.p[2]));
    let tgt = center, dist, h, ly;
    const baseY = center[1];
    if (type === 'close' && focus) { tgt = focus.p; h = 1.5; ly = focus.a.action === 'sit' || focus.a.action === 'sleep' ? 0.75 : 1.05; }
    else if (type === 'low') { dist = Math.max(3.0, (spread + 1.2) / (2 * Math.tan(hf / 2))); h = 0.55; ly = 1.45; }
    else if (type === 'high') { dist = Math.max(4.5, (spread + 2) / (2 * Math.tan(hf / 2))); h = 4.4; ly = 0.6; }
    else if (type === 'wide') { dist = Math.max(5.2, (spread + 2.6) / (2 * Math.tan(hf / 2))); h = 2.3; ly = 1.0; }
    else { dist = Math.max(2.8, (spread + 1.5) / (2 * Math.tan(hf / 2))); h = 1.5; ly = 1.0; }
    if (type === 'close') dist = 2.7;
    dist = clamp(dist, lim.minDist ?? 1.5, lim.maxDist ?? 20);
    if (lim.minH) h = Math.max(h, lim.minH);
    dist *= lerp(1.04, 0.95, smooth(u));
    const drift = (hsh(seed + 3) - 0.5) * 0.35 * u; const perp = [dir[1], -dir[0]];
    let pos = [tgt[0] + dir[0] * dist + perp[0] * drift, baseY + h, tgt[2] + dir[1] * dist + perp[1] * drift];
    if (lim.circle) { const [cx, cz, R] = lim.circle; const dx = pos[0] - cx, dz = pos[2] - cz, d = Math.hypot(dx, dz); if (d > R) { pos[0] = cx + dx / d * R; pos[2] = cz + dz / d * R; } }
    if (lim.box) { const [x0, x1, z0, z1] = lim.box; pos[0] = clamp(pos[0], x0, x1); pos[2] = clamp(pos[2], z0, z1); }
    // widen the lens if the room is too small to fit everyone
    let fov = vf; if (type !== 'close' && subs.length > 1) { const dd = Math.hypot(pos[0] - tgt[0], pos[2] - tgt[2]); const halfW = spread / 2 + 0.55; const needH = 2 * Math.atan(halfW / Math.max(0.5, dd)); if (needH > hf) fov = Math.min(78, 2 * Math.atan(Math.tan(needH / 2) * 16 / 9) * 180 / Math.PI); }
    const n = (k) => Math.sin(f * 0.031 + k) * 0.6 + Math.sin(f * 0.057 + k * 2.1) * 0.4;
    const look = [tgt[0] + n(1) * 0.01, baseY + ly + n(2) * 0.008, tgt[2] + n(3) * 0.01]; pos = [pos[0] + n(5) * 0.015, pos[1] + n(6) * 0.01, pos[2] + n(7) * 0.012];
    return { pos, look, fov, roll: n(4) * 0.25, flash: 0, shadowAt: [fr.o[0], fr.y, fr.o[2]] };
  };
  const dofAt = (f, S, C) => { const d = Math.hypot(C.pos[0] - C.look[0], C.pos[1] - C.look[1], C.pos[2] - C.look[2]); return d > 8 ? { focus: 25, cinf: 0 } : { focus: d, cinf: 5 }; };
  const lightFor = (S) => { const st = (WLD.sets[S.set] || Object.values(WLD.sets)[0]); const name = S.light && LIGHTS[worldId][S.light] ? S.light : st.lights[0]; return LIGHTS[worldId][name]; };
  // ---------- road cars ----------
  const driveCar = (S, f) => { const d = (S.actors || []).find((a) => a.action === 'drive'); if (!d) return null; const st = WLD.sets[S.set]; const car = castById(d.cast)?.car || 'c1'; return { name: car, s: st.road[0] + (f - S.a) * 0.55, lane: 1.75 }; };
  const worldAt = (f, S) => {
    const st = WLD.sets[S.set] || Object.values(WLD.sets)[0]; const L = lightFor(S);
    const W = { ...JSON.parse(JSON.stringify(WLD.base)), ...(st.base || {}), ...WLD.fromLight(L) };
    if (worldId === 'road') { W.cars = {}; const car = driveCar(S, f); if (car) W.cars[car.name] = { s: car.s, lane: car.lane }; if (st.road && !st.drive) W.cars.c2 = { s: st.road[0] + 9, lane: 1.75 }; W.lit = L === LIGHTS.road.night ? 0.25 : 1; }
    return W;
  };
  // ---------- actors ----------
  const ARMS = { idle: ['hip', 'hip'], talk: ['hip', 'hip'], laugh: ['mouth', 'point'], shock: ['up', 'up'], think: ['chin', 'hip'], point: ['hip', 'point'], wave: ['hip', 'wave'], cheer: ['up', 'up'], angry: ['cross', 'cross'], sly: ['chin', 'hip'], sad: ['hang', 'hang'], bow: ['hang', 'hang'], walkin: ['hang', 'hang'], walkout: ['hang', 'hang'], fall: ['up', 'up'], sit: ['hang', 'hip'], sleep: ['hang', 'hang'], strike: ['hip', 'holdUp'], drive: ['holdUp', 'hold'] };
  const EXPR = { idle: 'smile', talk: 'smile', laugh: 'laugh', shock: 'shock', think: 'think', point: 'smirk', wave: 'beam', cheer: 'beam', angry: 'angry', sly: 'sly', sad: 'nervous', bow: 'smile', walkin: 'smile', walkout: 'smile', fall: 'shock', sit: 'smile', sleep: 'sleepy', strike: 'angry', drive: 'grin' };
  const blinkAt = (f, seed) => { const per = 70 + (seed * 37) % 60, ph = (f + seed * 23) % per; return ph < 3; };
  const flap = (f) => [0, 0.6, 1, 0.4, 0.8, 0.2][Math.floor(f / 3) % 6];
  const human = (id, o, op, x, y, z, ex = {}) => ({ id, key: id + JSON.stringify(o) + JSON.stringify(op), draw: (g) => { g.translate(300, 975); T.rick(g, o, op); }, x, y, z, s: ex.s || 1, ground: ex.ground ?? y, blob: ex.blob, roll: ex.roll, small: ex.small });
  const animal = (id, kind, o, op, x, y, z, ex = {}) => ({ id, small: true, key: id + kind + JSON.stringify(o) + JSON.stringify(op), draw: (g) => { g.translate(300, 975); g.scale(kind === 'cat' ? 1.6 : 1.5, kind === 'cat' ? 1.6 : 1.5); (kind === 'cat' ? T.cat : T.rat)(g, o, op); }, x, y, z, s: ex.s ?? (kind === 'cat' ? 0.62 : 0.45), ground: y, blob: ex.blob, flip: ex.flip, roll: ex.roll });
  const TXT = (id, text, x, y, z, s, col = '#ffd23a') => ({ id, key: 'txt' + text + col, draw: (g) => { g.translate(300, 560); g.font = '200px Lilita'; g.textAlign = 'center'; g.lineWidth = 24; g.strokeStyle = '#241726'; g.strokeText(text, 0, 0); g.fillStyle = col; g.fillText(text, 0, 0); }, x, y, z, s, blob: false, order: 5 });

  const actorsAt = (f, S) => {
    const out = []; const t = f / FPS; const subs = subjects(S, f); const fr = frameOf(S.set, f); const cam = camAt(f, S);
    const w = wordAt(t); const speaking = S.speaker ? S.speaker : (subs.find((o) => o.a.action === 'talk')?.a.cast ?? null);
    const toCamX = (p) => { const dx = p[0] - cam.pos[0], dz = p[2] - cam.pos[2]; const fx = cam.look[0] - cam.pos[0], fz = cam.look[2] - cam.pos[2]; return dx * fz - dz * fx; };
    subs.forEach((o, i) => {
      const a = o.a, c = castById(a.cast), pr = (c.o ? { o: c.o, animal: c.animal } : PRESETS[c.preset]); if (!pr) return; let [x, y, z] = o.p; const act = a.action || 'idle';
      const others = subs.filter((p) => p !== o); let look = 0; if (others.length) { const d = toCamX(others[0].p) - toCamX(o.p); look = d > 0 ? -0.5 : 0.5; } if (S.lookCam) look = 0;
      const k = i * 3.7 + S.idx;
      if (pr.animal) { const kind = pr.animal; const op = { pose: act === 'walkin' || act === 'walkout' ? (kind === 'cat' ? 'walk' : 'run') : act === 'angry' || act === 'strike' ? (kind === 'cat' ? 'pounce' : 'run') : 'sit', t: q(f * 0.35 + i, 1), look: q(look, 1), blink: blinkAt(f, i + 3), expr: act === 'angry' || act === 'strike' ? 'angry' : act === 'shock' ? 'shock' : null };
        out.push(animal('a_' + a.cast, kind, pr.o, op, x, y, z, { flip: look > 0 })); return; }
      const [L0, R0] = ARMS[act] || ARMS.idle; let L = L0, R = R0; const op = { expr: EXPR[act] || 'smile', look: q(look, 1), blink: blinkAt(f, i + 1) };
      if (a.mood) op.expr = a.mood;
      if (c.prop) { if (R === 'hip' || R === 'hold' || R === 'hang') { R = 'holdUp'; op.propR = c.prop; } else if (L === 'hip' || L === 'hang') { L = 'holdUp'; op.propL = c.prop; } }
      if (act === 'talk') { const g = Math.floor((f - S.a) / 45 + i) % 3; R = c.prop ? R : ['hip', 'point', 'wave'][g]; if (g === 1 && !c.prop) op.expr = 'smirk'; }
      if (act === 'laugh') { op.headTilt = q(Math.sin(f * 0.5 + k) * 7, 1); op.squash = q(Math.abs(Math.sin(f * 0.55 + k)) * 0.04, 2); }
      else op.headTilt = q(Math.sin(f * 0.05 + k) * 3, 1);
      if (act === 'cheer') y += Math.abs(Math.sin(f * 0.25 + k)) * 0.12;
      if (act === 'shock') op.squash = f - S.a < 6 ? 0.06 : 0;
      if (act === 'walkin' || act === 'walkout') { const moving = act === 'walkin' ? f - S.a < 40 : f > S.b - 45; if (moving) op.walk = q((f * 0.07) % 1, 2); }
      if (act === 'strike') { const cyc = ((f - S.a) % 30) / 30; const u = cyc < 0.3 ? cyc / 0.3 : cyc < 0.6 ? 1 : 1 - (cyc - 0.6) / 0.4; R = { a: 'holdUp', b: 'up', t: q(u, 2) }; if (!op.propR) op.propR = c.prop || null; }
      if (act === 'sit' || act === 'sleep') op.pose = 'sit';
      if (act === 'sleep') op.blink = true;
      let roll = 0; if (act === 'bow') roll = -0.22 * Math.sin(Math.PI * clamp((f - S.a - 6) / 30));
      if (act === 'fall') { const f0 = S.a + Math.round((S.b - S.a) * 0.3); const fl = smooth(ramp(f, f0, f0 + 10)); if (fl > 0.55) op.pose = 'sit'; else roll = (look > 0 ? -1 : 1) * fl * 0.9; }
      if (speaking === a.cast && w && act !== 'sleep') op.talk = q(flap(f), 1);
      op.L = L; op.R = R;
      out.push(human('h_' + a.cast, { ...pr.o, ...(c.look || {}) }, op, x, y, z, { roll, s: c.scale || 1 }));
      if (act === 'sleep') for (let kz = 0; kz < 3; kz++) { const ph = ((f - S.a) / 40 + kz / 3) % 1; out.push(TXT('z' + kz, 'Z', x + 0.3 + ph * 0.4, y + 1.9 + ph * 0.8, z, 0.22 + ph * 0.1, '#ffffff')); }
    });
    // crowd extras
    if (S.crowd && S.crowd !== 'none') { const st = fr.st; const ex = plan().extras || []; const pool = ex.length ? ex : Object.keys(PRESETS).filter((k) => PRESETS[k].world === worldId && !(plan().cast || []).some((c) => c.preset === k));
      (st.crowd || []).forEach((cs, i) => { if (!pool.length) return; const [x, z] = st.crowdAbs ? [fr.o[0] + cs[0], fr.o[2] + cs[1]] : place(fr, cs); const y = cs[2] ?? fr.y; const pe = pool[i % pool.length]; const pr = typeof pe === 'string' ? PRESETS[pe] : pe; const m = S.crowd; const op = { expr: m === 'laugh' ? 'laugh' : m === 'shock' ? 'shock' : m === 'cheer' ? 'beam' : 'smile', L: m === 'cheer' ? 'up' : m === 'laugh' ? 'mouth' : 'hang', R: m === 'cheer' ? 'up' : m === 'laugh' && i % 2 ? 'point' : 'hip', look: q(hsh(i) - 0.5, 1), blink: blinkAt(f, i + 9) };
        if (m === 'laugh' || m === 'cheer') { op.headTilt = q(Math.sin(f * 0.5 + i) * 7, 1); op.squash = q(Math.abs(Math.sin(f * 0.55 + i)) * 0.04, 2); } if (cs[3] === 'sit') op.pose = 'sit';
        out.push(human('cr' + i, pr.o, op, x, y, z, { small: true, ground: y })); }); }
    // driver
    const car = driveCar(S, f); if (car) { const d = (S.actors || []).find((a) => a.action === 'drive'); const c = castById(d.cast); const pr = (c.o ? { o: c.o, animal: c.animal } : PRESETS[c.preset]); const CAR = WD.cars[car.name]; const a = WD.roadAt(car.s, car.lane); const yaw = a.yaw; const l = CAR.userData.seat; const cs = Math.cos(yaw), sn = Math.sin(yaw); const p = [a.p[0] + l[0] * cs + l[2] * sn, l[1], a.p[2] - l[0] * sn + l[2] * cs];
      const i = out.findIndex((o) => o.id === 'h_' + d.cast); if (i >= 0) out.splice(i, 1); out.push(human('h_' + d.cast, pr.o, { pose: 'sit', expr: 'grin', L: 'holdUp', propL: 'steering', R: 'hold', look: 0.3, talk: speaking === d.cast && w ? q(flap(f), 1) : 0, blink: blinkAt(f, 2) }, p[0], p[1], p[2], { s: 0.74, blob: false })); }
    // big text
    if (S.fx === 'text' && S.text) { const tp = subs.length ? subs.reduce((s, o) => [s[0] + o.p[0] / subs.length, 0, s[2] + o.p[2] / subs.length], [0, 0, 0]) : fr.o; const pop = smooth(ramp(f, S.a + 4, S.a + 10)); out.push(TXT('bigtxt', S.text.slice(0, 14), tp[0], (subs[0]?.p[1] ?? fr.y) + 0.9, tp[2] - 0.3, Math.max(0.05, pop) * (S.text.length > 6 ? 0.7 : 1.0))); }
    return out;
  };
  // ---------- FX ----------
  const fxAt = (f, S) => {
    const o = []; const P_ = (type, x, y, z, ex = {}) => o.push({ type, x, y, z, ...ex }); const subs = subjects(S, f); const fr = frameOf(S.set, f);
    const foc = (subs.find((s) => s.a.cast === S.focus) || subs[0])?.p || fr.o; const fx = S.fx || 'none';
    const stars = (p, f0, len = 40) => { const k = (f - f0) / len; if (k < 0 || k > 1) return; for (let i = 0; i < 3; i++) { const a = f * 0.2 + i * 2.1; P_('star', p[0] + Math.cos(a) * 0.35, p[1] + 1.0 + Math.sin(a * 1.3) * 0.05, p[2] + Math.sin(a) * 0.35, { s: 0.6 * Math.sin(k * Math.PI), rz: f * 0.1 }); } };
    const puffs = (p, f0, n = 6, sz = 0.25, len = 16) => { const k = (f - f0) / len; if (k < 0 || k > 1) return; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; P_('puff', p[0] + Math.cos(a) * k * 0.8, p[1] + 0.15 + k * 0.3, p[2] + Math.sin(a) * k * 0.8, { s: Math.sin(k * Math.PI) * sz }); } };
    if (fx === 'sparkle') { const k = (f - S.a - 6) / 14; if (k >= 0 && k <= 1) P_('spark', foc[0], foc[1] + 1.8, foc[2], { rz: k * 2, s: Math.sin(k * Math.PI) * 1.0 }); }
    if (fx === 'stars') stars(foc, S.a + 4, S.b - S.a);
    if (fx === 'puff') puffs(foc, S.a + 2, 7, 0.3, 18);
    if (fx === 'rings') for (let i = 0; i < 3; i++) { const k = ((f - S.a + i * 7) % 21) / 21; P_('ring', foc[0], foc[1] + 1.7, foc[2], { s: 0.08 + k * 0.35 }); }
    if (fx === 'confetti') for (let i = 0; i < 50; i++) { const k = ((f * 0.6 + i * 3.3) % 60) / 60; P_('conf', foc[0] + (hsh(i) - 0.5) * 6, foc[1] + 4.5 - k * 4.5, foc[2] + (hsh(i + 7) - 0.5) * 4, { rx: f * 0.2 + i, rz: f * 0.15 + i }); }
    for (const s of subs) if (s.a.action === 'fall') { const f0 = S.a + Math.round((S.b - S.a) * 0.3); puffs(s.p, f0 + 8); stars(s.p, f0 + 8, 60); }
    if (worldId === 'japan' && !/dojo/.test(S.set)) for (let i = 0; i < 70; i++) { const fall = ((f * (0.012 + hsh(i) * 0.008) + hsh(i + 3)) % 1); P_('petal', fr.o[0] + (hsh(i + 1) - 0.5) * 14 + Math.sin(f * 0.03 + i) * 0.6, fr.y + 4.5 - fall * 4.6, fr.o[2] + (hsh(i + 2) - 0.5) * 12, { rx: f * 0.05 + i, ry: f * 0.04 + i * 2, rz: f * 0.03 }); }
    return o;
  };
  return { get TOTAL() { return total(); }, shotAt, camAt, dofAt, lightFor, worldAt, actorsAt: (f, S) => actorsAt(f, S), fxAt };
}
