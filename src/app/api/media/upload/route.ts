import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { db, schema } from "@/db";
import { mediaKinds, type MediaKind } from "@/db/schema";
import { getUser } from "@/lib/auth";
import { storage } from "@/lib/storage";
import { extractPoster, probe } from "@/lib/probe";

export const runtime = "nodejs";
const MAX_BYTES = 4 * 1024 ** 3;

const ALLOWED = /^(image|video|audio)\/|^(text\/plain|text\/markdown|application\/pdf|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|application\/x-subrip|text\/vtt)$/;

function inferKind(mime: string, name: string): MediaKind {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (/\.(txt|md|docx|pdf|srt|vtt)$/i.test(name)) return "script";
  return "other";
}

/**
 * Streaming upload: the browser PUTs the raw file body, so large videos never sit in memory.
 * Metadata comes from query params; size, dimensions and duration come from the stored file itself.
 */
export async function PUT(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const url = new URL(req.url);
  const name = (url.searchParams.get("name") || "upload").slice(0, 255);
  const mime = (req.headers.get("content-type") || "application/octet-stream").split(";")[0].trim();
  const declared = Number(req.headers.get("content-length") || 0);
  if (!ALLOWED.test(mime)) return NextResponse.json({ error: `File type ${mime} is not supported` }, { status: 415 });
  if (declared > MAX_BYTES) return NextResponse.json({ error: "File is larger than 4 GB" }, { status: 413 });
  if (!req.body) return NextResponse.json({ error: "Empty upload" }, { status: 400 });

  const reqKind = url.searchParams.get("kind") as MediaKind | null;
  const kind = reqKind && mediaKinds.includes(reqKind) ? reqKind : inferKind(mime, name);

  const id = randomUUID();
  const ext = path.extname(name).toLowerCase().replace(/[^.a-z0-9]/g, "").slice(0, 10);
  const key = `users/${user.id}/media/${id}${ext}`;

  let size: number;
  try {
    size = await storage.put(key, req.body);
  } catch {
    await storage.remove(key);
    return NextResponse.json({ error: "Upload was interrupted" }, { status: 400 });
  }
  if (size === 0) { await storage.remove(key); return NextResponse.json({ error: "File is empty" }, { status: 400 }); }

  let meta: Awaited<ReturnType<typeof probe>> | null = null;
  let posterKey: string | null = null;
  if (/^(image|video|audio)$/.test(kind) || ["voiceover", "music", "sfx"].includes(kind)) {
    try {
      meta = await probe(storage.localPath(key));
    } catch {
      await storage.remove(key);
      return NextResponse.json({ error: "This file couldn't be read as media. It may be corrupt." }, { status: 422 });
    }
    if (kind === "video" && meta.hasVideo) {
      posterKey = `users/${user.id}/media/${id}.poster.jpg`;
      try { await extractPoster(storage.localPath(key), storage.localPath(posterKey), Math.min(1, (meta.durationSec ?? 0) / 3)); }
      catch { posterKey = null; }
    }
  }

  const [asset] = await db.insert(schema.mediaAssets).values({
    id, userId: user.id, kind, name, mime, sizeBytes: size, storageKey: key, posterKey,
    width: meta?.width ?? null, height: meta?.height ?? null,
    durationSec: kind === "image" ? null : meta?.durationSec ?? null,
  }).returning();

  return NextResponse.json({ asset });
}
