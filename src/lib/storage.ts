import "server-only";
import path from "node:path";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rm, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

/**
 * Storage driver interface. Stage 1 ships the local-disk driver used in development.
 * An S3-compatible driver (Supabase Storage, AWS S3, Cloudflare R2) plugs in here at deployment
 * without changes to callers.
 */
export interface StorageDriver {
  put(key: string, body: ReadableStream<Uint8Array> | Readable): Promise<number>;
  stream(key: string, range?: { start: number; end: number }): Readable;
  size(key: string): Promise<number>;
  localPath(key: string): string; // used by FFmpeg workers
  remove(key: string): Promise<void>;
}

const root = path.resolve(process.env.STORAGE_DIR || "./storage");

function safePath(key: string) {
  const p = path.resolve(root, key);
  if (!p.startsWith(root + path.sep)) throw new Error("Invalid storage key");
  return p;
}

export const storage: StorageDriver = {
  async put(key, body) {
    const p = safePath(key);
    await mkdir(path.dirname(p), { recursive: true });
    const src = body instanceof Readable ? body : Readable.fromWeb(body as never);
    await pipeline(src, createWriteStream(p));
    return (await stat(p)).size;
  },
  stream(key, range) {
    return createReadStream(safePath(key), range);
  },
  async size(key) {
    return (await stat(safePath(key))).size;
  },
  localPath: safePath,
  async remove(key) {
    await rm(safePath(key), { force: true });
  },
};
