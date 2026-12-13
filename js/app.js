// Taowak Studio — main app (UI + project state)
import { WORLDS, CAMERAS, ACTIONS, FX } from '../engine/worlds.js';
import { PRESETS, LIGHTS } from '../engine/presets.js';
import * as T from '../engine/toon.js';
import { extractCast, design, describe, makeExtras, signature, loadUsed, rememberUsed, ROLE_OPTIONS } from './cast.js';
import { autoPlan, toEnginePlan, sentences, tokenize, FPS } from './plan.js';
import { decodeFile, quickSync, whisperSync } from './sync.js';
import { mixSoundtrack } from './audio.js';
import { Compositor, EngineLink, exportVideo, canExport } from './export.js';

const $ = (s) => document.querySelector(s); const $$ = (s) => [...document.querySelectorAll(s)];
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn); else if (k === 'class') e.className = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); } for (const c of kids.flat()) if (c != null) e.append(c); return e; };
const toast = (msg, ms = 2600) => { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => (t.hidden = true), ms); };
const ask = (msg, yes = 'Yes') => new Promise((res) => { const d = el('div', { class: 'modal' }, el('div', { class: 'box' }, el('p', {}, msg), el('div', { class: 'row' }, el('button', { class: 'ghost', on: { click: () => { d.remove(); res(false); } } }, 'Cancel'), el('button', { on: { click: () => { d.remove(); res(true); } } }, yes)))); document.body.append(d); });
let dlCap; const dlReady = (async () => { try { if (window.claude && window.claude.use) dlCap = await window.claude.use('downloads'); } catch (e) { dlCap = null; } })();
async function saveFile(blob, name) { if (dlCap) { try { await dlCap.save({ filename: name, data: blob }); toast('Saved ' + name); } catch (e) { toast(e && e.code === 'declined' ? 'Save cancelled' : e && e.code === 'host_unavailable' ? 'Open this page in a browser to save files' : 'Could not save: ' + (e && (e.message || e.code))); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); }
let lastVideo = null, lastReview = null; let assetsCap; const assetsReady = (async () => { try { if (window.claude && window.claude.use) assetsCap = await window.claude.use('assets'); } catch (e) { assetsCap = null; } })();
// sends a small copy of the finished video + the project details to this private page's storage, so Claude can watch it
async function sendToClaude() { const st = $('#claudeStatus'); await assetsReady; if (!assetsCap || !lastReview) { st.textContent = assetsCap ? '' : 'Sending to Claude works when this page is opened inside Claude.'; $('#btnSendClaude').hidden = true; return; }
  $('#btnSendClaude').hidden = true; st.textContent = 'Sending a preview copy to Claude…';
  try { const type = lastReview.type.includes('mp4') ? 'video/mp4' : 'video/webm'; const v = await assetsCap.upload(lastReview, { type });
    const info = { kind: 'taowak-video', made: new Date().toString(), title: P.title, world: P.world, video: v.id, fullSizeBytes: lastVideo?.blob.size, duration: duration(), script: P.script, cast: P.cast.map((c) => ({ name: c.name, part: c.part, role: c.role, look: describe(c) })), shots: P.shots.map((s) => ({ t0: s.t0, t1: s.t1, set: s.set, light: s.light, camera: s.camera, crowd: s.crowd, fx: s.fx, actors: s.actors.map((a) => (P.cast.find((c) => c.id === a.cast) || {}).name + ':' + a.action), text: s.text })), settings: S };
    await assetsCap.upload(new Blob([JSON.stringify(info, null, 1)], { type: 'application/json' }), { type: 'application/json' });
    st.textContent = '✓ Sent to Claude. Go back to the chat and say "check my video".'; }
  catch (e) { st.textContent = 'Could not send to Claude (' + (e.code || e.message) + ').'; $('#btnSendClaude').hidden = false; } }
const uid = () => Math.random().toString(36).slice(2, 8);

const ICON = { egypt: '🐫', japan: '⛩️', pirate: '🏴‍☠️', road: '🚗', castle: '🏰' };
const BLURB = { egypt: 'Nile, granaries, market, palace', japan: 'Dojo, cherry garden, arena', pirate: 'Deck, cabin, treasure hold', road: 'Roadside, driving, town hall', castle: 'Courtyard, gate, throne hall, feast, village' };
const PROPS = ['', 'scroll', 'staff', 'spear', 'crook', 'flail', 'sack', 'bread', 'fishbowl', 'bokken', 'goldsword', 'fan', 'broom', 'cutlass', 'spyglass', 'lantern', 'parrot', 'fryingpan', 'drumstick', 'coin', 'cash', 'bill', 'envelope', 'book', 'briefcase', 'clipboard', 'coffee', 'flask', 'magnifier', 'phone', 'pitchfork', 'wrench', 'radar', 'cigar'];
const MOODS = ['', 'neutral', 'smile', 'grin', 'beam', 'smugsmile', 'smirk', 'sly', 'bored', 'sleepy', 'stern', 'angry', 'shock', 'nervous', 'think', 'laugh', 'wink'];
const SPOTS = { L: 'Left', C: 'Centre', R: 'Right', BL: 'Back left', BR: 'Back right', FL: 'Front left', FR: 'Front right', THRONE: 'Throne' };
const CROWD = { none: 'No crowd', idle: 'Crowd watches', laugh: 'Crowd laughs', shock: 'Crowd shocked', cheer: 'Crowd cheers' };


const EXAMPLE = {
  egypt: `If you were a grain keeper in Ancient Egypt, your biggest enemy wasn't thieves. It was rats. Every night they ate the Pharaoh's grain, and Kafi was blamed. You see, the priest laughed at him. "Rats are smarter than you, Kafi!" So Kafi tried traps, guards and even poison, and every plan failed. Then he noticed one thing. The rats never went near his little orange cat. So Kafi brought a cat. Then ten cats. Then a hundred. The rats were gone in a week. The Pharaoh was so happy he made cats sacred, and hurting one became a crime. And the priest who laughed? He had to feed them every morning.`,
  japan: `If you were a young samurai in old Japan, losing a duel on purpose sounds crazy. But that is exactly what Kenji did. You see, Ryu was the best fighter in the dojo, and he laughed at Kenji every day. "You fight like a sleepy cat!" At the big tournament, Kenji kept losing. Again and again. Everyone laughed. But Kenji was watching Ryu's every move. In the final, Kenji used every trick he had learned. One strike, and Ryu was on the floor. The Emperor stood up and cheered. Kenji won the golden sword. And Ryu? He had to clean the dojo for a year.`,
  pirate: `If you were a pirate three hundred years ago, the eye patch wasn't because you lost an eye. You see, the captain had a secret. Below deck, it was so dark that pirates were blind for a whole minute. The mate laughed at the captain. "Captain, you look silly!" But when they attacked a treasure ship, the captain ran below deck, moved the patch, and saw everything. The enemy crew couldn't see a thing. The pirates took all the gold. And the mate? He bought an eye patch the very next day.`,
  castle: `If you lived in a medieval castle, the most dangerous job wasn't being a knight. It was tasting the King's food. Tom was the youngest food taster in the castle. You see, someone was trying to poison the King. The knights laughed at Tom. "A peasant boy can't save the King!" Sir Roland said. But Tom noticed one strange thing. The poison was always in the King's golden cup, never in the food. So at the great feast, Tom swapped the cups. When Sir Roland drank from the golden cup, his face went green. He was the poisoner all along. The King made Tom a knight that night. And Sir Roland? He tasted the King's food for the rest of his life.`,
  road: `If you drove down this road in Hungary, the road itself would sing to you. You see, the road had a terrible problem. Forty crashes in one year. The mayor laughed at the road worker's idea. "A singing road? That's silly!" But the worker cut tiny grooves into the road. At the speed limit, the car's tires played a song. Go too fast, and the song sounded terrible. Drivers slowed down to hear it right. Crashes dropped to almost zero. And the mayor? He took all the credit.`,
};

// ------------------------------------------------------------------ state
const blank = (world = 'egypt') => ({ v: 1, title: '', world, cast: [], extras: [], script: '', rawWords: [], offset: 0, duration: 0, shots: [], settings: { res: 1080, caps: 'white', glow: true, sfx: true, musicVol: 0.22, musicTitle: '', musicArtist: '' }, yt: {} });
let P = load() || blank(); let voiceBuf = null, musicBuf = null, voiceName = '', musicName = '';
function load() { try { const j = JSON.parse(localStorage.getItem('taowak.project')); return j && j.v ? j : null; } catch (e) { return null; } }
let saveT; function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem('taowak.project', JSON.stringify(P)); } catch (e) {} }, 300); }
const words = () => (P.rawWords || []).map((w) => ({ w: w.w, s: Math.max(0, +(w.s + P.offset).toFixed(3)), e: Math.max(0, +(w.e + P.offset).toFixed(3)) }));
const duration = () => P.duration || (voiceBuf ? voiceBuf.duration : 0) || (P.shots.length ? P.shots[P.shots.length - 1].t1 : 0);
function enginePlan() { const pl = toEnginePlan({ ...P, words: words(), duration: duration() + 0.6 }); window.STUDIO_PLAN = pl; if (link) link.setPlan(pl); return pl; }
let link = null;

