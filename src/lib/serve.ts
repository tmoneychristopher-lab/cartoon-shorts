import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getUser } from "./auth";

export async function ownedAsset(id: string) {
  const user = await getUser();
  if (!user || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await db.query.mediaAssets.findFirst({
    where: and(eq(schema.mediaAssets.id, id), eq(schema.mediaAssets.userId, user.id)),
  })) ?? null;
}
