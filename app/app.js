// Taowak AI Studio — web app (talks only to its own backend)
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn); else if (k === 'class') e.className = v; else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v); } for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c))); return e; };
const svg = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.innerHTML = d; return s; };
const toast = (m, ms = 3000) => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => (t.hidden = true), ms); };
const cookie = (n) => (document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')) || [])[1];
async function api(path, { method = 'GET', body, form } = {}) {
  const h = {}; if (method !== 'GET') h['x-csrf-token'] = decodeURIComponent(cookie('twk_csrf') || ''); if (body !== undefined) h['content-type'] = 'application/json';
  const r = await fetch(path, { method, headers: h, body: form || (body !== undefined ? JSON.stringify(body) : undefined), credentials: 'same-origin' });
  if (r.status === 204) return null; const j = await r.json().catch(() => ({})); if (r.status === 401 && !path.startsWith('/api/auth/')) { location.hash = '#/login'; throw new Error('Please log in'); }
  if (!r.ok) throw Object.assign(new Error(j.error || `Error ${r.status}`), { status: r.status, data: j }); return j; }
let ME = null; let ENGINES = null; let cleanup = [];
const STATUS = { ready: ['Ready', ''], unavailable: ['Not connected', 'warn'], not_implemented: ['Coming soon', 'mut'], needs_key: ['Needs API key', 'warn'], error: ['Error', 'bad'] };
const chip = (st, label) => { const [t, c] = STATUS[st] || [st, 'mut']; return el('span', { class: 'chip ' + c }, label || t); };

// ---------------- router ----------------
async function route() { cleanup.forEach((f) => f()); cleanup = []; const h = location.hash || '#/'; const root = $('#app');
  if (!ME) { try { const r = await fetch('/api/auth/me', { credentials: 'same-origin' }); ME = r.ok ? (await r.json()).user : null; } catch { ME = null; } }
  if (!ME && !/^#\/(login|register)/.test(h)) { location.hash = '#/login'; return; }
  root.innerHTML = ''; if (ME) root.append(topbar(h));
  const m = /^#\/project\/([\w-]+)/.exec(h);
  try { if (/^#\/(login|register)/.test(h)) root.append(authPage(h.includes('register'))); else if (m) root.append(await projectPage(m[1])); else if (h.startsWith('#/settings')) root.append(await settingsPage()); else root.append(await homePage()); }
  catch (e) { root.append(el('div', { class: 'wrap' }, el('div', { class: 'panel' }, el('h2', {}, 'Something went wrong'), el('p', { class: 'mut' }, e.message)))); } }
window.addEventListener('hashchange', route);
function topbar(h) { return el('header', { class: 'top' }, el('a', { class: 'brand', href: '#/' }, 'TAOWAK AI STUDIO'), el('nav', {}, el('a', { href: '#/', class: h === '#/' || h === '' ? 'on' : '' }, 'Projects'), el('a', { href: '#/settings', class: h.startsWith('#/settings') ? 'on' : '' }, 'Settings'),
  el('button', { on: { click: async () => { await api('/api/auth/logout', { method: 'POST' }); ME = null; location.hash = '#/login'; } } }, 'Log out'))); }

// ---------------- auth ----------------
function authPage(reg) { const f = el('form', { class: 'hero' }, el('h1', {}, 'TAOWAK AI STUDIO'), el('p', { class: 'eyebrow' }, reg ? 'Create your account' : 'Log in to your studio'),
  reg ? el('label', { class: 'field' }, el('span', {}, 'Your name'), el('input', { name: 'displayName', autocomplete: 'name' })) : null,
  el('label', { class: 'field' }, el('span', {}, 'Email'), el('input', { name: 'email', type: 'email', required: true, autocomplete: 'email' })),
  el('label', { class: 'field' }, el('span', {}, 'Password (8+ characters)'), el('input', { name: 'password', type: 'password', required: true, minLength: 8, autocomplete: reg ? 'new-password' : 'current-password' })),
  el('div', { class: 'foot' }, el('a', { href: reg ? '#/login' : '#/register' }, reg ? 'I have an account' : 'Create an account'), el('button', { class: 'btn solid' }, reg ? 'Create account' : 'Log in')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); try { ME = (await api(reg ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body: d })).user; location.hash = '#/'; } catch (err) { toast(err.message); } });
  return el('div', { class: 'auth' }, f); }

// ---------------- home (the studio) ----------------
const KINDS = [
  { id: '2d', label: '2D Animation', sub: 'Cartoons and storytelling', engines: ['anim2d'], icon: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="m3 7 3-4h12l3 4M8 3l2 4M14 3l2 4"/>' },
  { id: '3d', label: '3D Animation', sub: 'Cinematic characters', engines: ['threejs', 'blender_local', 'blender_cloud'], icon: '<path d="m12 2 9 5v10l-9 5-9-5V7z"/><path d="m3 7 9 5 9-5M12 12v10"/>' },
  { id: 'roblox', label: 'Roblox Studio', sub: 'Roblox stories and scenes', engines: ['roblox'], icon: '<rect x="2" y="6" width="20" height="12" rx="6"/><path d="M7 10v4M5 12h4M15 11h.01M18 13h.01"/>' },
  { id: 'aivideo', label: 'AI Video', sub: 'AI-generated video shots', engines: ['ai_video'], icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/>' },
];
const ENGINE_OF = { '2d': 'anim2d', '3d': 'threejs', roblox: 'roblox', aivideo: 'ai_video' };
const kindStatus = (k) => { if (!ENGINES) return null; const sts = k.engines.map((e) => ENGINES[e]?.status); if (k.id === '3d') { const full = ENGINES.blender_local?.status === 'ready' || ENGINES.blender_cloud?.status === 'ready'; return full ? chip('ready', 'Blender connected') : chip('ready', 'Preview ready'); } return chip(sts[0]); };
const LENGTHS = [[30, '30 seconds'], [60, '1 minute'], [180, '3 minutes'], [300, '5 minutes'], [600, '10 minutes'], [900, '15 minutes'], [1200, '20 minutes'], [0, 'Custom']];
async function homePage() { const [{ projects }, eng] = await Promise.all([api('/api/projects'), api('/api/engines')]); ENGINES = eng.engines; let kind = '3d';
  const tiles = el('div', { class: 'tiles' }); const draw = () => { tiles.innerHTML = ''; KINDS.forEach((k) => tiles.append(el('button', { type: 'button', class: 'tile' + (kind === k.id ? ' on' : ''), 'aria-pressed': kind === k.id ? 'true' : 'false', on: { click: () => { kind = k.id; draw(); } } }, svg(k.icon), el('b', {}, k.label), el('small', {}, k.sub), kindStatus(k)))); }; draw();
  const custom = el('label', { class: 'field', hidden: true }, el('span', {}, 'Custom length (minutes)'), el('input', { name: 'custom', type: 'number', min: 1, max: 180, value: 2 }));
  const f = el('form', {}, el('label', { class: 'field' }, el('span', {}, 'Project title'), el('input', { name: 'title', required: true, maxLength: 200, placeholder: 'My Animation Story' })),
    el('label', { class: 'field' }, el('span', {}, 'Describe your story'), el('textarea', { name: 'story', rows: 4, required: true, placeholder: 'A Roblox character discovers a mysterious abandoned city…' })),
    el('div', { class: 'opts' }, el('label', { class: 'field' }, el('span', {}, 'Shape'), el('select', { name: 'aspect' }, el('option', { value: '16:9' }, '16:9 (YouTube)'), el('option', { value: '9:16' }, '9:16 (Shorts)'))),
      el('label', { class: 'field' }, el('span', {}, 'Quality'), el('select', { name: 'res' }, el('option', { value: '1080' }, '1080p'), el('option', { value: '720' }, '720p'), el('option', { value: '2160' }, '4K'))),
      el('label', { class: 'field' }, el('span', {}, 'Length'), el('select', { name: 'len', on: { change: (e) => (custom.hidden = e.target.value !== '0') } }, ...LENGTHS.map(([v, l]) => el('option', { value: v, selected: v === 60 }, l))))),
    custom, el('div', { class: 'foot' }, el('span', { class: 'meta', id: 'meta' }), el('button', { class: 'btn' }, 'Create video')));
  const meta = () => { const d = Object.fromEntries(new FormData(f)); const L = LENGTHS.find(([v]) => String(v) === d.len); $('#meta', f).textContent = `${d.aspect} · ${d.res === '2160' ? '4K' : d.res + 'p'} · ${d.len === '0' ? d.custom + ' min' : L[1]}`; }; f.addEventListener('change', meta); setTimeout(meta);
  f.addEventListener('submit', async (e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); const secs = d.len === '0' ? Math.round(+d.custom * 60) : +d.len;
    try { const { project } = await api('/api/projects', { method: 'POST', body: { title: d.title, kind: secs > 120 ? 'long' : 'short', targetSeconds: secs, engine: ENGINE_OF[kind], data: { story: d.story, aspect: d.aspect, resolution: +d.res, kind } } }); location.hash = '#/project/' + project.id; } catch (err) { toast(err.message); } });
  const list = el('div', { class: 'list' }, projects.length ? projects.map((p) => el('div', { class: 'item' }, el('div', {}, el('a', { href: '#/project/' + p.id }, p.title), el('div', { class: 'sub' }, `${KINDS.find((k) => k.id === p.data.kind)?.label || p.engine} · ${p.targetSeconds ? fmtLen(p.targetSeconds) : ''} · ${p.role}`)), el('a', { class: 'btn sm ghost', href: '#/project/' + p.id }, 'Open'))) : el('p', { class: 'mut' }, 'No projects yet.'));
  return el('div', { class: 'wrap' }, el('section', { class: 'hero' }, el('div', { class: 'row1' }, el('h1', {}, 'TAOWAK AI STUDIO'), el('span', { class: 'chip' }, 'Studio')), el('p', { class: 'eyebrow' }, 'Your all-in-one animation workspace'), tiles, el('hr'), el('h2', {}, 'Create a new project'), f),
    el('section', { class: 'panel', style: 'margin-top:16px' }, el('h2', {}, 'Your projects'), list)); }
const fmtLen = (s) => (s < 60 ? s + ' s' : Math.round(s / 6) / 10 + ' min');

// ---------------- project ----------------
async function projectPage(id) { const [{ project: p, scenes }, { keys }, { jobs }, { assets }] = await Promise.all([api('/api/projects/' + id), api('/api/keys'), api(`/api/projects/${id}/jobs`), api(`/api/projects/${id}/assets`)]);
  const llmKeys = keys.filter((k) => ['openai', 'anthropic', 'ollama'].includes(k.provider)); const vidKeys = keys.filter((k) => ['replicate', 'fal'].includes(k.provider)); const editor = p.role !== 'viewer';
  const wrap = el('div', { class: 'wrap' });
  // header + story
  const story = el('textarea', { rows: 4, disabled: !editor }); story.value = p.data.story || '';
  const save = el('button', { class: 'btn sm ghost', hidden: !editor, on: { click: async () => { await api('/api/projects/' + id, { method: 'PATCH', body: { data: { ...p.data, story: story.value } } }); p.data.story = story.value; toast('Story saved'); } } }, 'Save story');
  wrap.append(el('section', { class: 'hero' }, el('div', { class: 'row1' }, el('h1', { style: 'font-size:clamp(24px,6vw,36px)' }, p.title), el('span', { class: 'chip' }, KINDS.find((k) => k.id === p.data.kind)?.label || p.engine)),
    el('p', { class: 'eyebrow' }, `${p.data.aspect || '16:9'} · ${p.data.resolution || 1080}p · ${fmtLen(p.targetSeconds || 60)} · render: ${p.renderMode}`), el('label', { class: 'field' }, el('span', {}, 'Story'), story), el('div', { class: 'foot' }, el('span'), save)));
  // script writing
  const provSel = el('select', {}, llmKeys.length ? llmKeys.map((k) => el('option', { value: k.provider + '|' + k.label }, `${k.provider} (${k.label})`)) : el('option', { value: '' }, 'No AI key saved yet'));
  const model = el('input', { placeholder: 'model (optional, e.g. gpt-4o-mini, claude-sonnet-4-5, llama3.1)' });
  const writeBtn = el('button', { class: 'btn', disabled: !editor || !llmKeys.length, on: { click: async () => { const [provider, label] = provSel.value.split('|'); try { await api(`/api/projects/${id}/script`, { method: 'POST', body: { provider, label, model: model.value || undefined } }); toast('Writing your script…'); refreshJobs(true); } catch (e) { toast(e.message); } } } }, 'Write script & scenes with AI');
  wrap.append(el('section', { class: 'panel' }, el('h2', {}, 'Script'), llmKeys.length ? null : el('p', { class: 'mut small' }, 'Add an OpenAI-compatible, Anthropic or Ollama key in ', el('a', { href: '#/settings' }, 'Settings'), ' to write scripts with AI.'),
    el('div', { class: 'grid2' }, el('label', { class: 'field' }, el('span', {}, 'Language model'), provSel), el('label', { class: 'field' }, el('span', {}, 'Model name'), model)), el('div', { class: 'foot' }, el('span'), writeBtn),
    p.data.script ? el('pre', { class: 'script' }, p.data.script) : el('p', { class: 'mut' }, 'No script yet.'),
    p.data.characters?.length ? el('div', { style: 'margin-top:12px' }, el('b', {}, 'Characters'), el('ul', {}, p.data.characters.map((c) => el('li', {}, el('b', {}, c.name), ` (${c.role}) — ${c.look || ''}`)))) : null));
  // 3D preview
  const stageBox = el('div', { class: 'stage' }); const info = el('div', { class: 'small mut', style: 'margin-top:8px' }); const models = assets.filter((a) => a.kind === 'model' && a.mime === 'model/gltf-binary');
  const modelSel = el('select', {}, el('option', { value: '' }, 'Stand-in character (built-in)'), models.map((a) => el('option', { value: a.url }, a.meta.name || a.id)));
  const camBtns = ['wide', 'medium', 'close', 'low', 'high', 'orbit'].map((c) => el('button', { class: 'btn sm ghost', on: { click: () => stage?.playCamera(c, 4) } }, c));
  wrap.append(el('section', { class: 'panel' }, el('h2', {}, '3D preview', chip('ready', 'Three.js')), stageBox, el('div', { class: 'foot' }, el('label', { class: 'field', style: 'flex:1;margin:0' }, el('span', {}, 'Character model (GLB)'), modelSel)), el('div', { class: 'foot', style: 'justify-content:flex-start;gap:6px' }, camBtns), info));
  let stage = null; import('./preview.js').then(({ Stage }) => { stage = new Stage(stageBox); stage.placeholder(); stage.playCamera('medium'); info.textContent = 'Built-in stand-in character. Upload a .glb character below to preview your own rig, materials and animation.'; cleanup.push(() => stage.dispose()); })
    .catch((e) => (info.textContent = '3D preview could not start: ' + e.message));
  modelSel.addEventListener('change', async () => { if (!stage) return; if (!modelSel.value) { stage.placeholder(); info.textContent = 'Built-in stand-in character.'; return; } info.textContent = 'Loading model…';
    try { const r = await stage.loadGlb(modelSel.value); stage.playCamera('medium'); info.textContent = `Model check: ${r.meshes} meshes, ${r.skinned} rigged, ${r.bones} bones, ${r.materials} materials, ${r.textures} textures, animations: ${r.animations.map((a) => `${a.name} (${a.seconds}s)`).join(', ') || 'none'}.` + (r.problems.length ? ' ⚠ ' + r.problems.join('; ') : ' ✓ Ready for animation.'); }
    catch (e) { info.textContent = 'Could not load this model: ' + e.message; } });
  // scenes
  const vidSel = el('select', {}, vidKeys.length ? vidKeys.map((k) => el('option', { value: k.provider + '|' + k.label }, `${k.provider} (${k.label})`)) : el('option', { value: '' }, 'No AI video key'));
  const vidModel = el('input', { placeholder: 'video model (optional)' });
  const sceneList = el('div', { class: 'list' }, scenes.length ? scenes.map((s) => { const out = s.output_asset_id && assets.find((a) => a.id === s.output_asset_id);
    return el('div', { class: 'scene' }, el('div', { class: 'foot', style: 'margin:0' }, el('span', { class: 'n' }, `Scene ${s.idx + 1} · ${s.data.camera || ''} · ${s.data.seconds ? s.data.seconds + 's' : ''}`), chip(s.status === 'rendered' ? 'ready' : s.status === 'failed' ? 'error' : 'not_implemented', s.status)),
      s.data.narration ? el('div', {}, s.data.narration) : null, s.data.description ? el('div', { class: 'small mut' }, '🎬 ' + s.data.description + (s.data.setting ? ' — ' + s.data.setting : '')) : null,
      out?.kind === 'video' ? el('video', { src: out.url, controls: true, playsInline: true, preload: 'metadata' }) : null,
      el('div', { class: 'foot', style: 'justify-content:flex-start;gap:6px' }, el('button', { class: 'btn sm ghost', on: { click: () => stage?.playCamera(s.data.camera || 'medium', Math.min(8, s.data.seconds || 4)) } }, 'Preview camera'),
        el('button', { class: 'btn sm', disabled: !editor || !vidKeys.length, on: { click: async () => { const [provider, label] = vidSel.value.split('|'); try { await api(`/api/projects/${id}/video-shots`, { method: 'POST', body: { provider, label, model: vidModel.value || undefined, sceneId: s.id, prompt: [s.data.description, s.data.setting, s.data.action, 'animated, cinematic'].filter(Boolean).join('. '), aspect: p.data.aspect || '16:9', seconds: Math.max(3, Math.min(10, Math.round(s.data.seconds || 5))) } }); toast('AI shot requested'); refreshJobs(true); } catch (e) { toast(e.message); } } } }, 'Make AI video shot'))); }) : el('p', { class: 'mut' }, 'No scenes yet. Write the script with AI to create them.'));
  wrap.append(el('section', { class: 'panel' }, el('h2', {}, 'Scenes', el('span', { class: 'small mut' }, scenes.length + ' scenes')), el('div', { class: 'grid2' }, el('label', { class: 'field' }, el('span', {}, 'AI video provider'), vidSel), el('label', { class: 'field' }, el('span', {}, 'Video model'), vidModel)),
    vidKeys.length ? null : el('p', { class: 'mut small' }, 'Add a Replicate or fal.ai key in ', el('a', { href: '#/settings' }, 'Settings'), ' to make AI video shots.'), sceneList));
  // uploads
  const file = el('input', { type: 'file', accept: 'audio/*,video/*,image/*,.glb,model/gltf-binary' });
  const up = el('button', { class: 'btn sm', disabled: !editor, on: { click: async () => { if (!file.files[0]) return toast('Choose a file first'); const fd = new FormData(); fd.append('file', file.files[0]); up.disabled = true; try { await api(`/api/projects/${id}/assets`, { method: 'POST', form: fd }); toast('Uploaded'); route(); } catch (e) { toast(e.message); } up.disabled = false; } } }, 'Upload');
  wrap.append(el('section', { class: 'panel' }, el('h2', {}, 'Files'), el('p', { class: 'mut small' }, 'Your voice recording, music, GLB characters, reference images or video.'), el('div', { class: 'foot', style: 'justify-content:flex-start' }, file, up),
    el('div', { class: 'list' }, assets.map((a) => el('div', { class: 'item' }, el('div', {}, el('b', {}, a.meta.name || a.meta.prompt?.slice(0, 60) || a.id), el('div', { class: 'sub' }, `${a.mime} · ${(a.size / 1048576).toFixed(2)} MB`)), a.kind === 'audio' ? el('audio', { src: a.url, controls: true, preload: 'none' }) : el('a', { href: a.url, target: '_blank', rel: 'noopener' }, 'Open'))))));
  // jobs
  const jobBox = el('div', { class: 'list' }); wrap.append(el('section', { class: 'panel' }, el('h2', {}, 'Jobs'), jobBox));
  const drawJobs = (js) => { jobBox.innerHTML = ''; if (!js.length) jobBox.append(el('p', { class: 'mut' }, 'Nothing running.'));
    js.forEach((j) => jobBox.append(el('div', { class: 'item' }, el('div', { style: 'flex:1' }, el('b', {}, j.type), ' ', chip(j.status === 'succeeded' ? 'ready' : j.status === 'failed' ? 'error' : j.status === 'cancelled' ? 'not_implemented' : 'unavailable', j.status), el('div', { class: 'bar', style: 'margin-top:6px' }, el('i', { style: `width:${Math.round(j.progress * 100)}%` })), j.error ? el('div', { class: 'sub' }, j.error) : null),
      ['queued', 'running'].includes(j.status) ? el('button', { class: 'btn sm danger', on: { click: async () => { await api(`/api/jobs/${j.id}/cancel`, { method: 'POST' }); refreshJobs(true); } } }, 'Cancel') : ['failed', 'cancelled'].includes(j.status) ? el('button', { class: 'btn sm ghost', on: { click: async () => { await api(`/api/jobs/${j.id}/retry`, { method: 'POST' }); refreshJobs(true); } } }, 'Retry') : null))); };
  drawJobs(jobs); let wasActive = jobs.some((j) => ['queued', 'running'].includes(j.status));
  const refreshJobs = async (force) => { const { jobs: js } = await api(`/api/projects/${id}/jobs`); drawJobs(js); const active = js.some((j) => ['queued', 'running'].includes(j.status)); if (wasActive && !active && !force) { toast('Job finished'); setTimeout(route, 600); } wasActive = active || force; };
  const timer = setInterval(() => { if (wasActive) refreshJobs().catch(() => {}); }, 3000); cleanup.push(() => clearInterval(timer));
  return wrap; }

// ---------------- settings ----------------
const PROVIDERS = [['openai', 'OpenAI-compatible (OpenAI, Groq, Together, LM Studio…)', 'Base URL only for non-OpenAI services'], ['anthropic', 'Anthropic'], ['ollama', 'Ollama (local model, key optional)', 'e.g. http://127.0.0.1:11434'], ['replicate', 'Replicate — AI video'], ['fal', 'fal.ai — AI video'], ['elevenlabs', 'ElevenLabs — voice'], ['fish', 'Fish Audio — voice']];
async function settingsPage() { const [{ keys }, { workers }, eng] = await Promise.all([api('/api/keys'), api('/api/workers'), api('/api/engines')]);
  const prov = el('select', { name: 'provider' }, PROVIDERS.map(([v, l]) => el('option', { value: v }, l)));
  const f = el('form', {}, el('label', { class: 'field' }, el('span', {}, 'Provider'), prov), el('div', { class: 'grid2' }, el('label', { class: 'field' }, el('span', {}, 'API key'), el('input', { name: 'key', type: 'password', autocomplete: 'off', placeholder: 'paste key' })), el('label', { class: 'field' }, el('span', {}, 'Base URL (optional)'), el('input', { name: 'baseUrl', type: 'url', placeholder: 'https://…' }))),
    el('label', { class: 'field' }, el('span', {}, 'Label'), el('input', { name: 'label', value: 'default', maxLength: 40 })), el('div', { class: 'foot' }, el('span', { class: 'meta' }, 'Keys are encrypted on the server and never shown again.'), el('button', { class: 'btn' }, 'Save key')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); if (!d.baseUrl) delete d.baseUrl; if (!d.key) d.key = d.provider === 'ollama' ? 'none' : ''; try { await api('/api/keys', { method: 'POST', body: d }); toast('Key saved'); route(); } catch (err) { toast(err.message); } });
  const keyList = el('div', { class: 'list' }, keys.length ? keys.map((k) => { const res = el('span', { class: 'sub' }); return el('div', { class: 'item' }, el('div', {}, el('b', {}, k.provider), ` (${k.label}) ••••${k.last4}`, el('div', {}, res)), el('div', { class: 'foot', style: 'margin:0' },
    ['openai', 'anthropic', 'ollama', 'replicate', 'fal'].includes(k.provider) ? el('button', { class: 'btn sm', on: { click: async () => { res.textContent = 'Testing…'; try { const r = await api('/api/ai/test', { method: 'POST', body: { provider: k.provider, label: k.label } }); res.textContent = '✓ Works: ' + r.reply; } catch (e) { res.textContent = '✗ ' + e.message; } } } }, 'Test') : null,
    el('button', { class: 'btn sm danger', on: { click: async () => { await api('/api/keys/' + k.id, { method: 'DELETE' }); route(); } } }, 'Delete'))); }) : el('p', { class: 'mut' }, 'No keys yet.'));
  const tokenBox = el('div');
  const wf = el('form', {}, el('label', { class: 'field' }, el('span', {}, 'Name for this computer'), el('input', { name: 'name', required: true, value: 'My PC' })), ME.role === 'admin' ? el('label', { class: 'field' }, el('span', {}, 'Type'), el('select', { name: 'kind' }, el('option', { value: 'local' }, 'My computer (local Blender agent)'), el('option', { value: 'cloud' }, 'Cloud render worker'))) : null, el('div', { class: 'foot' }, el('span'), el('button', { class: 'btn' }, 'Create connection token')), tokenBox);
  wf.addEventListener('submit', async (e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(wf)); try { const r = await api('/api/workers', { method: 'POST', body: d }); tokenBox.replaceChildren(el('p', { class: 'small' }, r.note), el('div', { class: 'token' }, r.token), el('p', { class: 'small mut' }, 'Server address for the agent: ' + location.origin)); } catch (err) { toast(err.message); } });
  const wl = el('div', { class: 'list' }, workers.filter((w) => w.id !== 'server').map((w) => el('div', { class: 'item' }, el('div', {}, el('b', {}, w.name), ` · ${w.kind}`, el('div', { class: 'sub' }, w.capabilities.join(', ') || 'has not checked in yet')), w.revoked ? chip('error', 'revoked') : w.online ? chip('ready', 'online') : w.verified ? chip('unavailable', 'offline') : chip('unavailable', 'never connected'),
    w.revoked ? null : el('button', { class: 'btn sm danger', on: { click: async () => { await api('/api/workers/' + w.id, { method: 'DELETE' }); route(); } } }, 'Revoke'))));
  const engList = el('div', { class: 'list' }, Object.entries(eng.engines).map(([k, e]) => el('div', { class: 'item' }, el('div', {}, el('b', {}, e.label), el('div', { class: 'sub' }, e.detail)), chip(e.status))));
  return el('div', { class: 'wrap' }, el('section', { class: 'panel' }, el('h2', {}, 'AI providers'), f, keyList), el('section', { class: 'panel' }, el('h2', {}, 'Render computers'), el('p', { class: 'mut small' }, 'Connect your Windows PC with Blender (local agent, coming in Phase 6) or a cloud render worker.'), wf, wl),
    el('section', { class: 'panel' }, el('h2', {}, 'Engines'), engList)); }
route();