// IndexedDB for audio files
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('taowak', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function putFile(key, file) { try { const db = await idb(); db.transaction('files', 'readwrite').objectStore('files').put({ name: file.name, blob: file }, key); } catch (e) {} }
async function getFile(key) { try { const db = await idb(); return await new Promise((res) => { const q = db.transaction('files').objectStore('files').get(key); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }); } catch (e) { return null; } }

// ------------------------------------------------------------------ tabs
function showTab(name) { $$('.tab').forEach((t) => t.classList.toggle('on', t.id === 'tab-' + name)); $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name)); window.scrollTo(0, 0);
  if (name === 'scenes') { ensureEngine(360).then(() => { if (!P.shots.length && P.script.trim()) $('#btnAuto').click(); else { renderShots(); renderBoard(); drawPreview(curT); } }); } if (name === 'export') fillYT(); if (name === 'voice') renderWords(); }
$$('#tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
$$('[data-go]').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.go)));

// ------------------------------------------------------------------ STORY
function renderWorlds() { const box = $('#worlds'); box.innerHTML = '';
  for (const [id, w] of Object.entries(WORLDS)) box.append(el('button', { class: 'world' + (P.world === id ? ' on' : ''), on: { click: () => setWorld(id) } }, el('span', {}, ICON[id] || '🌍'), el('div', {}, w.label, el('small', {}, BLURB[id] || Object.keys(w.sets).length + ' places')))); }
