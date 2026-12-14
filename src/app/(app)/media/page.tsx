import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { MediaLibrary } from "./media-library";
import { storage } from "@/lib/storage";

export const metadata = { title: "Media library" };

export default async function MediaPage() {
  const user = await requireUser();
  const [assets, projects] = await Promise.all([
    db.select().from(schema.mediaAssets).where(eq(schema.mediaAssets.userId, user.id))
      .orderBy(desc(schema.mediaAssets.createdAt)).limit(2000),
    db.select({ id: schema.projects.id, title: schema.projects.title }).from(schema.projects)
      .where(eq(schema.projects.userId, user.id)).orderBy(desc(schema.projects.updatedAt)),
  ]);
  return (
    <>
      <PageHeader title="Media library" subtitle="Every upload and generated asset, stored on the server and reusable across projects." />
      <MediaLibrary assets={assets} projects={projects} maxBytes={storage.maxBytes} />
    </>
  );
}
