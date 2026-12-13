import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';
import { loadConfig } from '../src/config.js';
export function tmpCfg(extra = {}) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'taowak-')); return loadConfig({ dataDir: dir, masterKey: crypto.randomBytes(32).toString('base64'), webDir: path.resolve('../web'), ...extra }); }
export function addUser(db, id = 'u1') { db.prepare("INSERT INTO users (id,email,password_hash,created_at) VALUES (?,?,?,?)").run(id, id + '@t.dev', 'x', Date.now()); return id; }
export function addWorker(db, { id = 'w1', kind = 'local', owner = 'u1', caps = [], verified = true }) { db.prepare("INSERT INTO workers (id,owner_id,kind,name,token_hash,capabilities,verified_at,last_seen_at,created_at) VALUES (?,?,?,?,?,?,?,?,?)").run(id, owner, kind, id, 'h', JSON.stringify(caps), verified ? Date.now() : null, Date.now(), Date.now()); return { id, kind, ownerId: owner, capabilities: caps }; }