function setWorld(id) { if (id === P.world) return; P.world = id; P.shots = []; if (P.cast.length) redesignAll(); save(); renderWorlds(); renderCast(); toast(WORLDS[id].label + ' selected'); }
// ---- characters: created from the script, always new looks ----
function avoidSet(except) { const a = loadUsed(); P.cast.forEach((c) => { if (c !== except && c.o) a.add(signature(c.o)); }); return a; }
function redesign(c, newSeed = true) { if (newSeed) c.seed = (Math.random() * 1e9) | 0; const d = design(c, P.world, c.seed, avoidSet(c)); c.o = d.o; c.animal = d.animal; }
function redesignAll() { P.cast.forEach((c) => redesign(c)); P.extras = makeExtras(P.world, (Math.random() * 1e9) | 0, 8, avoidSet()); }
function createCast() { if (!P.script.trim()) return toast('Type your script first'); const found = extractCast(P.script);
  P.cast = found.map((f) => ({ id: uid(), name: f.name, part: f.part, role: f.role, female: !!f.female, animal: f.animal, aliases: f.aliases, prop: '' })); P.cast.forEach((c) => redesign(c)); P.extras = makeExtras(P.world, (Math.random() * 1e9) | 0, 8, avoidSet()); P.shots = []; save(); renderCast(); toast(P.cast.length + ' new characters made from your script'); }
function portrait(c, size = 120) { const cv = el('canvas', { width: 300, height: 400, class: 'face' }); const g = cv.getContext('2d'); g.fillStyle = '#ede9fe'; g.fillRect(0, 0, 300, 400);
  try { if (c.animal) { g.translate(150, 360); g.scale(0.55, 0.55); (c.animal === 'cat' ? T.cat : T.rat)(g, c.o || {}, { pose: 'sit' }); } else { g.translate(150, 390); g.scale(0.33, 0.33); T.rick(g, c.o || {}, { expr: c.part === 'mocker' ? 'smirk' : 'smile', L: 'hang', R: c.part === 'hero' ? 'wave' : 'hip' }); } } catch (e) { console.warn(e); }
  cv.style.width = size + 'px'; return cv; }
function renderCast() { const box = $('#cast'); box.innerHTML = '';
  if (!P.cast.length) { box.append(el('p', { class: 'hint' }, 'Type your script, then tap "Create characters". I will read the script, find who is in the story, and design brand-new characters for them.')); return; }
  const grid = el('div', { class: 'castgrid' }); box.append(grid);
  P.cast.forEach((c) => { const card = el('div', { class: 'ccard' + (c.part === 'hero' ? ' hero' : '') },
    portrait(c),
    el('input', { type: 'text', value: c.name, 'aria-label': 'Name', on: { change: (e) => { c.name = e.target.value; c.aliases = [e.target.value.split(' ').pop().toLowerCase(), ...(c.aliases || []).slice(1)]; save(); } } }),
    el('div', { class: 'cdesc' }, (c.part === 'hero' ? '⭐ Hero · ' : c.part === 'mocker' ? '😏 Mocker · ' : '') + describe(c)),
    el('div', { class: 'crow' },
      sel2(c.part || 'extra', [['hero', 'Hero'], ['mocker', 'Mocker'], ['extra', 'Other']], (v) => { if (v !== 'extra') P.cast.forEach((x) => { if (x.part === v) x.part = 'extra'; }); c.part = v; save(); renderCast(); }),
      c.animal ? null : sel2(c.role || 'common', ROLE_OPTIONS.filter(([k]) => k !== 'cat' && k !== 'rat'), (v) => { c.role = v; redesign(c); save(); renderCast(); }),
      c.animal ? null : sel2(c.female ? 'f' : 'm', [['m', 'Man / boy'], ['f', 'Woman / girl']], (v) => { c.female = v === 'f'; redesign(c); save(); renderCast(); })),
    el('div', { class: 'crow' },
      el('button', { class: 'small', on: { click: () => { redesign(c); save(); renderCast(); } } }, '🎲 New look'),
      c.animal ? null : el('select', { 'aria-label': 'Holds', on: { change: (e) => { c.prop = e.target.value; save(); } } }, ...PROPS.map((p) => el('option', { value: p, selected: (c.prop || '') === p }, p ? 'Holds: ' + p : 'Holds nothing'))),
      el('button', { class: 'small ghost', title: 'Remove', on: { click: () => { P.cast = P.cast.filter((x) => x !== c); save(); renderCast(); } } }, '✕')));
    grid.append(card); }); }
