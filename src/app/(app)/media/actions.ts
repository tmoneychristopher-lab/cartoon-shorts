"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { mediaKinds, type MediaKind } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { storage } from "@/lib/storage";

export async function deleteMedia(id: string) {
  const user = await requireUser();
  const [a] = await db.delete(schema.mediaAssets)
    .where(and(eq(schema.mediaAssets.id, id), eq(schema.mediaAssets.userId, user.id)))
    .returning();
  if (a) {
    await storage.remove(a.storageKey);
    if (a.posterKey) await storage.remove(a.posterKey);
  }
  revalidatePath("/media");
  return { ok: Boolean(a) };
}

export async function updateMedia(id: string, patch: { name?: string; kind?: string; projectId?: string | null; tags?: string[] }) {
  const user = await requireUser();
  const set: Partial<typeof schema.mediaAssets.$inferInsert> = {};
  if (patch.name !== undefined) {
    const n = patch.name.trim().slice(0, 255);
    if (!n) return { error: "Name can't be empty" };
    set.name = n;
  }
  if (patch.kind !== undefined) {
    if (!mediaKinds.includes(patch.kind as MediaKind)) return { error: "Unknown category" };
    set.kind = patch.kind as MediaKind;
  }
  if (patch.tags !== undefined) set.tags = patch.tags.map((t) => t.trim().slice(0, 40)).filter(Boolean).slice(0, 20);
  if (patch.projectId !== undefined) {
    if (patch.projectId) {
      const p = await db.query.projects.findFirst({
        where: and(eq(schema.projects.id, patch.projectId), eq(schema.projects.userId, user.id)),
      });
      if (!p) return { error: "Project not found" };
    }
    set.projectId = patch.projectId || null;
  }
  await db.update(schema.mediaAssets).set(set)
    .where(and(eq(schema.mediaAssets.id, id), eq(schema.mediaAssets.userId, user.id)));
  revalidatePath("/media");
  return { ok: true };
}
