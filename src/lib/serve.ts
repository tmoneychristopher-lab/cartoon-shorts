import "server-only";
import { Readable } from "node:stream";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getUser } from "./auth";
import { storage } from "./storage";

export async function ownedAsset(id: string) {
  const user = await getUser();
  if (!user || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await db.query.mediaAssets.findFirst({
    where: and(eq(schema.mediaAssets.id, id), eq(schema.mediaAssets.userId, user.id)),
  })) ?? null;
}

/** Serves a stored file with HTTP Range support so video and audio can seek. */
export async function serveFile(req: Request, key: string, mime: string, downloadName?: string) {
  let total: number;
  try { total = await storage.size(key); } catch { return new Response("File missing from storage", { status: 404 }); }
  const headers = new Headers({
    "Content-Type": mime, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  });
  if (downloadName) headers.set("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`);
  const range = req.headers.get("range")?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    let start = range[1] ? parseInt(range[1]) : NaN;
    let end = range[2] ? parseInt(range[2]) : total - 1;
    if (isNaN(start)) { start = Math.max(0, total - end); end = total - 1; }
    end = Math.min(end, total - 1);
    if (start > end || start >= total) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
    }
    headers.set("Content-Range", `bytes ${start}-${end}/${total}`);
    headers.set("Content-Length", String(end - start + 1));
    return new Response(Readable.toWeb(storage.stream(key, { start, end })) as ReadableStream, { status: 206, headers });
  }
  headers.set("Content-Length", String(total));
  return new Response(Readable.toWeb(storage.stream(key)) as ReadableStream, { status: 200, headers });
}
