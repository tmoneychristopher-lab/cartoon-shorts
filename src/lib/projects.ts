import "server-only";
import { and, desc, eq, ilike } from "drizzle-orm";
import { db, schema } from "@/db";

export async function listProjects(userId: string, opts: { q?: string; status?: string; limit?: number } = {}) {
  const conds = [eq(schema.projects.userId, userId)];
  if (opts.q) conds.push(ilike(schema.projects.title, `%${opts.q.replace(/[%_]/g, "\\$&")}%`));
  if (opts.status) conds.push(eq(schema.projects.status, opts.status as never));
  return db
    .select({
      id: schema.projects.id, title: schema.projects.title, status: schema.projects.status,
      creationMode: schema.projects.creationMode, durationSec: schema.projects.durationSec,
      settings: schema.projects.settings, thumbnailAssetId: schema.projects.thumbnailAssetId,
      createdAt: schema.projects.createdAt, updatedAt: schema.projects.updatedAt,
    })
    .from(schema.projects)
    .where(and(...conds))
    .orderBy(desc(schema.projects.updatedAt))
    .limit(opts.limit ?? 200);
}
export type ProjectRow = Awaited<ReturnType<typeof listProjects>>[number];

export async function getProject(userId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await db.query.projects.findFirst({
    where: and(eq(schema.projects.id, id), eq(schema.projects.userId, userId)),
  })) ?? null;
}
