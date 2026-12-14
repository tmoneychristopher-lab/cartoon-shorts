import "server-only";
import path from "node:path";
import os from "node:os";
import { createReadStream, createWriteStream, openAsBlob } from "node:fs";
import { copyFile, mkdir, rm, stat, mkdtemp } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

/**
 * Storage drivers. Callers never touch paths or URLs directly.
 * - local: files on the server's disk (development, or a host with a persistent disk)
 * - supabase: Supabase Storage bucket (free-tier hosting with no persistent disk)
 */
export interface StorageDriver {
  name: "local" | "supabase";
  /** Largest single file this driver accepts. */
  maxBytes: number;
  /** Copies a finished local file into storage. */
  putFile(localFile: string, key: string, mime: string): Promise<void>;
  /** Returns a Response serving the file (range-capable), or a redirect to a short-lived signed URL. */
  serve(req: Request, key: string, mime: string, size: number, downloadName?: string): Promise<Response>;
  /** Downloads to a temp file for FFmpeg; caller deletes it. */
  toLocalFile(key: string): Promise<string>;
  remove(key: string): Promise<void>;
}

export async function tempDir() {
  return mkdtemp(path.join(os.tmpdir(), "cutline-"));
}

// ---------- local disk ----------
const root = path.resolve(process.env.STORAGE_DIR || "./storage");
function safePath(key: string) {
  const p = path.resolve(root, key);
  if (!p.startsWith(root + path.sep)) throw new Error("Invalid storage key");
  return p;
}

const local: StorageDriver = {
  name: "local",
  maxBytes: 4 * 1024 ** 3,
  async putFile(localFile, key) {
    const p = safePath(key);
    await mkdir(path.dirname(p), { recursive: true });
    await copyFile(localFile, p);
  },
  async serve(req, key, mime, _size, downloadName) {
    const p = safePath(key);
    let total: number;
    try { total = (await stat(p)).size; } catch { return new Response("File missing from storage", { status: 404 }); }
    const headers = baseHeaders(mime, downloadName);
    const range = req.headers.get("range")?.match(/bytes=(\d*)-(\d*)/);
    if (range) {
      let start = range[1] ? parseInt(range[1]) : NaN;
      let end = range[2] ? parseInt(range[2]) : total - 1;
      if (isNaN(start)) { start = Math.max(0, total - end); end = total - 1; }
      end = Math.min(end, total - 1);
      if (start > end || start >= total) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
      headers.set("Content-Range", `bytes ${start}-${end}/${total}`);
      headers.set("Content-Length", String(end - start + 1));
      return new Response(Readable.toWeb(createReadStream(p, { start, end })) as ReadableStream, { status: 206, headers });
    }
    headers.set("Content-Length", String(total));
    return new Response(Readable.toWeb(createReadStream(p)) as ReadableStream, { status: 200, headers });
  },
  async toLocalFile(key) {
    const dir = await tempDir();
    const out = path.join(dir, path.basename(key));
    await copyFile(safePath(key), out);
    return out;
  },
  async remove(key) { await rm(safePath(key), { force: true }); },
};

function baseHeaders(mime: string, downloadName?: string) {
  const h = new Headers({ "Content-Type": mime, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" });
  if (downloadName) h.set("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`);
  return h;
}

// ---------- Supabase Storage ----------
function supabaseDriver(): StorageDriver {
  const base = process.env.SUPABASE_URL!.replace(/\/$/, "") + "/storage/v1";
  const key = process.env.SUPABASE_SERVICE_KEY!;
  const bucket = process.env.SUPABASE_BUCKET || "cutline-media";
  const auth = { apikey: key, Authorization: `Bearer ${key}` };
  const objPath = (k: string) => k.split("/").map(encodeURIComponent).join("/");

  async function fail(res: Response, what: string): Promise<never> {
    const body = await res.text().catch(() => "");
    throw new Error(`Supabase Storage ${what} failed (${res.status}): ${body.slice(0, 300)}`);
  }

  return {
    name: "supabase",
    // Supabase's free plan caps each file at 50 MB; raise SUPABASE_MAX_MB on paid plans.
    maxBytes: Number(process.env.SUPABASE_MAX_MB || 50) * 1024 ** 2,
    async putFile(localFile, k, mime) {
      const res = await fetch(`${base}/object/${bucket}/${objPath(k)}`, {
        method: "POST",
        headers: { ...auth, "Content-Type": mime, "x-upsert": "true" },
        body: await openAsBlob(localFile),
      });
      if (!res.ok) await fail(res, "upload");
    },
    async serve(_req, k, _mime, _size, downloadName) {
      // The browser streams and seeks directly from Supabase's CDN via a short-lived signed URL.
      const res = await fetch(`${base}/object/sign/${bucket}/${objPath(k)}`, {
        method: "POST",
        headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({ expiresIn: 3600 }),
      });
      if (!res.ok) return new Response("File missing from storage", { status: 404 });
      const { signedURL } = (await res.json()) as { signedURL: string };
      let url = base + signedURL;
      if (downloadName) url += `&download=${encodeURIComponent(downloadName)}`;
      return Response.redirect(url, 302);
    },
    async toLocalFile(k) {
      const res = await fetch(`${base}/object/authenticated/${bucket}/${objPath(k)}`, { headers: auth });
      if (!res.ok || !res.body) await fail(res, "download");
      const dir = await tempDir();
      const out = path.join(dir, path.basename(k));
      await pipeline(Readable.fromWeb(res.body as never), createWriteStream(out));
      return out;
    },
    async remove(k) {
      const res = await fetch(`${base}/object/${bucket}`, {
        method: "DELETE",
        headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({ prefixes: [k] }),
      });
      if (!res.ok && res.status !== 404) await fail(res, "delete");
    },
  };
}

export const storage: StorageDriver =
  process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY ? supabaseDriver() : local;
