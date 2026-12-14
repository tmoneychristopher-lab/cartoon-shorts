import Link from "next/link";
import { count, eq, sum, and, gte } from "drizzle-orm";
import { ArrowRight, Film, Images, Plus, Plug, Palette, Gauge } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { listProjects } from "@/lib/projects";
import { providerStatus } from "@/lib/providers";
import { CREATION_MODES } from "@/lib/options";
import { ButtonLink, EmptyState, formatBytes } from "@/components/ui";
import { ProjectCard } from "@/components/project-card";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser();
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const [recent, [pc], [mc], [bc], [usage]] = await Promise.all([
    listProjects(user.id, { limit: 6 }),
    db.select({ n: count() }).from(schema.projects).where(eq(schema.projects.userId, user.id)),
    db.select({ n: count(), bytes: sum(schema.mediaAssets.sizeBytes) }).from(schema.mediaAssets).where(eq(schema.mediaAssets.userId, user.id)),
    db.select({ n: count() }).from(schema.brandProfiles).where(eq(schema.brandProfiles.userId, user.id)),
    db.select({ cost: sum(schema.usageEvents.costUsd) }).from(schema.usageEvents)
      .where(and(eq(schema.usageEvents.userId, user.id), gte(schema.usageEvents.createdAt, monthStart))),
  ]);
  const providers = providerStatus();
  const connected = providers.filter((p) => p.connected).length;

  const stats = [
    { label: "Projects", value: pc.n, icon: Film, href: "/projects" },
    { label: "Media files", value: `${mc.n}`, sub: formatBytes(Number(mc.bytes ?? 0)), icon: Images, href: "/media" },
    { label: "Brand profiles", value: bc.n, icon: Palette, href: "/brands" },
    { label: "Spend this month", value: `$${Number(usage.cost ?? 0).toFixed(2)}`, icon: Gauge, href: "/usage" },
    { label: "Integrations", value: `${connected}/${providers.length}`, sub: "connected", icon: Plug, href: "/integrations" },
  ];

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-muted">Welcome back, {user.name.split(" ")[0]}</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight">What are we making today?</h1>
        </div>
        <ButtonLink href="/projects/new"><Plus className="h-4 w-4" />Create new video</ButtonLink>
      </div>

      <div className="mb-10 grid grid-cols-2 gap-3 md:grid-cols-5">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="card p-4 transition hover:border-line-strong">
            <s.icon className="mb-3 h-4 w-4 text-ink-faint" />
            <div className="font-display text-2xl font-semibold">{s.value}</div>
            <div className="text-xs text-ink-muted">{s.label}{s.sub && <span className="text-ink-faint"> · {s.sub}</span>}</div>
          </Link>
        ))}
      </div>

      {connected === 0 && (
        <div className="mb-10 flex items-center justify-between gap-4 rounded-xl border border-warn/25 bg-warn/5 p-4">
          <div className="text-sm">
            <div className="font-medium text-warn">No AI providers connected</div>
            <div className="text-ink-muted">Add API keys on the server to enable research, scripts, narration and visuals.</div>
          </div>
          <ButtonLink href="/integrations" variant="secondary">See what&apos;s needed</ButtonLink>
        </div>
      )}

      <section className="mb-10">
        <h2 className="mb-3 font-display text-lg font-medium">Start from</h2>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {CREATION_MODES.map((m) => (
            <Link key={m.id} href={`/projects/new?mode=${m.id}`} className="group card p-3.5 transition hover:border-ember/40">
              <div className="flex items-center justify-between text-sm font-medium">{m.label}<ArrowRight className="h-3.5 w-3.5 text-ink-faint transition group-hover:translate-x-0.5 group-hover:text-ember" /></div>
              <div className="mt-1 text-xs text-ink-muted">{m.blurb}</div>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-medium">Recent projects</h2>
          {recent.length > 0 && <Link href="/projects" className="text-sm text-ink-muted hover:text-ink">View all</Link>}
        </div>
        {recent.length === 0 ? (
          <EmptyState icon={<Film className="h-5 w-5" />} title="No projects yet" body="Your videos will appear here with their status and duration."
            action={<ButtonLink href="/projects/new"><Plus className="h-4 w-4" />Create your first video</ButtonLink>} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{recent.map((p) => <ProjectCard key={p.id} p={p} />)}</div>
        )}
      </section>
    </>
  );
}
