import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { Search, PenLine, Mic, Images, Layers, Scissors, Film, CircleDashed } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getProject } from "@/lib/projects";
import { reasoningModels } from "@/lib/models";
import { STATUS_TONE, CREATION_MODES } from "@/lib/options";
import { Badge, formatBytes, formatDate } from "@/components/ui";
import { ProjectForm } from "@/components/project-form";
import { updateProject } from "../actions";

const PIPELINE = [
  { icon: Search, label: "Research", note: "Sourced facts, chapters and timeline", stage: 4 },
  { icon: PenLine, label: "Script", note: "Hook, chapters, narration; edit and lock", stage: 4 },
  { icon: Mic, label: "Narration", note: "Real text-to-speech with word timings", stage: 4 },
  { icon: Images, label: "Visual scenes", note: "Footage, images or AI clips matched per scene", stage: 4 },
  { icon: Layers, label: "Assembly", note: "Scenes placed on the timeline", stage: 4 },
  { icon: Scissors, label: "Edit", note: "Multi-track editor", stage: 3 },
  { icon: Film, label: "Render", note: "FFmpeg MP4, 1080p, 30 fps", stage: 2 },
];

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const p = await getProject(user.id, id);
  if (!p) notFound();

  const [brands, media] = await Promise.all([
    db.select({ id: schema.brandProfiles.id, channelName: schema.brandProfiles.channelName })
      .from(schema.brandProfiles).where(eq(schema.brandProfiles.userId, user.id)),
    db.select().from(schema.mediaAssets)
      .where(and(eq(schema.mediaAssets.userId, user.id), eq(schema.mediaAssets.projectId, p.id)))
      .orderBy(desc(schema.mediaAssets.createdAt)),
  ]);
  const mode = CREATION_MODES.find((m) => m.id === p.creationMode);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
      <div>
        <div className="mb-6">
          <div className="mb-2 flex items-center gap-2 text-xs text-ink-muted">
            <Badge tone={STATUS_TONE[p.status]}>{p.status}</Badge>
            <span>{mode?.label}</span><span>·</span><span>Created {formatDate(p.createdAt)}</span>
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">{p.title}</h1>
        </div>
        <ProjectForm
          action={updateProject.bind(null, p.id)}
          initial={{ title: p.title, creationMode: p.creationMode, settings: p.settings, brandProfileId: p.brandProfileId }}
          brands={brands}
          models={reasoningModels()}
          submitLabel="Save changes"
        />
      </div>

      <aside className="space-y-4">
        <div className="card p-4">
          <h2 className="mb-3 text-sm font-medium">Production pipeline</h2>
          <ol className="space-y-3">
            {PIPELINE.map((s) => (
              <li key={s.label} className="flex gap-3">
                <div className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-surface-3 text-ink-muted"><s.icon className="h-3.5 w-3.5" /></div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm">{s.label}<span className="text-[10px] text-ink-faint">Stage {s.stage}</span></div>
                  <div className="text-xs text-ink-faint">{s.note}</div>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 flex gap-2 rounded-lg bg-surface-2 p-2.5 text-xs text-ink-muted">
            <CircleDashed className="h-4 w-4 shrink-0" /> These steps are not built yet. Your settings are saved and will be used when they are.
          </p>
        </div>
        <div className="card p-4">
          <h2 className="mb-3 text-sm font-medium">Attached media <span className="text-ink-faint">({media.length})</span></h2>
          {media.length === 0 ? (
            <p className="text-xs text-ink-faint">Attach files from the media library.</p>
          ) : (
            <ul className="space-y-1.5">
              {media.map((m) => (
                <li key={m.id} className="flex justify-between gap-2 text-xs">
                  <span className="truncate">{m.name}</span><span className="shrink-0 text-ink-faint">{formatBytes(m.sizeBytes)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
