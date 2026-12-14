"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { hashPassword, requireUser, verifyPassword } from "@/lib/auth";

export type SettingsState = { error?: string; ok?: string } | undefined;

export async function updateProfile(_: SettingsState, form: FormData): Promise<SettingsState> {
  const user = await requireUser();
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  if (!name) return { error: "Name can't be empty" };
  await db.update(schema.users).set({ name }).where(eq(schema.users.id, user.id));
  revalidatePath("/", "layout");
  return { ok: "Profile saved" };
}

export async function changePassword(_: SettingsState, form: FormData): Promise<SettingsState> {
  const user = await requireUser();
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  if (!(await verifyPassword(user.passwordHash, current))) return { error: "Current password is incorrect" };
  if (next.length < 8) return { error: "New password must be at least 8 characters" };
  await db.update(schema.users).set({ passwordHash: await hashPassword(next) }).where(eq(schema.users.id, user.id));
  // Sign out other devices; this session stays.
  const { cookies } = await import("next/headers");
  const { createHash } = await import("node:crypto");
  const token = (await cookies()).get("cutline_session")?.value ?? "";
  await db.delete(schema.sessions).where(and(eq(schema.sessions.userId, user.id),
    ne(schema.sessions.id, createHash("sha256").update(token).digest("hex"))));
  return { ok: "Password changed. Other devices were signed out." };
}