const sel2 = (val, entries, onchange) => el('select', { on: { change: (e) => onchange(e.target.value) } }, ...entries.map(([k, l]) => el('option', { value: k, selected: k === val }, l)));
$('#btnCast').addEventListener('click', async () => { if (P.cast.length && !(await ask('Make a new cast from your script? Your current characters will be replaced.', 'Make new cast'))) return; createCast(); });
$('#btnAddChar').addEventListener('click', () => { const c = { id: uid(), name: 'New character', part: P.cast.length ? 'extra' : 'hero', role: 'common', female: false, aliases: [], prop: '' }; redesign(c); P.cast.push(c); save(); renderCast(); });
$('#btnAllNew').addEventListener('click', () => { if (!P.cast.length) return createCast(); redesignAll(); save(); renderCast(); toast('All characters have new looks'); });
function checks() { const s = P.script.trim(); const box = $('#checks'); box.innerHTML = ''; if (!s) return; const w = tokenize(s); const n = w.length; const secs = n / 2.6;
  const line = (ok, t) => box.append(el('div', { class: ok ? 'ok' : 'warn' }, (ok ? '✓ ' : '• ') + t));
  line(/^if\b/i.test(s), /^if\b/i.test(s) ? 'Starts with "If"' : 'Tip: start with "If…" like Rick\'s Clips');
  const ys = s.toLowerCase().indexOf('you see'); const pos = ys < 0 ? -1 : tokenize(s.slice(0, ys)).length / n;
  line(ys > 0 && pos > 0.1 && pos < 0.45, ys < 0 ? 'Tip: add "You see," about a quarter of the way in' : pos <= 0.1 ? '"You see" is too early — move it to about a quarter in' : pos >= 0.45 ? '"You see" is late — about a quarter in works best' : '"You see" is about a quarter in');
  line(n >= 110 && n <= 200, `${n} words ≈ ${Math.round(secs)} s of voice ${n < 110 ? '(a bit short)' : n > 200 ? '(may go past 75 s)' : ''}`);
  line(/"|“/.test(s), /"|“/.test(s) ? 'Has a quote for the mocker' : 'Tip: give the mocker a line in "quotes"');
  line(sentences(s).length >= 6, sentences(s).length + ' sentences → about ' + Math.max(1, Math.round(sentences(s).length * 1.3)) + ' scenes'); }
$('#title').addEventListener('input', (e) => { P.title = e.target.value; save(); });
$('#script').addEventListener('input', (e) => { P.script = e.target.value; save(); checks(); });
$('#btnTemplate').addEventListener('click', async () => { if (P.script.trim() && !(await ask('Replace your script with the example?', 'Replace'))) return; P.script = EXAMPLE[P.world]; $('#script').value = P.script; save(); checks(); });

// ------------------------------------------------------------------ VOICE
async function setVoice(file, store = true) {
  try { $('#voiceName').textContent = 'Reading ' + file.name + '…'; voiceBuf = await decodeFile(file); voiceName = file.name; if (store) putFile('voice', file);
    const pl = $('#voicePlayer'); pl.src = URL.createObjectURL(file); pl.hidden = false; P.duration = +voiceBuf.duration.toFixed(2); save();
    $('#voiceName').textContent = `✓ ${file.name} · ${voiceBuf.duration.toFixed(1)} s`; } catch (e) { $('#voiceName').textContent = 'Could not read this file. Try m4a, mp3 or wav.'; voiceBuf = null; } }
$('#voiceFile').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; await setVoice(f); if (P.script.trim()) doQuickSync(true); });
function doQuickSync(silent) { if (!voiceBuf) return toast('Choose your recording first'); if (!P.script.trim()) return toast('Write your script first (step 1)'); P.rawWords = quickSync(P.script, voiceBuf); P.shots = []; save(); renderWords(); if (!silent) toast('Quick sync done'); $('#syncStatus').textContent = 'Quick sync done. For exact timing use Auto sync.'; }
$('#btnQuickSync').addEventListener('click', () => doQuickSync());
$('#btnAutoSync').addEventListener('click', async () => { if (!voiceBuf) return toast('Choose your recording first'); if (!P.script.trim()) return toast('Write your script first (step 1)');
  const b = $('#btnAutoSync'); b.disabled = true; try { P.rawWords = await whisperSync(P.script, voiceBuf, (m) => ($('#syncStatus').textContent = m)); P.shots = []; save(); renderWords(); $('#syncStatus').textContent = '✓ Auto sync done. Tap a word to hear it.'; }
  catch (e) { console.error(e); $('#syncStatus').textContent = 'Auto sync failed (' + (e.message || e) + '). Used Quick sync instead.'; doQuickSync(true); } b.disabled = false; });
$('#offset').addEventListener('input', (e) => { P.offset = +e.target.value; $('#offVal').textContent = P.offset.toFixed(2) + ' s'; save(); renderWords(); });
function renderWords() { const box = $('#words'); box.innerHTML = ''; $('#offset').value = P.offset; $('#offVal').textContent = (+P.offset).toFixed(2) + ' s';
  words().forEach((w, i) => box.append(el('span', { 'data-i': i, on: { click: () => { const a = $('#voicePlayer'); if (!a.src) return; a.currentTime = w.s; a.play(); } } }, w.w, el('i', {}, w.s.toFixed(1))))); }
