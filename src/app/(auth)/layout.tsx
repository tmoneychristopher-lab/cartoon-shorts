import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { Logo } from "@/components/logo";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getUser()) redirect("/dashboard");
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden px-4">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[780px] -translate-x-1/2 rounded-full bg-ember/10 blur-[120px]" />
      <div className="relative w-full max-w-sm animate-fade-up">
        <div className="mb-8 flex justify-center"><Logo size={34} /></div>
        <div className="card p-6 shadow-2xl shadow-black/40">{children}</div>
      </div>
    </div>
  );
}
