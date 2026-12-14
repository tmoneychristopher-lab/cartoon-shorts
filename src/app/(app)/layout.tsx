import { requireUser } from "@/lib/auth";
import { Sidebar } from "@/components/sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="flex min-h-screen">
      <Sidebar userName={user.name} email={user.email} />
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-6xl px-8 py-8 animate-fade-up">{children}</div>
      </main>
    </div>
  );
}
