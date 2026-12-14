import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { createWriteStream } from "node:fs";
import { rm, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { db, schema } from "@/db";
import { mediaKinds, type MediaKind } from "@/db/schema";
import { getUser } from "@/lib/auth";
import { storage, tempDir } from "@/lib/storage";
import { extractPoster, probe } from "@/lib/probe";
import { formatBytes } from "@/components/ui";

export const runtime = "nodejs";

const ALLOWED = /^(image|video|audio)\/|^(text\/plain|text\/markdown|application\/pdf|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|application\/x-subrip|text\/vtt)$/;

function inferKind(mime: string, name: string): MediaKind {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (/\.(txt|md|docx|pdf|srt|vtt)$/i.test(name)) return "script";
  return "other";
}

/**
 * Streaming upload: the browser PUTs the raw file body, which is streamed to a temp file
 * (never held in memory), checked with ffprobe, then moved into storage.
 */
export async function PUT(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const url = new URL(req.url);
  const name = (url.searchParams.get("name") || "upload").slice(0, 255);
  const mime = (req.headers.get("content-type") || "application/octet-stream").split(";")[0].trim();
  const declared = Number(req.headers.get("content-length") || 0);
  const tooBig = `File is larger than ${formatBytes(storage.maxBytes)}, the limit for this storage plan`;
  if (!ALLOWED.test(mime)) return NextResponse.json({ error: `File type ${mime} is not supported` }, { status: 415 });
  if (declared > storage.maxBytes) return NextResponse.json({ error: tooBig }, { status: 413 });
  if (!req.body) return NextResponse.json({ error: "Empty upload" }, { status: 400 });

  const reqKind = url.searchParams.get("kind") as MediaKind | null;
  const kind = reqKind && mediaKinds.includes(reqKind) ? reqKind : inferKind(mime, name);
  const id = randomUUID();
  const ext = path.extname(name).toLowerCase().replace(/[^.a-z0-9]/g, "").slice(0, 10);
  const key = `users/${user.id}/media/${id}${ext}`;

  const dir = await tempDir();
  const tmp = path.join(dir, `upload${ext}`);
  try {
    try {
      await pipeline(Readable.fromWeb(req.body as never), createWriteStream(tmp));
    } catch {
      return NextResponse.json({ error: "Upload was interrupted" }, { status: 400 });
    }
    const size = (await stat(tmp)).size;
    if (size === 0) return NextResponse.json({ error: "File is empty" }, { status: 400 });
    if (size > storage.maxBytes) return NextResponse.json({ error: tooBig }, { status: 413 });

    let meta: Awaited<ReturnType<typeof probe>> | null = null;
    let posterKey: string | null = null;
    if (["image", "video", "audio", "voiceover", "music", "sfx"].includes(kind)) {
      try {
        meta = await probe(tmp);
      } catch {
        return NextResponse.json({ error: "This file couldn't be read as media. It may be corrupt." }, { status: 422 });
      }
      if (kind === "video" && meta.hasVideo) {
        const posterTmp = path.join(dir, "poster.jpg");
        try {
          await extractPoster(tmp, posterTmp, Math.min(1, (meta.durationSec ?? 0) / 3));
          posterKey = `users/${user.id}/media/${id}.poster.jpg`;
          await storage.putFile(posterTmp, posterKey, "image/jpeg");
        } catch { posterKey = null; }
      }
    }

    try {
      await storage.putFile(tmp, key, mime);
    } catch (e) {
      console.error(e);
      if (posterKey) await storage.remove(posterKey).catch(() => {});
      return NextResponse.json({ error: "Storage is unavailable. The file was not saved." }, { status: 502 });
    }

    const [asset] = await db.insert(schema.mediaAssets).values({
      id, userId: user.id, kind, name, mime, sizeBytes: size, storageKey: key, posterKey,
      width: meta?.width ?? null, height: meta?.height ?? null,
      durationSec: kind === "image" ? null : meta?.durationSec ?? null,
    }).returning();
    return NextResponse.json({ asset });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