$('#voicePlayer').addEventListener('timeupdate', (e) => { const t = e.target.currentTime; const W = words(); $$('#words span').forEach((s, i) => s.classList.toggle('cur', W[i] && t >= W[i].s && t <= W[i].e + 0.1)); });

// ------------------------------------------------------------------ ENGINE
let engineState = { world: null, w: 0, win: null, ready: null }; let comp = null;
function ensureEngine(w) {
  if (engineState.world === P.world && engineState.w === w && engineState.ready) return engineState.ready;
  const old = $('#engine'); const fr = document.createElement('iframe'); fr.id = 'engine'; fr.title = '3D engine'; fr.setAttribute('aria-hidden', 'true'); old.replaceWith(fr); const H = Math.round(w * 16 / 9); fr.style.width = w + 'px'; fr.style.height = H + 'px'; $('#pvMsg').hidden = false; $('#pvMsg').textContent = 'Loading 3D world…';
  engineState = { world: P.world, w, win: null, ready: null };
  engineState.ready = new Promise((res, rej) => { const onMsg = (ev) => { if (ev.source !== fr.contentWindow) return; if (ev.data?.type === 'engine-ready') { window.removeEventListener('message', onMsg); engineState.win = fr.contentWindow; if (link) link.close(); link = new EngineLink(fr); link.init(); comp = new Compositor(link, w, H); enginePlan(); $('#pvMsg').hidden = true; res(); } if (ev.data?.type === 'engine-error') { $('#pvMsg').textContent = '3D error: ' + ev.data.msg; rej(new Error(ev.data.msg)); } };
    window.addEventListener('message', onMsg); enginePlan(); fr.src = `engine/engine.html#world=${P.world}&w=${w}&t=${Date.now()}`; });
  return engineState.ready;
}

// ------------------------------------------------------------------ SCENES
let curT = 0, selShot = -1, playing = false;
$('#btnAuto').addEventListener('click', async () => { if (!P.script.trim()) return toast('Write your script first (step 1)'); if (P.shots.length && !(await ask('Replace your scenes with new automatic ones?', 'Replace'))) return;
  if (!P.cast.length) createCast();
  if (!P.rawWords.length && voiceBuf) P.rawWords = quickSync(P.script, voiceBuf);
  P.shots = autoPlan({ ...P, words: words(), duration: duration() }); save(); renderShots(); renderBoard(); toast(P.shots.length + ' scenes made'); });
