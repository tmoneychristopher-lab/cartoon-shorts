// Auto-planner: script + word timings -> list of shots. Everything it makes can be edited in the Scenes tab.
import { WORLDS } from '../engine/worlds.js';

export const FPS = 30;
const has = (t, re) => re.test(t.toLowerCase());

// split script into sentences (keeps quotes together)
export function sentences(script) {
  const clean = script.replace(/\s+/g, ' ').trim(); if (!clean) return [];
  const out = []; let cur = ''; let inQ = false;
  for (let i = 0; i < clean.length; i++) { const ch = clean[i]; cur += ch; if (ch === '"' || ch === '“' || ch === '”') inQ = !inQ;
    if (/[.!?]/.test(ch) && !inQ && (clean[i + 1] === ' ' || i === clean.length - 1)) { while (/["”']/.test(clean[i + 1] || '')) cur += clean[++i]; out.push(cur.trim()); cur = ''; } }
  if (cur.trim()) out.push(cur.trim()); return out;
}
export const tokenize = (s) => s.split(/\s+/).filter(Boolean);

// pick an action for a sentence
function actionsFor(text, isQuote, pos = 0.5) {
  const t = text.toLowerCase(); const neg = /n't|\bnot\b|\bnever\b|\bno\b/.test(t);
  if (/laugh|mock|joke|giggl|haha|teas|made fun|ridicul|silly|stupid|idiot|fool/.test(t)) return { mocker: 'laugh', hero: 'idle', crowd: 'laugh' };
  if (/fell|fall|trip|slip|knocked|crash|tumbl/.test(t)) return { mocker: 'fall', hero: 'shock' };
  if (/sleep|asleep|nap|snor|tired/.test(t)) return { hero: 'sleep' };
  if (pos > 0.3 && !neg && /cheer|\bwon\b|\bwins?\b|winner|victor|celebrat|rich|reward/.test(t)) return { hero: 'cheer', crowd: 'cheer', fx: 'confetti' };
  if (/angry|furious|rage|yell|shout|scream/.test(t)) return { mocker: 'angry', hero: 'idle' };
  if (/shock|gasp|surpris|stunn|couldn.t believe|jaw|terrif|scared|panic|disaster|horror/.test(t)) return { hero: 'shock', mocker: 'shock', crowd: 'shock' };
  if (/you see|idea|plan|thought|think|realiz|secret|trick|clever|smart|genius/.test(t)) return { hero: 'think', fx: /idea|genius|trick/.test(t) ? 'sparkle' : 'none' };
  if (/strike|swing|\bhit|tapped|duel|attack|battle|punch|raised his sword|fought/.test(t)) return { hero: 'strike', mocker: 'strike' };
  if (/bow|respect|honou?r|thank/.test(t)) return { hero: 'bow' };
  if (/walk|went|arriv|came|enter|left |ran |run /.test(t)) return { hero: 'walkin' };
  if (/point|show|look at|pointed/.test(t)) return { hero: 'point' };
  if (/wave|hello|goodbye|bye/.test(t)) return { hero: 'wave' };
  if (/worr|nervous|afraid|sad|cried|lost/.test(t)) return { hero: 'sad' };
  if (/sly|sneak|grin|smirk|smug/.test(t)) return { hero: 'sly' };
  if (/drove|drive|driving|speed|race|car /.test(t)) return { hero: 'drive' };
  return { hero: isQuote ? 'talk' : ['idle', 'point', 'idle', 'sly', 'idle', 'think'][Math.floor(pos * 97) % 6] };
}

function pickSet(worldId, text, prev, held = 9) {
  const sets = WORLDS[worldId].sets; const t = text.toLowerCase(); let best = null, score = 0;
  for (const [id, st] of Object.entries(sets)) { let s = (st.keywords || []).reduce((n, k) => n + (t.includes(k) ? 1 : 0), 0); if (id === prev) s += held < 3 ? 1.6 : 0.9; if (s > score) { score = s; best = id; } }
  return score >= 1 ? best : (prev || Object.keys(sets)[0]);
}

// words: [{w, s, e}] with s/e seconds (already aligned to the script words)
export function autoPlan(project) {
  const { world, cast, script } = project; const words = project.words || [];
  const WL = WORLDS[world]; const sents = sentences(script); if (!sents.length) return [];
  const partOf = (c) => c.part || c.role; const hero = cast.find((c) => partOf(c) === 'hero') || cast.find((c) => !c.animal) || cast[0]; const mocker = cast.find((c) => partOf(c) === 'mocker');
  const named = (c, t) => [(c.name || '#').toLowerCase().replace(/^the /, ''), ...(c.aliases || [])].filter((a) => a && a.length > 1).some((a) => new RegExp(`\\b${a.replace(/[.*+?^${}()|[\]\\]/g, '')}`).test(t));
  const others = cast.filter((c) => c !== hero && c !== mocker);
  // time span of each sentence from word timings
  let wi = 0; const spans = sents.map((s) => { const n = tokenize(s).length; const a = words[wi], b = words[Math.min(words.length - 1, wi + n - 1)]; wi += n; return { text: s, s: a ? a.s : 0, e: b ? b.e : 0 }; });
  const dur = project.duration || (words.length ? words[words.length - 1].e + 0.6 : spans.length * 3);
  if (!words.length) { const tot = sents.reduce((n, s) => n + s.length, 0); let t = 0; spans.forEach((sp) => { sp.s = t; t += dur * sp.text.length / tot; sp.e = t; }); }
  // merge very short sentences ("Every. Single. Time.") into the one before
  for (let k = spans.length - 1; k > 0; k--) { const d = (k < spans.length - 1 ? spans[k + 1].s : spans[k].e) - spans[k].s; if (d < 1.3) { spans[k - 1].text += ' ' + spans[k].text; spans[k - 1].e = spans[k].e; spans.splice(k, 1); } }
  const shots = []; let set = null; let lastCam = ''; let held = 0;
  spans.forEach((sp, i) => {
    const t = sp.text.toLowerCase(); const isQuote = /["“”]/.test(sp.text);
    const ns = pickSet(world, sp.text, set, held); held = ns === set ? held + 1 : 0; set = ns;
    const st = WL.sets[set]; const act = actionsFor(sp.text, isQuote, i / spans.length);
    const mentionsMocker = mocker && (named(mocker, t) || /laugh|mock|teas|ridicul|joke/.test(t));
    const actors = [];
    if (hero) actors.push({ cast: hero.id, spot: mentionsMocker ? 'L' : 'C', action: act.hero || 'idle' });
    if (mocker && (mentionsMocker || act.mocker)) actors.push({ cast: mocker.id, spot: 'R', action: act.mocker || (isQuote ? 'talk' : 'idle') });
    others.forEach((o) => { if (!named(o, t)) return; if (actors.length >= 4) return; const royal = /^(king|queen|prince)$/.test(o.role || '') || /emperor|pharaoh|king|queen/.test((o.name || '').toLowerCase()); const spot = royal && st.spots.THRONE ? 'THRONE' : actors.length === 1 ? 'R' : 'BR'; actors.push({ cast: o.id, spot, action: o.animal || /^cat\.|^rat\./.test(o.preset || '') ? 'idle' : royal ? (act.hero === 'cheer' ? 'cheer' : 'idle') : 'talk' }); });
    if (st.drive) { actors.length = 0; actors.push({ cast: hero.id, spot: 'C', action: 'drive' }); }
    let speaker = null; if (isQuote) { const who = actors.find((a) => a.action === 'talk'); speaker = who ? who.cast : (actors[0]?.cast || null); }
    // camera choice
    let cam = i === 0 ? 'wide' : /you see/.test(t) ? 'close' : act.crowd ? 'wide' : actors.length > 1 ? (lastCam === 'medium' ? 'side' : 'medium') : (lastCam === 'close' ? 'medium' : 'close');
    if (act.hero === 'cheer' && i === spans.length - 1) cam = 'low';
    lastCam = cam;
    const start = i === 0 ? 0 : Math.max(shots.length ? shots[shots.length - 1].t0 + 0.8 : 0, sp.s - 0.12); const end = i === spans.length - 1 ? Math.max(dur, sp.e + 0.8) : (spans[i + 1].s - 0.12);
    if (shots.length) shots[shots.length - 1].t1 = +start.toFixed(2);
    const shot = { text: sp.text, t0: +start.toFixed(2), t1: +Math.max(start + 0.8, end).toFixed(2), set, light: st.lights[0], camera: cam, focus: hero?.id, speaker, actors, crowd: act.crowd && (st.crowd || []).length ? act.crowd : (st.crowdAlways ? 'idle' : 'none'), fx: act.fx || 'none', text2: '' };
    if (i === spans.length - 1 && !act.fx) shot.fx = 'sparkle';
    // long shots get a second angle
    if (shot.t1 - shot.t0 > 4.2) { const mid = +(shot.t0 + (shot.t1 - shot.t0) * 0.55).toFixed(2); const b = JSON.parse(JSON.stringify(shot)); b.t0 = mid; shot.t1 = mid; b.camera = shot.camera === 'close' ? 'medium' : 'close'; b.part = 1; b.fx = 'none'; shots.push(shot, b); }
    else shots.push(shot);
  });
  return shots;
}

// turn editor shots (seconds) into engine plan (frames)
export function toEnginePlan(project) {
  const shots = project.shots || []; const total = Math.max(30, Math.round((project.duration || (shots.length ? shots[shots.length - 1].t1 : 3)) * FPS));
  const S = shots.map((s, i) => ({ ...s, a: Math.round(s.t0 * FPS), b: i === shots.length - 1 ? total - 1 : Math.round(shots[i + 1].t0 * FPS) - 1, text: s.text2 || '' }));
  if (S.length) S[0].a = 0;
  const cast = project.cast.map((c) => ({ id: c.id, preset: c.preset, o: c.o, animal: c.animal, prop: c.prop || null, scale: c.scale || 1, car: c.car || 'c1' }));
  return { total, shots: S, cast, extras: project.extras || [], words: project.words || [] };
}
