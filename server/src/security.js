// Passwords (scrypt), secrets at rest (AES-256-GCM), tokens and signed media URLs (HMAC-SHA256).
import crypto from 'node:crypto';
export const newId = (p = '') => p + crypto.randomBytes(12).toString('base64url');
export const randomToken = (n = 32) => crypto.randomBytes(n).toString('base64url');
export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };
export function hashPassword(pw) { if (typeof pw !== 'string' || pw.length < 8) throw new Error('Password must be at least 8 characters.'); const salt = crypto.randomBytes(16);
  const h = crypto.scryptSync(pw, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p }); return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${h.toString('base64')}`; }
export function verifyPassword(pw, stored) { try { const [alg, N, r, p, salt, hash] = stored.split('$'); if (alg !== 'scrypt') return false; const want = Buffer.from(hash, 'base64');
  const got = crypto.scryptSync(String(pw), Buffer.from(salt, 'base64'), want.length, { N: +N, r: +r, p: +p }); return crypto.timingSafeEqual(want, got); } catch { return false; } }
export function encryptSecret(masterKey, plaintext, aad = '') { const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', masterKey, iv); if (aad) c.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([c.update(String(plaintext), 'utf8'), c.final()]); return { ciphertext: ct, iv, tag: c.getAuthTag() }; }
export function decryptSecret(masterKey, { ciphertext, iv, tag }, aad = '') { const d = crypto.createDecipheriv('aes-256-gcm', masterKey, iv); if (aad) d.setAAD(Buffer.from(aad)); d.setAuthTag(tag);
  return Buffer.concat([d.update(ciphertext), d.final()]).toString('utf8'); }
const macKey = (mk) => crypto.createHmac('sha256', mk).update('media-url-v1').digest();
export function signMedia(masterKey, key, ttlSeconds = 3600, nowMs = Date.now()) { const exp = Math.floor(nowMs / 1000) + ttlSeconds; const sig = crypto.createHmac('sha256', macKey(masterKey)).update(`${key}\n${exp}`).digest('base64url'); return { exp, sig }; }
export function verifyMedia(masterKey, key, exp, sig, nowMs = Date.now()) { if (!exp || !sig || +exp < Math.floor(nowMs / 1000)) return false; const want = crypto.createHmac('sha256', macKey(masterKey)).update(`${key}\n${+exp}`).digest();
  let got; try { got = Buffer.from(String(sig), 'base64url'); } catch { return false; } return got.length === want.length && crypto.timingSafeEqual(got, want); }
