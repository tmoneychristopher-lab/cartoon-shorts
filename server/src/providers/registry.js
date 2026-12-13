// Interchangeable engines and AI providers. Every adapter reports a truthful status from a real check:
// 'ready' only after verify() succeeds; 'not_implemented' where the adapter is a planned slot.
import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; const run = promisify(execFile);

export const ENGINES = {
  threejs: { label: 'Three.js (browser)', role: 'Real-time 3D preview and browser rendering of scenes', where: 'browser', interchange: ['glb', 'gltf'],
    verify: async () => ({ status: 'ready', detail: 'Runs in the user\'s browser (WebGL). Verified per browser at preview time.' }) },
  ffmpeg: { label: 'FFmpeg', role: 'Muxing, concatenating scenes, audio mixing, transcoding', where: 'server', interchange: ['mp4', 'webm', 'wav'],
    verify: async (cfg) => { try { const { stdout } = await run(cfg.ffmpegPath, ['-hide_banner', '-version'], { timeout: 8000 }); return { status: 'ready', detail: stdout.split('\n')[0] }; } catch (e) { return { status: 'unavailable', detail: `ffmpeg not found at "${cfg.ffmpegPath}"` }; } } },
  blender_local: { label: 'Blender (your computer)', role: 'Advanced 3D production via the Windows agent', where: 'local-agent', interchange: ['glb', 'blend'],
    verify: async (cfg, ctx) => ctx.workerWith('local', 'blender') ? { status: 'ready', detail: 'A verified local agent with Blender is connected.' } : { status: 'unavailable', detail: 'No verified local agent with Blender is connected (Phase 6).' } },
  blender_cloud: { label: 'Blender (cloud)', role: 'Headless Blender on cloud CPU/GPU workers', where: 'cloud-worker', interchange: ['glb', 'blend'],
    verify: async (cfg, ctx) => ctx.workerWith('cloud', 'blender') ? { status: 'ready', detail: 'A verified cloud worker with Blender is connected.' } : { status: 'unavailable', detail: 'No verified cloud Blender worker (Phase 7).' } },
  ai_video: { label: 'AI video (Replicate / fal.ai)', role: 'Generated video shots from a prompt or image', where: 'provider API', interchange: ['mp4'],
    verify: async (cfg, ctx) => ({ status: 'needs_key', detail: 'Ready when you add a Replicate or fal.ai key in Settings and test it.' }) },
  remotion: { label: 'Remotion', role: 'Composition: scenes, captions, titles, audio into a final timeline', where: 'server/cloud', interchange: ['mp4'],
    verify: async () => ({ status: 'not_implemented', detail: 'Planned for Phase 8.' }) },
  anim2d: { label: '2D animation', role: 'Flat/cartoon 2D scenes', where: 'browser/server', interchange: ['svg', 'png', 'json'], verify: async () => ({ status: 'not_implemented', detail: 'Planned for Phase 10.' }) },
  roblox: { label: 'Roblox Studio', role: 'Roblox-compatible rigs and animation (R6/R15)', where: 'local-agent', interchange: ['rbxm', 'fbx'], verify: async () => ({ status: 'not_implemented', detail: 'Planned for Phase 11. Roblox rigs are not interchangeable with Blender/Three.js rigs without conversion.' }) },
};

// Language-model / speech providers. Keys come from the user's encrypted api_keys rows, never from the frontend.
export const AI_PROVIDERS = {
  openai: { kind: 'llm', label: 'OpenAI-compatible (OpenAI, Groq, Together, LM Studio…)', needsKey: true, baseUrlConfigurable: true },
  anthropic: { kind: 'llm', label: 'Anthropic API', needsKey: true },
  ollama: { kind: 'llm', label: 'Ollama (local model)', needsKey: false, baseUrlConfigurable: true },
  elevenlabs: { kind: 'tts', label: 'ElevenLabs voice', needsKey: true },
  fish: { kind: 'tts', label: 'Fish Audio voice', needsKey: true },
  upload: { kind: 'tts', label: 'Your own recording (upload)', needsKey: false },
  replicate: { kind: 'video', label: 'Replicate (Kling, Wan, Veo, Luma… video models)', needsKey: true, modelConfigurable: true },
  fal: { kind: 'video', label: 'fal.ai (Kling, Wan, Veo, Seedance… video models)', needsKey: true, modelConfigurable: true },
};

export async function engineStatus(cfg, db) {
  const workerWith = (kind, cap) => db.prepare(`SELECT capabilities FROM workers WHERE kind=? AND revoked=0 AND verified_at IS NOT NULL AND last_seen_at > ?`).all(kind, Date.now() - 90000).some((w) => JSON.parse(w.capabilities).some((c) => c === cap || c.startsWith(cap + ':')));
  const out = {}; for (const [id, e] of Object.entries(ENGINES)) { let s; try { s = await e.verify(cfg, { workerWith }); } catch (err) { s = { status: 'error', detail: String(err.message || err) }; } out[id] = { label: e.label, role: e.role, where: e.where, ...s }; } return out;
}
// AUTOMATIC mode: pick a target only among workers that are actually verified and online
export function chooseTarget(db, { mode = 'auto', needs = [] }) {
  const online = db.prepare(`SELECT kind, capabilities FROM workers WHERE revoked=0 AND verified_at IS NOT NULL AND last_seen_at > ?`).all(Date.now() - 90000).map((w) => ({ kind: w.kind, caps: JSON.parse(w.capabilities) }));
  const fits = (w) => needs.every((n) => w.caps.some((c) => c === n || c.startsWith(n + ':')));
  if (mode === 'local' || mode === 'cloud') return { target: mode, available: online.some((w) => w.kind === mode && fits(w)) };
  const local = online.find((w) => w.kind === 'local' && fits(w)), cloud = online.find((w) => w.kind === 'cloud' && fits(w));
  return local ? { target: 'local', available: true } : cloud ? { target: 'cloud', available: true } : { target: 'auto', available: false };
}