const sel = (val, entries, onchange) => el('select', { on: { change: (e) => onchange(e.target.value) } }, ...entries.map(([k, l]) => el('option', { value: k, selected: k === val }, l)));
function renderShots() { const box = $('#shots'); box.innerHTML = ''; const W = WORLDS[P.world];
  if (!P.shots.length) { box.append(el('div', { class: 'card hint' }, 'No scenes yet. Tap "Auto-make scenes".')); return; }
  P.shots.forEach((s, i) => { if (!W.sets[s.set]) s.set = Object.keys(W.sets)[0];
    const upd = (k) => (v) => { s[k] = v; save(); if (k === 'set') { s.light = W.sets[v].lights[0]; renderShots(); } preview(i); };
    const st = W.sets[s.set];
    const card = el('div', { class: 'shot' + (i === selShot ? ' sel' : ''), on: { click: (e) => { if (e.target.closest('select,input,button')) return; preview(i); } } },
      el('header', {}, el('b', {}, i + 1), el('span', { class: 't' }, `${s.t0.toFixed(1)}–${s.t1.toFixed(1)}s`), el('span', { class: 'txt' }, s.part ? '↳ (second angle)' : s.text)),
      el('div', { class: 'opts' },
        el('label', {}, 'Place', sel(s.set, Object.entries(W.sets).map(([k, v]) => [k, v.label]), upd('set'))),
        el('label', {}, 'Light', sel(s.light, st.lights.concat(Object.keys(LIGHTS[P.world]).filter((l) => !st.lights.includes(l))).map((l) => [l, l[0].toUpperCase() + l.slice(1)]), upd('light'))),
        el('label', {}, 'Camera', sel(s.camera, Object.entries(CAMERAS), upd('camera'))),
        el('label', {}, 'Crowd', sel(s.crowd || 'none', Object.entries(CROWD), upd('crowd'))),
        el('label', {}, 'Effect', sel(s.fx || 'none', Object.entries(FX), upd('fx'))),
        el('label', {}, 'Big text', el('input', { type: 'text', value: s.text2 || '', placeholder: 'e.g. 40!', maxLength: 14, on: { change: (e) => { s.text2 = e.target.value; if (s.text2 && s.fx === 'none') s.fx = 'text'; save(); renderShots(); preview(i); } } }))),
      ...s.actors.map((a, k) => el('div', { class: 'act' },
        sel(a.cast, P.cast.map((c) => [c.id, c.name]), (v) => { a.cast = v; save(); preview(i); }),
        sel(a.spot, Object.entries(SPOTS).filter(([k2]) => st.spots[k2]), (v) => { a.spot = v; save(); preview(i); }),
        sel(a.action, Object.entries(ACTIONS), (v) => { a.action = v; save(); preview(i); }),
        sel(a.mood || '', MOODS.map((m) => [m, m ? 'Face: ' + m : 'Face: auto']), (v) => { a.mood = v || undefined; save(); preview(i); }),
        el('button', { class: 'x', on: { click: () => { s.actors.splice(k, 1); save(); renderShots(); preview(i); } } }, '✕'))),
      el('div', { class: 'tools' },
        el('button', { class: 'ghost', on: { click: () => { const free = P.cast.find((c) => !s.actors.some((a) => a.cast === c.id)) || P.cast[0]; const spots = ['C', 'L', 'R', 'BL', 'BR', 'FL', 'FR'].filter((p) => st.spots[p] && !s.actors.some((a) => a.spot === p)); s.actors.push({ cast: free.id, spot: spots[0] || 'C', action: 'idle' }); save(); renderShots(); preview(i); } } }, '+ Character'),
        el('button', { class: 'ghost', on: { click: () => { s.focus = (s.actors[(s.actors.findIndex((a) => a.cast === s.focus) + 1) % Math.max(1, s.actors.length)] || {}).cast; save(); toast('Camera follows ' + (P.cast.find((c) => c.id === s.focus)?.name || '—')); preview(i); } } }, '🎯 Focus'),
        el('button', { class: 'ghost', on: { click: () => { const m = +((s.t0 + s.t1) / 2).toFixed(2); const b = JSON.parse(JSON.stringify(s)); b.t0 = m; b.part = 1; b.camera = s.camera === 'close' ? 'medium' : 'close'; s.t1 = m; P.shots.splice(i + 1, 0, b); save(); renderShots(); } } }, '✂ Split'),
        i > 0 ? el('button', { class: 'ghost', on: { click: () => { P.shots[i - 1].t1 = s.t1; P.shots.splice(i, 1); save(); renderShots(); } } }, '⤒ Join with above') : null,
        el('label', { class: 'chk', style: 'margin-left:auto' }, 'Start', el('input', { type: 'number', step: '0.1', value: s.t0, style: 'width:70px', on: { change: (e) => { const v = +e.target.value; const lo = i ? P.shots[i - 1].t0 + 0.4 : 0, hi = s.t1 - 0.4; if (i === 0) return; s.t0 = Math.min(hi, Math.max(lo, v)); P.shots[i - 1].t1 = s.t0; save(); renderShots(); } } }))));
    box.append(card); }); }
function preview(i) { selShot = i; $$('.shot').forEach((c, k) => c.classList.toggle('sel', k === i)); $$('.tile').forEach((c, k) => c.classList.toggle('sel', k === i)); const s = P.shots[i]; if (!s) return; drawPreview(s.t0 + Math.min(1.2, (s.t1 - s.t0) * 0.5)).then(() => { const th = $$('.tile canvas')[i]; if (th) th.getContext('2d').drawImage($('#pv'), 0, 0, th.width, th.height); }); }
let boardRun = 0;
async function renderBoard() { const box = $('#board'); box.innerHTML = ''; if (!P.shots.length) return; const run = ++boardRun;
  box.append(el('div', { class: 'row between' }, el('b', {}, 'Storyboard'), el('span', { class: 'hint' }, P.shots.length + ' scenes · tap one to edit')));
  const strip = el('div', { class: 'strip' }); box.append(strip);
  const tiles = P.shots.map((s, i) => { const cv = el('canvas', { width: 135, height: 240 }); const t = el('button', { class: 'tile', on: { click: () => { preview(i); $$('.shot')[i]?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } } }, cv, el('span', { class: 'n' }, i + 1), el('span', { class: 'cap' }, s.part ? '(new angle)' : s.text.slice(0, 60))); strip.append(t); return cv; });
  await ensureEngine(360); const pl = enginePlan(); await drawPreview(P.shots[0].t0 + 0.8);
  for (let i = 0; i < P.shots.length; i++) { if (run !== boardRun || exporting || playing) return; const s = P.shots[i]; const f = Math.min(pl.total - 1, Math.round((s.t0 + Math.min(1.2, (s.t1 - s.t0) * 0.5)) * FPS));
    while (drawBusy) await new Promise((r) => setTimeout(r, 30)); drawBusy = true; try { await comp.frame(f, pl, { captions: false, glow: S.glow, dissolve: false }); tiles[i].getContext('2d').drawImage(comp.out, 0, 0, 135, 240); } finally { drawBusy = false; } await new Promise((r) => setTimeout(r, 0)); } }
