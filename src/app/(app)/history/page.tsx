import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { History } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { Badge, EmptyState, PageHeader } from "@/components/ui";

export const metadata = { title: "Generation history" };
const tone = { queued: "neutral", running: "ember", succeeded: "ok", failed: "bad", cancelled: "warn" } as const;

export default async function HistoryPage() {
  const user = await requireUser();
  const rows = await db.select({ job: schema.jobs, projectTitle: schema.projects.title })
    .from(schema.jobs).leftJoin(schema.projects, eq(schema.jobs.projectId, schema.projects.id))
    .where(eq(schema.jobs.userId, user.id)).orderBy(desc(schema.jobs.createdAt)).limit(200);
  return (
    <>
      <PageHeader title="Generation history" subtitle="Every research, script, voice, visual and render job, with its real outcome." />
      {rows.length === 0 ? (
        <EmptyState icon={<History className="h-5 w-5" />} title="No jobs yet"
          body="Jobs appear here once generation and rendering are switched on in Stages 2 and 4." />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-left text-xs text-ink-faint">
              <tr><th className="px-4 py-2.5 font-medium">Job</th><th className="px-4 py-2.5 font-medium">Project</th><th className="px-4 py-2.5 font-medium">Status</th><th className="px-4 py-2.5 font-medium">Started</th></tr>
            </thead>
            <tbody>
              {rows.map(({ job, projectTitle }) => (
                <tr key={job.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-2.5 capitalize">{job.type}</td>
                  <td className="px-4 py-2.5">{job.projectId ? <Link href={`/projects/${job.projectId}`} className="hover:text-ember">{projectTitle}</Link> : "—"}</td>
                  <td className="px-4 py-2.5"><Badge tone={tone[job.status]}>{job.status}{job.status === "running" && ` ${job.progress}%`}</Badge>{job.error && <span className="ml-2 text-xs text-bad">{job.error}</span>}</td>
                  <td className="px-4 py-2.5 text-ink-muted">{job.createdAt.toLocaleString("en")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
