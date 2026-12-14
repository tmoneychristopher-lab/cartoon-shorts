// Runs at container start: applies SQL migrations and makes sure the media bucket exists.
// Plain JS so it runs without a TypeScript toolchain.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
});
await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
await pool.end();
console.log("Migrations applied");

const { SUPABASE_URL, SUPABASE_SERVICE_KEY } = process.env;
if (SUPABASE_URL && SUPABASE_SERVICE_KEY) {
  const bucket = process.env.SUPABASE_BUCKET || "cutline-media";
  const res = await fetch(`${SUPABASE_URL.replace(/\/$/, "")}/storage/v1/bucket`, {
    method: "POST",
    headers: { apikey: SUPABASE_SERVICE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ id: bucket, name: bucket, public: false }),
  });
  const text = await res.text();
  if (res.ok) console.log(`Created private storage bucket "${bucket}"`);
  else if (/already exists|Duplicate/i.test(text)) console.log(`Storage bucket "${bucket}" ready`);
  else { console.error(`Could not create storage bucket (${res.status}): ${text}`); process.exit(1); }
}
