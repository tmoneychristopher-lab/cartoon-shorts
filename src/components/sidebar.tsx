"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import {
  LayoutGrid, Plus, Film, History, Images, Palette, Scissors, Mic, ImagePlus, Sparkles,
  Gauge, Plug, Settings, LogOut,
} from "lucide-react";
import { Logo } from "./logo";
import { logout } from "@/app/(auth)/actions";

type Item = { href: string; label: string; icon: typeof Film; soon?: string };
const groups: { title: string; items: Item[] }[] = [
  { title: "Studio", items: [
    { href: "/dashboard", label: "Dashboard", icon: LayoutGrid },
    { href: "/projects", label: "Projects", icon: Film },
    { href: "/history", label: "Generation history", icon: History },
  ]},
  { title: "Assets", items: [
    { href: "/media", label: "Media library", icon: Images },
    { href: "/brands", label: "Brand profiles", icon: Palette },
  ]},
  { title: "Tools", items: [
    { href: "#", label: "Video editor", icon: Scissors, soon: "Stage 3" },
    { href: "#", label: "Voice Studio", icon: Mic, soon: "Stage 5" },
    { href: "#", label: "Thumbnail Studio", icon: ImagePlus, soon: "Stage 5" },
    { href: "#", label: "Video Director", icon: Sparkles, soon: "Stage 6" },
  ]},
  { title: "Account", items: [
    { href: "/usage", label: "Usage & credits", icon: Gauge },
    { href: "/integrations", label: "Integrations", icon: Plug },
    { href: "/settings", label: "Settings", icon: Settings },
  ]},
];

export function Sidebar({ userName, email }: { userName: string; email: string }) {
  const path = usePathname();
  return (
    <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-line bg-[#0C0C0F]">
      <div className="px-5 pb-4 pt-5"><Logo /></div>
      <div className="px-3">
        <Link href="/projects/new" className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-ember text-sm font-medium text-white transition hover:bg-ember-hover">
          <Plus className="h-4 w-4" /> Create new video
        </Link>
      </div>
      <nav className="mt-4 flex-1 overflow-y-auto px-3 pb-4">
        {groups.map((g) => (
          <div key={g.title} className="mt-4 first:mt-0">
            <div className="px-2 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-ink-faint">{g.title}</div>
            {g.items.map((it) => {
              const Icon = it.icon;
              if (it.soon) {
                return (
                  <div key={it.label} title={`Arrives in ${it.soon}`} aria-disabled
                    className="flex h-8 cursor-not-allowed items-center gap-2.5 rounded-md px-2 text-sm text-ink-faint">
                    <Icon className="h-4 w-4" /> <span className="flex-1">{it.label}</span>
                    <span className="rounded bg-surface-3 px-1 py-px text-[10px] text-ink-faint">{it.soon}</span>
                  </div>
                );
              }
              const active = path === it.href || (it.href !== "/dashboard" && path.startsWith(it.href + "/") && !path.startsWith("/projects/new"));
              return (
                <Link key={it.href} href={it.href}
                  className={clsx("flex h-8 items-center gap-2.5 rounded-md px-2 text-sm transition",
                    active ? "bg-surface-3 text-ink" : "text-ink-muted hover:bg-surface-2 hover:text-ink")}>
                  <Icon className={clsx("h-4 w-4", active && "text-ember")} /> {it.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-2 border-t border-line p-3">
        <div className="grid h-8 w-8 place-items-center rounded-full bg-surface-3 text-xs font-semibold uppercase">{userName.slice(0, 1) || "?"}</div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm">{userName}</div>
          <div className="truncate text-xs text-ink-faint">{email}</div>
        </div>
        <form action={logout}>
          <button title="Sign out" className="rounded-md p-1.5 text-ink-faint hover:bg-surface-3 hover:text-ink"><LogOut className="h-4 w-4" /></button>
        </form>
      </div>
    </aside>
  );
}
