"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";

export type BrandState = { error?: string; ok?: boolean } | undefined;

const text = (max: number) => z.string().trim().max(max).default("");
const list = z.string().default("").transform((s) => s.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 20));

const brandSchema = z.object({
  channelName: z.string().trim().min(1, "Channel name is required").max(120),
  description: text(2000),
  visualIdentity: text(2000),
  colors: list.pipe(z.array(z.string().regex(/^#[0-9a-f]{6}$/i, "Colors must be hex values like #FF5C35"))),
  scriptStyle: text(2000),
  narrationStyle: text(2000),
  preferredVoice: text(200),
  editingPreferences: text(2000),
  musicPreferences: text(2000),
  footageSources: list,
  contentRules: text(4000),
  introOutro: text(2000),
});

export async function saveBrand(id: string | null, _: BrandState, form: FormData): Promise<BrandState> {
  const user = await requireUser();
  const parsed = brandSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (id) {
    const r = await db.update(schema.brandProfiles).set({ ...parsed.data, updatedAt: new Date() })
      .where(and(eq(schema.brandProfiles.id, id), eq(schema.brandProfiles.userId, user.id))).returning({ id: schema.brandProfiles.id });
    if (!r.length) return { error: "Profile not found" };
    revalidatePath("/brands");
    return { ok: true };
  }
  await db.insert(schema.brandProfiles).values({ userId: user.id, ...parsed.data });
  revalidatePath("/brands");
  redirect("/brands");
}

export async function deleteBrand(id: string) {
  const user = await requireUser();
  await db.delete(schema.brandProfiles).where(and(eq(schema.brandProfiles.id, id), eq(schema.brandProfiles.userId, user.id)));
  revalidatePath("/brands");
  redirect("/brands");
}
