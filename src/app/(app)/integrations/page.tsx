import { CheckCircle2, CircleOff, ExternalLink } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { providerStatus, type ProviderCategory } from "@/lib/providers";
import { Badge, PageHeader } from "@/components/ui";

export const metadata = { title: "Integrations" };

const CATS: { id: ProviderCategory; label: string; needed: string }[] = [
  { id: "reasoning", label: "Reasoning & scriptwriting", needed: "Needed for scripts, scene plans and the Video Director." },
  { id: "research", label: "Research", needed: "Needed for sourced research mode." },
  { id: "speech", label: "Speech", needed: "Needed for AI narration and Voice Studio." },
  { id: "stock", label: "Stock footage", needed: "Needed for real stock video and photos." },
  { id: "image", label: "Image generation", needed: "Needed for AI images and thumbnails." },
  { id: "video", label: "Video generation", needed: "Needed for AI video clips." },
];

export default async function IntegrationsPage() {
  await requireUser();
  const providers = providerStatus();
  return (
    <>
      <PageHeader title="Integrations" subtitle="Status reflects keys present in the server environment. Keys are never sent to the browser." />
      <div className="mb-6 rounded-xl border border-line bg-surface p-4 text-sm text-ink-muted">
        To connect a provider, add its key to <code className="rounded bg-surface-3 px-1 py-0.5 font-mono text-xs text-ink">.env.local</code> (or your host&apos;s secret settings) and restart the server.
      </div>
      <div className="space-y-6">
        {CATS.map((c) => {
          const list = providers.filter((p) => p.category === c.id);
          const any = list.some((p) => p.connected);
          return (
            <section key={c.id}>
              <div className="mb-2 flex items-baseline gap-3">
                <h2 className="font-display text-base font-medium">{c.label}</h2>
                {!any && <span className="text-xs text-warn">{c.needed}</span>}
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {list.map((p) => (
                  <div key={p.id} className="card p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-medium">
                        {p.connected ? <CheckCircle2 className="h-4 w-4 text-ok" /> : <CircleOff className="h-4 w-4 text-ink-faint" />}
                        {p.name}
                      </div>
                      <Badge tone={p.connected ? "ok" : "neutral"}>{p.connected ? "Connected" : "Not connected"}</Badge>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1">{p.capabilities.map((x) => <Badge key={x}>{x}</Badge>)}</div>
                    <dl className="mt-3 space-y-1 text-xs">
                      <div><dt className="inline text-ink-faint">Limits: </dt><dd className="inline text-ink-muted">{p.limitations}</dd></div>
                      <div><dt className="inline text-ink-faint">Pricing: </dt><dd className="inline text-ink-muted">{p.pricing}</dd></div>
                    </dl>
                    {!p.connected && (
                      <div className="mt-3 flex items-center justify-between rounded-lg bg-surface-2 px-3 py-2 text-xs">
                        <span>Set <code className="font-mono text-ink">{p.envVar}</code></span>
                        <a href={p.signupUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-ember hover:underline">Get a key <ExternalLink className="h-3 w-3" /></a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
