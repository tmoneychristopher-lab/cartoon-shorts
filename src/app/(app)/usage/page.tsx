import { and, desc, eq, gte, sql, sum, count } from "drizzle-orm";
import { Gauge } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { EmptyState, PageHeader } from "@/components/ui";

export const metadata = { title: "Usage & credits" };

export default async function UsagePage() {
  const user = await requireUser();
  const since = new Date(Date.now() - 30 * 864e5);
  const where = and(eq(schema.usageEvents.userId, user.id), gte(schema.usageEvents.createdAt, since));
  const [byProvider, [total]] = await Promise.all([
    db.select({ provider: schema.usageEvents.provider, operation: schema.usageEvents.operation, unitLabel: schema.usageEvents.unitLabel,
      units: sql<number>`sum(${schema.usageEvents.units})`, cost: sum(schema.usageEvents.costUsd), calls: count() })
      .from(schema.usageEvents).where(where)
      .groupBy(schema.usageEvents.provider, schema.usageEvents.operation, schema.usageEvents.unitLabel)
      .orderBy(desc(sum(schema.usageEvents.costUsd))),
    db.select({ cost: sum(schema.usageEvents.costUsd), calls: count() }).from(schema.usageEvents).where(where),
  ]);

  return (
    <>
      <PageHeader title="Usage & credits" subtitle="Recorded from real provider calls only. Last 30 days." />
      <div className="mb-6 grid grid-cols-2 gap-3 md:w-1/2">
        <div className="card p-4"><div className="font-display text-2xl font-semibold">${Number(total.cost ?? 0).toFixed(2)}</div><div className="text-xs text-ink-muted">Estimated provider spend</div></div>
        <div className="card p-4"><div className="font-display text-2xl font-semibold">{total.calls}</div><div className="text-xs text-ink-muted">Provider calls</div></div>
      </div>
      {byProvider.length === 0 ? (
        <EmptyState icon={<Gauge className="h-5 w-5" />} title="No usage yet"
          body="Each paid call to a connected provider is logged here with units and estimated cost, so you can check it against your provider bills." />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-left text-xs text-ink-faint">
              <tr><th className="px-4 py-2.5 font-medium">Provider</th><th className="px-4 py-2.5 font-medium">Operation</th><th className="px-4 py-2.5 text-right font-medium">Calls</th><th className="px-4 py-2.5 text-right font-medium">Units</th><th className="px-4 py-2.5 text-right font-medium">Cost</th></tr>
            </thead>
            <tbody>
              {byProvider.map((r) => (
                <tr key={r.provider + r.operation + r.unitLabel} className="border-b border-line last:border-0">
                  <td className="px-4 py-2.5">{r.provider}</td><td className="px-4 py-2.5 text-ink-muted">{r.operation}</td>
                  <td className="px-4 py-2.5 text-right">{r.calls}</td>
                  <td className="px-4 py-2.5 text-right">{Number(r.units).toLocaleString("en")} {r.unitLabel}</td>
                  <td className="px-4 py-2.5 text-right font-mono">${Number(r.cost ?? 0).toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