let drawBusy = false, drawNext = null, exporting = false;
async function drawPreview(t) { curT = t; if (exporting) return; await ensureEngine(360); if (!P.shots.length) { const g = $('#pv').getContext('2d'); g.fillStyle = '#222'; g.fillRect(0, 0, 360, 640); return; }
  if (drawBusy) { drawNext = t; return; } drawBusy = true; const pl = enginePlan(); const f = Math.min(pl.total - 1, Math.max(0, Math.round(t * FPS))); try { await comp.frame(f, pl, { captions: P.settings.caps !== 'off', capStyle: P.settings.caps, glow: P.settings.glow, dissolve: true }); $('#pv').getContext('2d').drawImage(comp.out, 0, 0, 360, 640); } finally { drawBusy = false; }
  $('#tcode').textContent = t.toFixed(1) + 's'; $('#scrub').max = duration() || 1; $('#scrub').value = t; if (drawNext !== null) { const n = drawNext; drawNext = null; drawPreview(n); } }
$('#scrub').addEventListener('input', (e) => { if (playing) stopPlay(); drawPreview(+e.target.value); });
let playAudio = null, raf = 0;
function stopPlay() { playing = false; cancelAnimationFrame(raf); if (playAudio) playAudio.pause(); $('#btnPlay').textContent = '▶ Play'; }
$('#btnPlay').addEventListener('click', async () => { if (playing) return stopPlay(); if (!P.shots.length) return toast('Make scenes first'); await ensureEngine(360);
  playAudio = $('#voicePlayer'); if (playAudio.src) { playAudio.currentTime = curT >= duration() - 0.2 ? 0 : curT; await playAudio.play().catch(() => {}); }
  playing = true; $('#btnPlay').textContent = '❚❚ Pause'; const start = performance.now(), t0 = curT;
  const tick = () => { if (!playing) return; const t = playAudio.src ? playAudio.currentTime : t0 + (performance.now() - start) / 1000; if (t >= duration()) { stopPlay(); return; } drawPreview(t); const k = P.shots.findIndex((s) => t >= s.t0 && t < s.t1); if (k !== selShot && k >= 0) { selShot = k; $$('.shot').forEach((c, j) => c.classList.toggle('sel', j === k)); } raf = requestAnimationFrame(tick); };
  tick(); });

// ------------------------------------------------------------------ EXPORT
const S = P.settings;
function bindSettings() { $('#res').value = S.res; $('#caps').value = S.caps; $('#glow').checked = S.glow; $('#sfx').checked = S.sfx; $('#musicVol').value = S.musicVol; $('#musicTitle').value = S.musicTitle || ''; $('#musicArtist').value = S.musicArtist || ''; }
for (const [id, key, kind] of [['#res', 'res', 'num'], ['#caps', 'caps'], ['#glow', 'glow', 'chk'], ['#sfx', 'sfx', 'chk'], ['#musicVol', 'musicVol', 'num'], ['#musicTitle', 'musicTitle'], ['#musicArtist', 'musicArtist']])
  $(id).addEventListener(kind === 'chk' ? 'change' : 'input', (e) => { P.settings[key] = kind === 'chk' ? e.target.checked : kind === 'num' ? +e.target.value : e.target.value; save(); if (key.startsWith('music')) fillYT(true); });
$('#musicFile').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; try { musicBuf = await decodeFile(f); musicName = f.name; putFile('music', f); $('#musicName').textContent = '✓ ' + f.name; if (!P.settings.musicTitle) { P.settings.musicTitle = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '); $('#musicTitle').value = P.settings.musicTitle; save(); fillYT(true); } } catch (err) { $('#musicName').textContent = 'Could not read this music file'; } });
let cancel = false;
$('#btnCancel').addEventListener('click', () => (cancel = true));
$('#btnExport').addEventListener('click', async () => {
  if (!canExport()) return toast('Please open this site in Chrome or Edge to export video', 5000);
  if (!P.shots.length) { showTab('scenes'); return toast('Make the scenes first'); }
  if (!voiceBuf) toast('No voice found — exporting without voice');
  const b = $('#btnExport'); b.disabled = true; cancel = false; $('#exportBox').hidden = false; $('#doneBox').hidden = true; const status = (t) => ($('#exportStatus').textContent = t);
  try { await document.fonts.load('100px Lilita'); stopPlay(); exporting = true;
    status('Mixing sound…'); const pl = enginePlan(); const dur = pl.total / FPS;
    const audio = await mixSoundtrack({ voice: voiceBuf, music: musicBuf, plan: pl, world: P.world, duration: dur, musicVol: S.musicVol, sfx: S.sfx });
    status('Loading 3D world in full quality…'); const W = +S.res; await ensureEngine(W); enginePlan();
    const peek = $('#exportPeek').getContext('2d');
    const { blob, review } = await exportVideo({ review: true, comp, plan: pl, audio, opts: { captions: S.caps !== 'off', capStyle: S.caps, glow: S.glow }, cancelled: () => cancel,
      onProgress: (p, eta, cv) => { $('#bar').style.width = (p * 100).toFixed(1) + '%'; status(`Rendering ${Math.round(p * 100)}% · about ${eta > 90 ? Math.round(eta / 60) + ' min' : Math.round(eta) + ' s'} left. Keep this tab open.`); peek.drawImage(cv, 0, 0, 180, 320); } });
    $('#bar').style.width = '100%'; status('Done!'); rememberUsed(P.cast.filter((c) => c.o && !c.animal).map((c) => c.o).concat((P.extras || []).map((e) => e.o))); lastReview = review; sendToClaude(); const url = URL.createObjectURL(blob); $('#outVideo').src = url; const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
    lastVideo = { blob, name: (P.title || 'taowak-video').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, ' ') + '.' + ext }; $('#dl').href = url; $('#dl').download = (P.title || 'taowak-video').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, ' ') + '.' + ext; $('#doneBox').hidden = false; $('#exportBox').hidden = true;
    if (ext === 'webm') toast('Your browser made a WebM file. YouTube accepts it.', 5000);
  } catch (e) { console.error(e); status(e.message === 'cancelled' ? 'Cancelled.' : 'Something went wrong: ' + (e.message || e)); }
  b.disabled = false; exporting = false; ensureEngine(360);
});
function fillYT(force) { const t = P.title || (sentences(P.script)[0] || '').slice(0, 70); const yt = P.yt || (P.yt = {});
  if (!yt.title || force) yt.title = t; const hook = sentences(P.script).slice(0, 2).join(' ');
  const credit = S.musicTitle ? `\n\nMusic: "${S.musicTitle}" by ${S.musicArtist || 'Tanner Helland'}${/tanner/i.test(S.musicArtist || 'Tanner Helland') ? ' (tannerhelland.com/music), licensed under CC BY 4.0 (creativecommons.org/licenses/by/4.0/)' : ''}` : '';
  if (!yt.desc || force) yt.desc = `${hook}\n\nAnimated story by Taowak Clips. Subscribe for more strange stories from history!${credit}`;
  const tagW = { egypt: '#ancientegypt #egypt #pharaoh', japan: '#samurai #japan #history', pirate: '#pirates #pirate #history', road: '#cars #roads #funfacts', castle: '#medieval #castle #knights' }[P.world];
  if (!yt.tags || force) yt.tags = `#shorts #history #story #animation ${tagW} #taowakclips`;
  $('#ytTitle').value = yt.title; $('#ytDesc').value = yt.desc; $('#ytTags').value = yt.tags; save(); }
