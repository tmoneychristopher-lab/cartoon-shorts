import { Film, Plus, Search } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listProjects } from "@/lib/projects";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { ProjectCard } from "@/components/project-card";

export const metadata = { title: "Projects" };
const STATUSES = ["draft", "researching", "scripting", "voicing", "visuals", "assembling", "editing", "rendering", "complete", "failed"];

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const user = await requireUser();
  const { q = "", status = "" } = await searchParams;
  const projects = await listProjects(user.id, { q: q || undefined, status: STATUSES.includes(status) ? status : undefined });
  const filtered = Boolean(q || status);

  return (
    <>
      <PageHeader title="All projects" subtitle={`${projects.length} project${projects.length === 1 ? "" : "s"}${filtered ? " match" : ""}`}
        actions={<ButtonLink href="/projects/new"><Plus className="h-4 w-4" />New video</ButtonLink>} />
      <form className="mb-6 flex flex-wrap gap-2">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input name="q" defaultValue={q} placeholder="Search by title" className="field pl-9" />
        </div>
        <select name="status" defaultValue={status} className="field w-44">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button className="h-[38px] rounded-lg border border-line bg-surface-3 px-4 text-sm hover:border-line-strong">Filter</button>
      </form>
      {projects.length === 0 ? (
        <EmptyState icon={<Film className="h-5 w-5" />}
          title={filtered ? "No projects match" : "No projects yet"}
          body={filtered ? "Try a different search or status." : "Create your first video project to get started."}
          action={!filtered && <ButtonLink href="/projects/new"><Plus className="h-4 w-4" />Create new video</ButtonLink>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => <ProjectCard key={p.id} p={p} />)}
        </div>
      )}
    </>
  );
}
