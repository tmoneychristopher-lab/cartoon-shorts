// Character creator: reads the script, finds who is in the story, and designs NEW characters for them
// (never one used in an earlier video). Looks are built from the role (king, guard, cook...), the world and a random seed.
import { PRESETS } from '../engine/presets.js';

export const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const hashStr = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// ---------------- palettes ----------------
const CLOTH = ['#8a1a2a', '#c0392b', '#d35400', '#e2603a', '#e2b03a', '#c8a050', '#6a8a2a', '#2f6a4a', '#1f7a6a', '#2f6fb0', '#1f3a6a', '#3a2a7a', '#6a3a8a', '#8a3a6a', '#5a4030', '#8a6a3a', '#3a3a44', '#5c6b7a', '#a84a2a', '#2a5a5a', '#7a2a3a', '#4a6a9a'];
const EARTH = ['#8a6a3a', '#6a5038', '#a8884a', '#5a4a38', '#7a5a3a', '#6a7a4a', '#4a5a3a', '#8a7a5a', '#9a6a4a'];
const HAIR = ['#1e1714', '#2b1d16', '#3a2414', '#5a3a22', '#7a4a22', '#a8642a', '#c8823a', '#e0b04a', '#d8d8d8', '#8a8a8a', '#4a2a1a', '#2a1d14'];
const PANTS = ['#2c3446', '#3a2e28', '#5a4a38', '#262a3a', '#4a3a2a', '#3d4f6a', '#6b5a48', '#2a2a30'];
const SHOES = ['#2a1a12', '#3a2414', '#1a1214', '#6b4426', '#111114'];
const GOLD = '#e5c158';

// ---------------- roles ----------------
// each role: words that name it, and how to dress it (per world when it differs)
const ROLES = [
  { id: 'king', words: ['king', 'emperor', 'pharaoh', 'sultan', 'ruler', 'monarch', 'shogun', 'lord'], royal: true },
  { id: 'queen', words: ['queen', 'empress', 'princess', 'lady'], royal: true, female: true },
  { id: 'prince', words: ['prince'], royal: true },
  { id: 'soldier', words: ['soldier', 'guard', 'knight', 'warrior', 'general', 'army', 'sentry', 'archer', 'samurai', 'ronin', 'gladiator'] },
  { id: 'captain', words: ['captain', 'pirate', 'sailor', 'admiral', 'crew', 'first mate', 'mate'] },
  { id: 'priest', words: ['priest', 'monk', 'wizard', 'advisor', 'adviser', 'scholar', 'sage', 'scribe', 'magician', 'astronomer', 'sensei', 'master'] },
  { id: 'worker', words: ['farmer', 'peasant', 'villager', 'worker', 'builder', 'slave', 'servant', 'fisherman', 'fisher', 'miner', 'carpenter', 'blacksmith', 'smith', 'keeper', 'grain keeper', 'labourer', 'laborer', 'stable boy', 'shepherd', 'hunter'] },
  { id: 'merchant', words: ['merchant', 'trader', 'seller', 'shopkeeper', 'banker', 'rich man', 'businessman', 'owner', 'landlord', 'tax collector'] },
  { id: 'cook', words: ['cook', 'chef', 'baker', 'butcher', 'food taster', 'taster', 'innkeeper'] },
  { id: 'doctor', words: ['doctor', 'healer', 'scientist', 'inventor', 'engineer', 'professor', 'teacher', 'architect'] },
  { id: 'police', words: ['police', 'officer', 'cop', 'detective', 'sheriff', 'judge'] },
  { id: 'boss', words: ['mayor', 'boss', 'governor', 'minister', 'official', 'lawyer', 'manager', 'chief'] },
  { id: 'kid', words: ['boy', 'girl', 'kid', 'child', 'son', 'daughter', 'student', 'apprentice', 'squire', 'orphan'], kid: true },
  { id: 'elder', words: ['grandma', 'grandmother', 'old woman', 'grandpa', 'grandfather', 'old man', 'elder', 'widow'] },
  { id: 'jester', words: ['jester', 'clown', 'fool', 'joker'] },
  { id: 'driver', words: ['driver', 'racer', 'trucker', 'pilot'] },
  { id: 'thief', words: ['thief', 'robber', 'bandit', 'spy', 'ninja', 'smuggler', 'poisoner', 'assassin', 'rival', 'enemy'] },
];
const FEMALE_WORDS = /\b(queen|princess|empress|lady|woman|women|girl|wife|mother|mom|grandma|grandmother|daughter|sister|widow|maid|nun|witch)\b/;
const ANIMALS = [{ kind: 'cat', re: /\b(cat|cats|kitten|kittens)\b/i }, { kind: 'rat', re: /\b(rat|rats|mouse|mice)\b/i }];
const STOP = new Set(('If You Your The A An And But So Then When While After Before Every Each One Two Three This That These Those There Here He She It They We I His Her Their Its Our My Me Him Them What Why How Who Where Which Yes No Not Now Later Soon Today Tonight Once Back In On At Of For From With Without To Into By As Or Nor Even Still Just Only Also Again Because Since Until Meanwhile Instead However Finally Suddenly Sir Lady Mr Mrs Ms Dr Saint St God Gods Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December ' +
  'Egypt Egyptian Egyptians Nile Japan Japanese China Chinese Rome Roman Romans Greece Greek Greeks England English France French Spain Spanish India Indian Persia Persian Africa African Europe European America American Asia Hungary Hungarian Caribbean Atlantic Pacific Tokyo Kyoto Edo London Paris Cairo Giza Thebes Memphis Mt Fuji Ancient Medieval Middle Ages Viking Vikings Pirate Pirates Samurai Emperor King Queen Pharaoh Captain Priest Mayor Prince Princess Knight Knights Guard Guards Shogun Sensei Master Lord ' +
  'Everyone Nobody Someone Anyone Everything Nothing Something People Day Night Year Years Week Month Ok Okay Well Oh Wow Ha Haha Hey Look Listen Never Always Maybe').split(/\s+/));

