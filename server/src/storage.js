// File storage. LocalStorage works now; S3Storage (any S3-compatible cloud) is declared for Phase 7 and refuses to pretend.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { pipeline } from 'node:stream/promises';
const SAFE = /^[A-Za-z0-9_\-/.]+$/;
export class LocalStorage {
  constructor(root) { this.root = path.resolve(root); fs.mkdirSync(this.root, { recursive: true }); this.kind = 'local'; }
  resolve(key) { if (!SAFE.test(key) || key.includes('..') || key.startsWith('/')) throw new Error('Bad storage key'); const p = path.resolve(this.root, key); if (!p.startsWith(this.root + path.sep)) throw new Error('Bad storage key'); return p; }
  async put(key, src, { maxBytes = Infinity } = {}) { const p = this.resolve(key); fs.mkdirSync(path.dirname(p), { recursive: true }); const tmp = p + '.part'; const hash = crypto.createHash('sha256'); let size = 0;
    const counter = async function* (s) { for await (const chunk of s) { size += chunk.length; if (size > maxBytes) throw Object.assign(new Error('File too large'), { code: 'too_large' }); hash.update(chunk); yield chunk; } };
    const stream = Buffer.isBuffer(src) || typeof src === 'string' ? [Buffer.from(src)] : src;
    try { await pipeline(stream, counter, fs.createWriteStream(tmp)); fs.renameSync(tmp, p); } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
    return { key, size, sha256: hash.digest('hex') }; }
  exists(key) { return fs.existsSync(this.resolve(key)); }
  stat(key) { return fs.statSync(this.resolve(key)); }
  createReadStream(key, opts) { return fs.createReadStream(this.resolve(key), opts); }
  async remove(key) { fs.rmSync(this.resolve(key), { force: true }); }
}
export class S3Storage { constructor() { this.kind = 's3'; } async put() { throw new Error('S3 storage is not implemented yet (Phase 7).'); } }
export function makeStorage(cfg) { return new LocalStorage(cfg.storageDir); }
// magic-number checks so an upload is what it says it is
export function sniffMime(buf) { const b = buf.subarray(0, 16); const s = b.toString('latin1');
  if (s.slice(4, 8) === 'ftyp') return s.slice(8, 11) === 'M4A' ? 'audio/mp4' : 'video/mp4'; if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'video/webm';
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WAVE') return 'audio/wav'; if (s.startsWith('ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'audio/mpeg'; if (s.startsWith('OggS')) return 'audio/ogg';
  if (b[0] === 0x89 && s.slice(1, 4) === 'PNG') return 'image/png'; if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg'; if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'image/webp';
  if (s.startsWith('glTF')) return 'model/gltf-binary'; if (s.startsWith('BLENDER')) return 'application/x-blender'; return null; }
