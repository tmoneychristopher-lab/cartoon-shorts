import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { reasoningModels } from "@/lib/models";
import { CREATION_MODES } from "@/lib/options";
import type { CreationMode } from "@/db/schema";
import { PageHeader } from "@/components/ui";
import { ProjectForm } from "@/components/project-form";
import { createProject } from "../actions";

export const metadata = { title: "Create new video" };

export default async function NewProjectPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const user = await requireUser();
  const { mode } = await searchParams;
  const brands = await db.select({ id: schema.brandProfiles.id, channelName: schema.brandProfiles.channelName })
    .from(schema.brandProfiles).where(eq(schema.brandProfiles.userId, user.id));
  const valid = CREATION_MODES.find((m) => m.id === mode)?.id as CreationMode | undefined;
  return (
    <>
      <PageHeader title="Create new video" subtitle="Set up the project. Nothing paid runs until you approve a production summary." />
      <ProjectForm
        action={createProject}
        brands={brands}
        models={reasoningModels()}
        submitLabel="Create project"
        initial={valid ? { title: "", creationMode: valid, settings: {}, brandProfileId: null } : undefined}
      />
    </>
  );
}