// find characters in the script
export function extractCast(script) {
  const text = script.replace(/[“”]/g, '"').replace(/[‘’]/g, "'"); const lower = text.toLowerCase();
  const sents = text.split(/(?<=[.!?]["']?)\s+/);
  const names = new Map(); const mid = new Set(); // name -> count
  for (const s of sents) { const toks = s.replace(/["()]/g, ' ').split(/\s+/).filter(Boolean); for (let i = 0; i < toks.length; i++) { let w = toks[i].replace(/[^A-Za-z'-]/g, '').replace(/'s$/, ''); if (!/^[A-Z][a-z]{1,}/.test(w) || STOP.has(w)) continue;
    const prev = i > 0 ? toks[i - 1] : ''; if (i > 0 && !/[.!?:]["']?$/.test(prev) && !/^"/.test(toks[i])) mid.add(w);
    let full = w; if (i > 0 && /^(Sir|Lady|King|Queen|Prince|Princess|Captain|Lord|Master|Sensei|Pharaoh|Emperor|Mayor|Dr|Mr|Mrs)$/.test(toks[i - 1].replace(/[^A-Za-z]/g, ''))) full = toks[i - 1].replace(/[^A-Za-z]/g, '') + ' ' + w;
    names.set(full, (names.get(full) || 0) + 1); } }
  // merge "Sir Roland" with "Roland"
  for (const n of [...names.keys()]) if (n.includes(' ')) { const short = n.split(' ').pop(); if (names.has(short)) { names.set(n, names.get(n) + names.get(short)); names.delete(short); } }
  for (const n of [...names.keys()]) if (!mid.has(n.split(' ').pop())) names.delete(n);
  const people = [...names.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, count]) => ({ name, count }));
  // role nouns: "the king", "a fisherman", "the guards"
  const roles = [];
  for (const R of ROLES) for (const w of R.words) { const re = new RegExp(`\\b(the|a|an|his|her|their|old|young|one|every|great|evil|brave|poor|rich)\\s+(?:[a-z]+\\s+)?${w}(s|es)?\\b`, 'i'); const all = [...lower.matchAll(new RegExp(re.source, 'gi'))]; const sing = all.filter((m) => !m[2] && !/\b(was|is|were|be|being|become|became)\s+$/.test(lower.slice(Math.max(0, m.index - 12), m.index))); const defin = sing.filter((m) => /^(the|his|her|their|old|young|great|evil|brave|poor|rich)$/.test(m[1])); if (defin.length || sing.length >= 2) { roles.push({ role: R.id, word: w, at: (defin[0] || sing[0]).index, plural: false }); break; } }
  // attach a role to a named person ("Kafi was a grain keeper", "Tom, the youngest food taster")
  for (const p of people) { const nm = p.name.split(' ').pop(); const re = new RegExp(`${nm}[^.!?]{0,40}?\\b(?:was|is|,|became|the)\\s+(?:a|an|the|only|youngest|oldest|best|worst|young|old|little|\\s)*([a-z ]{3,22})`, 'i'); const m = re.exec(text);
    if (m) for (const R of ROLES) for (const w of R.words) if (new RegExp(`\\b${w}\\b`).test(m[1].toLowerCase())) { p.role = R.id; p.word = w; break; }
    if (!p.role) for (const R of ROLES) if (R.words.some((w) => p.name.toLowerCase().startsWith(w + ' '))) { p.role = R.id; p.word = R.words[0]; }
    if (!p.role && /^sir\b/i.test(p.name)) { p.role = 'soldier'; p.word = 'knight'; } }
  // "If you were a grain keeper..." gives the hero's job
  const yj = /^\s*if you (?:were|was|lived|worked|are)\s+(?:as\s+)?(?:a|an|the)\s+([a-z ]{3,30}?)(?:\s+(?:in|on|at|during|of|for|back)\b|[,.])/i.exec(text); let heroRole = null;
  if (yj) for (const R of ROLES) for (const w of R.words) if (new RegExp(`\\b${w}\\b`).test(yj[1].toLowerCase())) { heroRole = { role: R.id, word: w }; break; }
  // gender from pronouns near the name
  for (const p of people) { const nm = p.name.split(' ').pop(); let he = 0, she = 0; sents.forEach((s, i) => { if (!s.includes(nm)) return; const ctx = (s + ' ' + (sents[i + 1] || '')).toLowerCase(); he += (ctx.match(/\b(he|his|him|himself)\b/g) || []).length; she += (ctx.match(/\b(she|her|hers|herself)\b/g) || []).length; });
    p.female = she > he || FEMALE_WORDS.test((p.word || '') + ' ' + p.name.toLowerCase()) || /^(lady|queen|princess|mrs)\b/i.test(p.name); }
  // build the cast list
  const cast = []; const usedRoles = new Set(people.map((p) => p.role).filter(Boolean));
  people.forEach((p) => cast.push({ name: p.name, role: p.role || 'common', word: p.word || '', female: p.female, mentions: p.count }));
  for (const r of roles) { if (usedRoles.has(r.role) && !ROLES.find((R) => R.id === r.role).royal) continue; if (cast.some((c) => c.role === r.role && !c.name.toLowerCase().includes(r.word))) { if (!ROLES.find((R) => R.id === r.role).royal) continue; }
    if (cast.some((c) => c.name.toLowerCase().includes(r.word))) continue; usedRoles.add(r.role);
    const label = r.word.replace(/\b\w/g, (c) => c.toUpperCase()); cast.push({ name: (r.plural ? '' : 'The ') + label + (r.plural ? 's' : ''), role: r.role, word: r.word, female: FEMALE_WORDS.test(r.word), group: r.plural, mentions: 1 }); }
  for (const A of ANIMALS) if ((text.match(new RegExp(A.re.source, 'gi')) || []).length >= 2) cast.push({ name: A.kind === 'cat' ? 'Cat' : 'Rat', role: A.kind, animal: A.kind, mentions: 1 });
  // hero and mocker
  const humans = cast.filter((c) => !c.animal && !c.group);
  if (!humans.length) cast.unshift({ name: 'Hero', role: 'common', female: false, mentions: 1 });
  const H = cast.filter((c) => !c.animal && !c.group);
  const hero = H.slice().sort((a, b) => b.mentions - a.mentions || (a.role === 'king') - (b.role === 'king'))[0]; hero.part = 'hero';
  const mockRe = /(laugh|mock|teas|joke|made fun|ridicul|sneer|scoff|insult|bully|bullied|called him|called her)/i;
  const alias = (c) => [c.name.split(' ').pop(), c.word].filter(Boolean).map((x) => x.toLowerCase());
  let mocker = null, bestS = 0;
  for (const c of H) { if (c === hero) continue; let sc = 0; const al = alias(c);
    for (const s of sents) { const l = s.toLowerCase(); const mm = mockRe.exec(l); if (mm && al.some((a) => { const k = l.indexOf(a); return k >= 0 && k < mm.index; })) sc += 3;
      const q = /"([^"]+)"([^"]*)/.exec(s); if (q && al.some((a) => q[2].toLowerCase().includes(a))) sc += 3; if (/^[^"]*\bsaid\b/i.test(s) && al.some((a) => l.includes(a))) sc += 1; }
    if (!c.name.startsWith('The ')) sc += 1; if (c.role === 'king' || c.role === 'queen') sc -= 2; if (sc > bestS) { bestS = sc; mocker = c; } }
  if (!mocker) mocker = H.find((c) => c !== hero && c.role !== 'king' && c.role !== 'queen');
  if (!mocker && sents.some((s) => mockRe.test(s))) { mocker = { name: 'Rival', role: 'thief', female: false, mentions: 1 }; cast.push(mocker); }
  if (mocker) mocker.part = 'mocker';
  if (heroRole && (hero.role === 'common' || !hero.role)) { hero.role = heroRole.role; hero.word = heroRole.word; for (let i = cast.length - 1; i >= 0; i--) if (cast[i] !== hero && cast[i].word === heroRole.word && cast[i].name.startsWith('The ')) cast.splice(i, 1); }
  cast.forEach((c) => { c.part = c.part || 'extra'; c.aliases = [c.name.split(' ').pop().toLowerCase(), c.word, c.word && c.word + 's'].filter(Boolean); });
  return cast.sort((a, b) => ({ hero: 0, mocker: 1, extra: 2 }[a.part] - { hero: 0, mocker: 1, extra: 2 }[b.part])).slice(0, 7);
}

// ---------------- designing a look ----------------
const bucket = (hex) => { if (!hex || hex[0] !== '#') return 'x'; const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 30) return mx > 180 ? 'w' : mx > 90 ? 'g' : 'k'; const h = mx === r ? ((g - b) / (mx - mn) + 6) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; return 'h' + Math.round(h) + (mx > 150 ? 'L' : 'D'); };
export const signature = (o) => [o.outfit || 'tee', o.hat || '', o.hairStyle || '', bucket(o.top || o.dress || o.hatCol), bucket(o.hair), o.beard ? 'B' : o.moustache ? 'M' : o.goatee ? 'G' : '', o.kid ? 'K' : '', o.glasses || ''].join('|');
export const OLD_SIGS = new Set(Object.values(PRESETS).filter((p) => !p.animal).map((p) => signature(p.o)));
export function loadUsed() { try { return new Set(JSON.parse(localStorage.getItem('taowak.usedLooks') || '[]')); } catch (e) { return new Set(); } }
export function rememberUsed(looks) { try { const u = loadUsed(); looks.forEach((o) => u.add(signature(o))); localStorage.setItem('taowak.usedLooks', JSON.stringify([...u].slice(-400))); } catch (e) {} }

function hairFor(r, female, kid, elder) { if (female) return { hairStyle: pick(r, ['long', 'bun', 'pigtails', 'curly', 'long']), hair: elder ? pick(r, ['#d8d8d8', '#e2e2e2', '#b8b8b8']) : pick(r, HAIR.slice(0, 10)) };
  const hs = kid ? pick(r, ['spiky', 'hair', 'curly']) : elder ? pick(r, ['bald', 'hair']) : pick(r, ['hair', 'hair', 'spiky', 'curly', 'bald']); return { hairStyle: hs, hair: elder ? pick(r, ['#d8d8d8', '#b8b8b8', '#8a8a8a']) : pick(r, HAIR) }; }
function faceHair(r, o, female, kid, elder, role) { if (female || kid) return; const p = r(); const c = o.hair; if (elder || role === 'priest' && p < 0.5) { o.beard = c; o.moustache = c; return; } if (p < 0.18) { o.beard = c; o.moustache = c; } else if (p < 0.42) o.moustache = c; else if (p < 0.52) o.goatee = c; }

function dress(r, role, world, female, kid) {
  const c1 = pick(r, CLOTH), c2 = pick(r, CLOTH.filter((x) => x !== c1)), e1 = pick(r, EARTH);
  const W = world;
  switch (role) {
    case 'king': case 'prince': if (W === 'egypt') return { outfit: 'pharaoh', hat: 'nemes', hatCol: GOLD, stripe: pick(r, ['#1f3f8a', '#8a1a2a', '#1f6a5a']), cobra: role === 'king', kohl: true, sandal: true, armband: GOLD };
      if (W === 'japan') return { outfit: 'imperial', hakama: pick(r, ['#e8dcc0', '#8a1a2a', '#3a2a7a']), obi: GOLD, hat: 'eboshi' };
      return { outfit: 'royal', top: pick(r, ['#8a1a2a', '#3a2a7a', '#1f3a6a', '#2f5a3a', '#6a1a4a']), hat: 'crown', pants: pick(r, PANTS), shoes: pick(r, SHOES), build: r() < 0.4 ? 'stout' : undefined };
    case 'queen': if (W === 'egypt') return { outfit: 'robe', top: '#f4efe2', sash: pick(r, ['#2f6fb0', GOLD, '#8a1a2a']), hat: 'nemes', hatCol: GOLD, stripe: '#1f3f8a', kohl: true, earring: GOLD, sandal: true };
      return { outfit: r() < 0.5 ? 'royal' : 'dress', top: pick(r, ['#3a2a7a', '#8a1a2a', '#2f6fb0', '#6a1a4a', '#2f5a3a']), hat: 'crown', band: pick(r, ['#2f6fb0', '#c8202a', '#3ab86a']), earring: GOLD, pants: pick(r, PANTS), shoes: pick(r, SHOES) };
    case 'soldier': if (W === 'egypt') return { outfit: 'kilt', hat: 'nemes', hatCol: pick(r, ['#f2efe6', '#2f6fb0', '#c8a050']), stripe: pick(r, ['#c0392b', '#1f3a6a', '#2f6a4a']), armband: GOLD, sandal: true, kohl: true };
      if (W === 'japan') return { outfit: 'kimono', top: c1, pattern: pick(r, ['wave', 'mon', undefined]), hakama: pick(r, ['#2a2a3a', '#3a2a22', '#2a3a4a', '#5a2a2a']), obi: '#e8dcc0', hat: 'chonmage', headband: r() < 0.5 ? pick(r, ['#f2f2f2', '#c0392b', '#1f3a6a']) : undefined, katana: true };
      if (W === 'pirate') return { outfit: 'striped', top: c1, vest: e1, hat: 'bandana', hatCol: c2, pants: pick(r, PANTS), shoes: pick(r, SHOES) };
      if (W === 'road') return { outfit: 'cop', hat: 'copcap', pants: '#1e2a44', shoes: '#111114' };
      return { outfit: 'armor', top: c1, emblem: pick(r, [GOLD, '#f2f2f2', '#111111']), steel: pick(r, ['#b4b8c0', '#9a9ea8', '#c8ccd4']), hat: 'helmet', plume: r() < 0.6 ? c2 : undefined, pants: '#8a8e96', shoes: '#4a4c52' };
    case 'captain': return r() < 0.55 ? { outfit: 'pirateCoat', top: c1, vest: c2, hat: 'tricorne', feather: r() < 0.5 ? '#f2efe6' : undefined, glasses: r() < 0.35 ? pick(r, ['patchL', 'patchR']) : undefined, pants: pick(r, PANTS), shoes: pick(r, SHOES) } : { outfit: 'striped', top: c1, vest: e1, hat: 'bandana', hatCol: c2, pants: pick(r, PANTS), shoes: pick(r, SHOES), patch: r() < 0.4 ? c2 : undefined };
    case 'priest': if (W === 'egypt') return { outfit: 'priest', hat: 'shaved', hairStyle: 'bald', kohl: true, sandal: true, armband: GOLD, earring: r() < 0.5 ? GOLD : undefined };
      if (W === 'japan') return { outfit: 'kimono', top: pick(r, ['#5a4a3a', '#3a3a44', '#6a5a3a', '#e8dcc0']), hakama: pick(r, ['#2a2a3a', '#5a4030']), obi: '#e8dcc0', hat: r() < 0.5 ? 'sensei' : undefined, hairStyle: 'bald' };
      return { outfit: r() < 0.5 ? 'robe' : 'priest', top: pick(r, ['#2a2a5a', '#5a4a3a', '#3a2a4a', '#f4efe2', '#6a1a2a']), sash: pick(r, [GOLD, '#8a1a2a', '#2f6fb0']), hat: r() < 0.6 ? 'hood' : undefined, hatCol: pick(r, ['#2a2a5a', '#5a4a3a', '#3a2a4a']), pants: pick(r, PANTS), shoes: pick(r, SHOES) };
    case 'worker': if (W === 'egypt') return { outfit: 'kilt', hat: r() < 0.5 ? 'nemes' : undefined, hatCol: pick(r, ['#f2efe6', '#e8dcc0']), stripe: pick(r, ['#2f6fb0', '#8a6a3a', '#2f6a4a']), sandal: true, kohl: r() < 0.5 };
      if (W === 'japan') return { outfit: 'kimono', top: e1, hakama: pick(r, ['#4a3a2a', '#3a3a44']), obi: '#c8a050', hat: r() < 0.5 ? 'straw' : 'chonmage' };
      if (W === 'road') return { outfit: r() < 0.5 ? 'overalls' : 'hivis2', top: c1, hat: pick(r, ['hardhat', 'cap', 'beanie']), hatCol: pick(r, ['#f5c02e', '#e2603a', c2]), pants: pick(r, PANTS), shoes: '#6b4426' };
      return { outfit: pick(r, ['tunic', 'tunic', 'overalls', 'vest']), top: e1, patch: r() < 0.4 ? pick(r, EARTH) : undefined, hat: pick(r, ['straw', 'hood', 'flatcap', undefined]), hatCol: pick(r, EARTH), pants: pick(r, PANTS), shoes: pick(r, SHOES) };
    case 'merchant': return { outfit: W === 'road' ? 'suit' : 'merchant', top: c1, trim: GOLD, tie: c2, hat: W === 'road' ? undefined : pick(r, ['tricorne', 'flatcap', undefined]), hatCol: pick(r, ['#2a3a5a', '#3a2a22', '#1a1a1a']), skull: false, pants: pick(r, PANTS), shoes: pick(r, SHOES), build: r() < 0.6 ? 'stout' : undefined, earring: r() < 0.3 ? GOLD : undefined };
    case 'cook': return { outfit: 'apron', hat: undefined, pants: pick(r, PANTS), shoes: pick(r, SHOES), build: r() < 0.6 ? 'stout' : undefined };
    case 'doctor': return { outfit: r() < 0.6 ? 'lab' : 'suit', top: c1, shirt: '#f2f2ee', tie: c2, glasses: pick(r, ['round', 'round', 'square', undefined]), pants: pick(r, PANTS), shoes: pick(r, SHOES) };
    case 'police': return { outfit: r() < 0.6 ? 'cop' : 'trench', top: pick(r, ['#8a6a3a', '#5a4a38', '#3a3a44']), hat: r() < 0.6 ? 'copcap' : 'fedora', pants: '#1e2a44', shoes: '#111114' };
    case 'boss': return { outfit: r() < 0.5 ? 'suit' : 'mayor2', top: pick(r, ['#2a2a3a', '#3a4a3a', '#3a2a4a', '#1f3a6a']), tie: c2, trim: GOLD, hat: r() < 0.3 ? 'tophat' : undefined, pants: pick(r, PANTS), shoes: pick(r, SHOES), build: r() < 0.5 ? 'stout' : undefined, glasses: r() < 0.3 ? 'round' : undefined };
    case 'kid': return { kid: true, outfit: W === 'road' ? pick(r, ['school', 'tee', 'hoodie']) : W === 'japan' ? 'kimono' : W === 'egypt' ? 'kilt' : W === 'pirate' ? 'striped' : 'tunic', top: c1, hakama: '#3a3a44', obi: '#e8dcc0', vest: e1, tie: c2, backpack: W === 'road' && r() < 0.5 ? c2 : undefined, pants: pick(r, PANTS), shoes: pick(r, SHOES), sandal: W === 'egypt' };
    case 'elder': return female ? { outfit: 'granny', glasses: r() < 0.5 ? 'round' : undefined, pants: c1, shoes: pick(r, SHOES) } : { outfit: W === 'japan' ? 'kimono' : pick(r, ['robe', 'vest']), top: pick(r, EARTH), sash: pick(r, CLOTH), hakama: '#3a3a44', obi: '#e8dcc0', hat: r() < 0.4 ? 'flatcap' : undefined, hatCol: pick(r, EARTH), glasses: r() < 0.3 ? 'round' : undefined, pants: pick(r, PANTS), shoes: pick(r, SHOES) };
    case 'jester': return { outfit: 'motley', top: c1, top2: c2, hat: 'jester', hatCol: c2, hatCol2: c1, pants: c1, shoes: c2 };
    case 'driver': return { outfit: r() < 0.5 ? 'racer' : 'trucker', hat: 'cap', hatCol: c1, glasses: r() < 0.4 ? 'square' : undefined, pants: pick(r, PANTS), shoes: pick(r, SHOES) };
    case 'thief': if (W === 'japan') return { outfit: 'kimono', top: '#2a2a30', hakama: '#1a1a20', obi: '#3a3a44', hat: 'bandana', hatCol: '#1a1a20' };
      return { outfit: pick(r, ['trench', 'vest', 'striped', 'hoodie']), top: pick(r, ['#2a2a30', '#3a3a44', '#4a2a2a', '#2a3a2a']), vest: '#2a2a30', hat: pick(r, ['bandana', 'beanie', 'fedora', 'hood']), hatCol: pick(r, ['#1a1a20', '#3a2a2a', '#2a2a3a']), pants: '#2a2a30', shoes: '#111114', goatee: undefined };
    default: // ordinary person of this world
      if (W === 'egypt') return female ? { outfit: 'robe', top: '#f4efe2', sash: c1, kohl: true, earring: GOLD, sandal: true } : { outfit: pick(r, ['kilt', 'robe']), top: '#f4efe2', sash: c1, hat: r() < 0.4 ? 'nemes' : undefined, hatCol: '#f2efe6', stripe: c1, kohl: true, sandal: true, armband: r() < 0.4 ? GOLD : undefined };
      if (W === 'japan') return { outfit: 'kimono', top: c1, pattern: pick(r, ['wave', 'mon', undefined]), hakama: pick(r, ['#2a2a3a', '#3a2a22', '#4a3a5a']), obi: '#e8dcc0', hat: female ? undefined : 'chonmage' };
      if (W === 'pirate') return { outfit: pick(r, ['striped', 'vest', 'pirateCoat']), top: c1, vest: e1, hat: pick(r, ['bandana', 'tricorne', undefined]), hatCol: c2, pants: pick(r, PANTS), shoes: pick(r, SHOES) };
      if (W === 'castle') return female ? { outfit: 'dress', top: c1, pants: c1, shoes: pick(r, SHOES) } : { outfit: 'tunic', top: c1, hat: pick(r, ['hood', undefined, 'straw']), hatCol: e1, pants: pick(r, PANTS), shoes: pick(r, SHOES) };
      return female ? { outfit: pick(r, ['dress', 'tee', 'hoodie']), top: c1, print: r() < 0.3 ? c2 : undefined, pants: pick(r, PANTS), shoes: pick(r, SHOES) } : { outfit: pick(r, ['tee', 'hoodie', 'vest', 'suit']), top: c1, tie: c2, shirt: '#f2f2ee', pants: pick(r, PANTS), shoes: pick(r, SHOES) };
  }
}

const ROLE_LABEL = { king: 'Ruler', queen: 'Queen', prince: 'Prince', soldier: 'Guard / fighter', captain: 'Sailor / pirate', priest: 'Priest / wise one', worker: 'Worker', merchant: 'Merchant / rich', cook: 'Cook', doctor: 'Doctor / inventor', police: 'Police', boss: 'Boss / mayor', kid: 'Kid', elder: 'Old person', jester: 'Jester', driver: 'Driver', thief: 'Villain / thief', common: 'Ordinary person', cat: 'Cat', rat: 'Rat' };
export const ROLE_OPTIONS = Object.entries(ROLE_LABEL);

export function design(ch, world, seed, avoid = new Set()) {
  if (ch.animal) { const r = rng(seed); const furs = ch.animal === 'cat' ? ['#e8a55a', '#3a3438', '#f2efe6', '#9a9aa2', '#c88a4a', '#6a5040', '#d8c0a0'] : ['#8a8a94', '#5a5058', '#a89a8a', '#6a6a72']; return { animal: ch.animal, o: { fur: pick(r, furs), collar: r() < 0.6 ? pick(r, [GOLD, '#c0392b', '#2f6fb0', '#3ab86a']) : undefined } }; }
  let best = null;
  for (let k = 0; k < 40; k++) { const r = rng(seed + k * 7919); const female = !!ch.female, kid = ch.role === 'kid', elder = ch.role === 'elder';
    const o = { ...dress(r, ch.role || 'common', world, female, kid) }; const h = hairFor(r, female, kid, elder); if (!o.hairStyle) o.hairStyle = h.hairStyle; o.hair = h.hair; if (o.hat === 'crown' && female) o.hairStyle = 'long';
    if (!o.pants) o.pants = pick(r, PANTS); if (!o.shoes) o.shoes = pick(r, SHOES); faceHair(r, o, female, kid, elder, ch.role); if (female && !o.earring && r() < 0.4) o.earring = GOLD; if (!o.glasses && !kid && ['common', 'merchant', 'boss', 'doctor', 'elder', 'worker'].includes(ch.role) && r() < 0.15) o.glasses = 'round';
    for (const key of Object.keys(o)) if (o[key] === undefined) delete o[key];
    const sig = signature(o); if (!avoid.has(sig) && !OLD_SIGS.has(sig)) return { o, sig }; if (!best) best = { o, sig }; }
  return best;
}

export function describe(c) { if (c.animal) return (c.animal === 'cat' ? 'Cat' : 'Rat'); const o = c.o || {}; const bits = [];
  const OUT = { royal: 'royal robe', pharaoh: 'pharaoh robes', imperial: 'imperial robes', armor: 'armour', kimono: 'kimono', kilt: 'linen kilt', robe: 'robe', priest: 'priest robes', tunic: 'tunic', overalls: 'overalls', merchant: 'merchant coat', apron: 'apron', lab: 'lab coat', suit: 'suit', cop: 'police uniform', trench: 'trench coat', striped: 'striped shirt', pirateCoat: 'pirate coat', dress: 'dress', granny: 'cardigan', motley: 'jester suit', racer: 'racing jacket', trucker: 'work shirt', school: 'school uniform', tee: 't-shirt', hoodie: 'hoodie', vest: 'waistcoat', hivis2: 'hi-vis vest', mayor2: 'suit' };
  const HAT = { crown: 'crown', nemes: 'headdress', eboshi: 'tall court hat', helmet: 'helmet', chonmage: 'topknot', tricorne: 'tricorne hat', bandana: 'bandana', hood: 'hood', straw: 'straw hat', flatcap: 'flat cap', copcap: 'police cap', fedora: 'fedora', tophat: 'top hat', hardhat: 'hard hat', cap: 'cap', beanie: 'beanie', jester: 'jester hat', sensei: 'sensei hair', shaved: 'shaved head' };
  bits.push(OUT[o.outfit] || 'clothes'); if (HAT[o.hat]) bits.push(HAT[o.hat]); if (o.beard) bits.push('beard'); else if (o.moustache) bits.push('moustache'); if (o.glasses === 'round' || o.glasses === 'square') bits.push('glasses'); if (o.glasses && o.glasses.startsWith('patch')) bits.push('eye patch'); if (o.kid) bits.unshift('young');
  return bits.join(', '); }

// background people for crowds: new looks each project
export function makeExtras(world, seed, n = 8, avoid = new Set()) { const out = []; const roles = { egypt: ['common', 'worker', 'soldier', 'merchant'], japan: ['common', 'soldier', 'worker', 'priest'], pirate: ['captain', 'common', 'captain', 'worker'], road: ['common', 'worker', 'boss', 'driver'], castle: ['common', 'worker', 'soldier', 'merchant'] }[world] || ['common'];
  for (let i = 0; i < n; i++) { const d = design({ role: roles[i % roles.length], female: i % 3 === 1 }, world, seed + i * 1013, avoid); avoid.add(d.sig); out.push({ o: d.o }); } return out; }
export const seedFrom = (s) => hashStr(s + ':' + Date.now());