for (const [id, k] of [['#ytTitle', 'title'], ['#ytDesc', 'desc'], ['#ytTags', 'tags']]) $(id).addEventListener('input', (e) => { P.yt[k] = e.target.value; save(); });
$('#btnCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(`${P.yt.title}\n\n${P.yt.desc}\n\n${P.yt.tags}`); toast('Copied'); } catch (e) { toast('Copy failed — select the text and copy'); } });

$('#btnSendClaude').addEventListener('click', () => sendToClaude());
$('#dl').addEventListener('click', (e) => { if (dlCap && lastVideo) { e.preventDefault(); saveFile(lastVideo.blob, lastVideo.name); } });
// ------------------------------------------------------------------ project files
$('#btnSave').addEventListener('click', () => { saveFile(new Blob([JSON.stringify(P, null, 1)], { type: 'application/json' }), (P.title || 'taowak-project').replace(/[^\w\- ]+/g, '').trim() + '.json'); toast('Your voice file is not inside the project — keep it too', 4000); });
$('#fileOpen').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); if (!j.v || !WORLDS[j.world]) throw 0; P = j; save(); refreshAll(); } catch (err) { toast('This is not a Taowak project file'); } });
$('#btnNew').addEventListener('click', async () => { if (!(await ask('Start a new project? Save first if you want to keep this one.', 'Start new'))) return; P = blank(P.world); save(); refreshAll(); });

function refreshAll() { if ((P.cast || []).some((c) => !c.o)) { P.cast = []; P.shots = []; } P.extras = P.extras || []; const b0 = $('#board'); if (b0) b0.innerHTML = ''; P.settings = { ...blank().settings, ...(P.settings || {}) }; Object.assign(S, P.settings); P.settings = S; P.yt = P.yt || {};
  $('#title').value = P.title; $('#script').value = P.script; renderWorlds(); renderCast(); checks(); bindSettings(); renderWords(); renderShots(); showTab('story'); }
// ------------------------------------------------------------------ boot
(async function boot() {
  if ((P.cast || []).some((c) => !c.o)) { P.cast = []; P.shots = []; } P.extras = P.extras || [];
  P.settings = { ...blank().settings, ...(P.settings || {}) }; Object.assign(S, P.settings); P.settings = S; P.yt = P.yt || {};
  $('#title').value = P.title; $('#script').value = P.script; renderWorlds(); renderCast(); checks(); bindSettings(); renderWords();
  const v = await getFile('voice'); if (v?.blob) await setVoice(new File([v.blob], v.name), false);
  const m = await getFile('music'); if (m?.blob) { try { musicBuf = await decodeFile(new File([m.blob], m.name)); musicName = m.name; $('#musicName').textContent = '✓ ' + m.name; } catch (e) {} }
  if (!canExport()) toast('Tip: use Chrome or Edge to export your video', 5000);
})();
// for testing
window.__studio = { get lastReview() { return lastReview; }, get P() { return P; }, set P(v) { P = v; }, enginePlan, ensureEngine, drawPreview, autoPlan, quickSync, setVoice, mixSoundtrack, exportVideo, get comp() { return comp; }, renderShots, words };
