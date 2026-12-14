import {
  pgTable, uuid, text, timestamp, integer, jsonb, real, bigint, numeric, pgEnum, index,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull().default(""),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha256 of the session token; the raw token only lives in the cookie
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const brandProfiles = pgTable("brand_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  channelName: text("channel_name").notNull(),
  description: text("description").notNull().default(""),
  visualIdentity: text("visual_identity").notNull().default(""),
  colors: jsonb("colors").$type<string[]>().notNull().default([]),
  scriptStyle: text("script_style").notNull().default(""),
  narrationStyle: text("narration_style").notNull().default(""),
  preferredVoice: text("preferred_voice").notNull().default(""),
  editingPreferences: text("editing_preferences").notNull().default(""),
  musicPreferences: text("music_preferences").notNull().default(""),
  footageSources: jsonb("footage_sources").$type<string[]>().notNull().default([]),
  contentRules: text("content_rules").notNull().default(""),
  introOutro: text("intro_outro").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("brand_profiles_user_idx").on(t.userId)]);

export const projectStatus = pgEnum("project_status", [
  "draft", "researching", "scripting", "voicing", "visuals", "assembling", "editing", "rendering", "complete", "failed",
]);

export const creationModes = [
  "topic", "brief", "outline", "script", "voiceover", "footage", "talking_head", "avatar",
] as const;
export type CreationMode = (typeof creationModes)[number];

export type ProjectSettings = {
  topic?: string;
  durationMin?: number;
  language?: string;
  format?: "16:9" | "9:16" | "1:1";
  visualStyle?: string;
  voice?: string;
  model?: string;
  instructions?: string;
  research?: boolean;
};

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  status: projectStatus("status").notNull().default("draft"),
  creationMode: text("creation_mode").$type<CreationMode>().notNull().default("topic"),
  settings: jsonb("settings").$type<ProjectSettings>().notNull().default({}),
  brandProfileId: uuid("brand_profile_id").references(() => brandProfiles.id, { onDelete: "set null" }),
  research: jsonb("research"), // Stage 4
  script: jsonb("script"), // Stage 4
  timeline: jsonb("timeline"), // Stage 2: canonical timeline document shared by editor, agent and renderer
  thumbnailAssetId: uuid("thumbnail_asset_id"),
  durationSec: real("duration_sec"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("projects_user_idx").on(t.userId, t.updatedAt)]);

export const mediaKinds = ["image", "video", "audio", "voiceover", "music", "sfx", "script", "other"] as const;
export type MediaKind = (typeof mediaKinds)[number];

export const mediaAssets = pgTable("media_assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  kind: text("kind").$type<MediaKind>().notNull(),
  name: text("name").notNull(),
  mime: text("mime").notNull(),
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
  storageKey: text("storage_key").notNull(),
  posterKey: text("poster_key"),
  width: integer("width"),
  height: integer("height"),
  durationSec: real("duration_sec"),
  source: text("source").notNull().default("upload"), // upload | generated | stock
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("media_user_idx").on(t.userId, t.createdAt)]);

export const jobStatus = pgEnum("job_status", ["queued", "running", "succeeded", "failed", "cancelled"]);

export const jobs = pgTable("jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // research | script | tts | visuals | render | thumbnail ...
  status: jobStatus("status").notNull().default("queued"),
  progress: integer("progress").notNull().default(0),
  message: text("message").notNull().default(""),
  input: jsonb("input"),
  output: jsonb("output"),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
}, (t) => [index("jobs_user_idx").on(t.userId, t.createdAt), index("jobs_status_idx").on(t.status, t.createdAt)]);

export const usageEvents = pgTable("usage_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  jobId: uuid("job_id").references(() => jobs.id, { onDelete: "set null" }),
  provider: text("provider").notNull(),
  operation: text("operation").notNull(),
  units: real("units").notNull(),
  unitLabel: text("unit_label").notNull(),
  costUsd: numeric("cost_usd", { precision: 10, scale: 4 }).notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("usage_user_idx").on(t.userId, t.createdAt)]);

export type User = typeof users.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type MediaAsset = typeof mediaAssets.$inferSelect;
export type BrandProfile = typeof brandProfiles.$inferSelect;
export type Job = typeof jobs.$inferSelect;
