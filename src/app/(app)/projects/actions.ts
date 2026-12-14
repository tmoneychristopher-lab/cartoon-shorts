"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { creationModes } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getProject } from "@/lib/projects";

export type FormState = { error?: string; ok?: boolean } | undefined;

const projectSchema = z.object({
  title: z.string().trim().min(1, "Give the video a title").max(200),
  creationMode: z.enum(creationModes),
  topic: z.string().trim().max(20000).optional().default(""),
  durationMin: z.coerce.number().min(1).max(120).default(10),
  language: z.string().max(40).default("English"),
  format: z.enum(["16:9", "9:16", "1:1"]).default("16:9"),
  visualStyle: z.string().max(80).default(""),
  voice: z.string().max(120).default(""),
  model: z.string().max(80).default(""),
  instructions: z.string().max(5000).default(""),
  research: z.preprocess((v) => v === "on" || v === "true", z.boolean()).default(false),
  brandProfileId: z.string().optional().default(""),
});

async function validBrand(userId: string, id: string) {
  if (!id) return null;
  const b = await db.query.brandProfiles.findFirst({
    where: and(eq(schema.brandProfiles.id, id), eq(schema.brandProfiles.userId, userId)),
  });
  return b ? b.id : null;
}

function toValues(d: z.infer<typeof projectSchema>) {
  const { title, creationMode, brandProfileId: _b, ...settings } = d;
  return { title, creationMode, settings };
}

export async function createProject(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = projectSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = toValues(parsed.data);
  const [p] = await db.insert(schema.projects).values({
    userId: user.id, ...v, brandProfileId: await validBrand(user.id, parsed.data.brandProfileId),
  }).returning({ id: schema.projects.id });
  revalidatePath("/dashboard");
  redirect(`/projects/${p.id}`);
}

export async function updateProject(id: string, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = projectSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = toValues(parsed.data);
  const res = await db.update(schema.projects)
    .set({ ...v, brandProfileId: await validBrand(user.id, parsed.data.brandProfileId), updatedAt: new Date() })
    .where(and(eq(schema.projects.id, id), eq(schema.projects.userId, user.id)))
    .returning({ id: schema.projects.id });
  if (!res.length) return { error: "Project not found" };
  revalidatePath(`/projects/${id}`);
  return { ok: true };
}

export async function renameProject(id: string, title: string) {
  const user = await requireUser();
  const t = title.trim().slice(0, 200);
  if (!t) return { error: "Title can't be empty" };
  await db.update(schema.projects).set({ title: t, updatedAt: new Date() })
    .where(and(eq(schema.projects.id, id), eq(schema.projects.userId, user.id)));
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function duplicateProject(id: string) {
  const user = await requireUser();
  const p = await getProject(user.id, id);
  if (!p) return { error: "Project not found" };
  const [copy] = await db.insert(schema.projects).values({
    userId: user.id, title: `${p.title} (copy)`, status: p.status === "rendering" ? "editing" : p.status,
    creationMode: p.creationMode, settings: p.settings, brandProfileId: p.brandProfileId,
    research: p.research, script: p.script, timeline: p.timeline,
    thumbnailAssetId: p.thumbnailAssetId, durationSec: p.durationSec,
  }).returning({ id: schema.projects.id });
  revalidatePath("/", "layout");
  return { ok: true, id: copy.id };
}

export async function deleteProject(id: string) {
  const user = await requireUser();
  await db.delete(schema.projects).where(and(eq(schema.projects.id, id), eq(schema.projects.userId, user.id)));
  revalidatePath("/", "layout");
  return { ok: true };
}
