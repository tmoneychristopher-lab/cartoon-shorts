import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Palette, Plus } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { ButtonLink, EmptyState, PageHeader, formatDate } from "@/components/ui";

export const metadata = { title: "Brand profiles" };

export default async function BrandsPage() {
  const user = await requireUser();
  const brands = await db.select().from(schema.brandProfiles)
    .where(eq(schema.brandProfiles.userId, user.id)).orderBy(desc(schema.brandProfiles.updatedAt));
  return (
    <>
      <PageHeader title="Brand profiles" subtitle="One profile per channel. Pick one when creating a video and the writer, voice and editor follow it."
        actions={<ButtonLink href="/brands/new"><Plus className="h-4 w-4" />New profile</ButtonLink>} />
      {brands.length === 0 ? (
        <EmptyState icon={<Palette className="h-5 w-5" />} title="No brand profiles yet"
          body="Save your channel's look, voice, writing style and rules once, then reuse them on every video."
          action={<ButtonLink href="/brands/new"><Plus className="h-4 w-4" />Create profile</ButtonLink>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {brands.map((b) => (
            <Link key={b.id} href={`/brands/${b.id}`} className="card p-4 transition hover:border-line-strong">
              <div className="mb-3 flex gap-1">
                {(b.colors.length ? b.colors : ["#25252B"]).map((c, i) => <span key={i} className="h-5 flex-1 rounded first:rounded-l-md last:rounded-r-md" style={{ background: c }} />)}
              </div>
              <div className="font-medium">{b.channelName}</div>
              <p className="mt-1 line-clamp-2 min-h-[2.5em] text-sm text-ink-muted">{b.description || "No description"}</p>
              <div className="mt-3 text-xs text-ink-faint">Updated {formatDate(b.updatedAt)}{b.preferredVoice && ` · ${b.preferredVoice}`}</div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
