"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { MoreHorizontal, Pencil, Copy, Trash2, FolderOpen, Clapperboard, Loader2 } from "lucide-react";
import { Badge, Button, formatDate, formatDuration } from "./ui";
import { Modal } from "./modal";
import { STATUS_TONE, CREATION_MODES } from "@/lib/options";
import { deleteProject, duplicateProject, renameProject } from "@/app/(app)/projects/actions";

export type CardProject = {
  id: string; title: string; status: string; creationMode: string;
  durationSec: number | null; thumbnailAssetId: string | null; createdAt: Date; updatedAt: Date;
  settings: { durationMin?: number };
};

function hueFor(id: string) {
  let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360; return h;
}

export function ProjectCard({ p }: { p: CardProject }) {
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [title, setTitle] = useState(p.title);
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  const mode = CREATION_MODES.find((m) => m.id === p.creationMode)?.label ?? p.creationMode;
  const hue = hueFor(p.id);
  const duration = p.durationSec ?? (p.settings.durationMin ? p.settings.durationMin * 60 : null);

  return (
    <div className="group card relative overflow-hidden transition hover:border-line-strong">
      <Link href={`/projects/${p.id}`} className="block">
        <div className="relative aspect-video overflow-hidden"
          style={{ background: `radial-gradient(120% 90% at 20% 10%, hsl(${hue} 55% 22%), #121216 70%)` }}>
          {p.thumbnailAssetId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/media/${p.thumbnailAssetId}/poster`} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="absolute inset-0 grid place-items-center text-white/25"><Clapperboard className="h-9 w-9" /></div>
          )}
          <div className="absolute bottom-2 right-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[11px] text-white/90">
            {p.durationSec ? formatDuration(p.durationSec) : duration ? `~${formatDuration(duration)}` : "—"}
          </div>
        </div>
        <div className="p-3.5 pr-10">
          <div className="truncate font-medium">{p.title}</div>
          <div className="mt-1.5 flex items-center gap-2 text-xs text-ink-muted">
            <Badge tone={STATUS_TONE[p.status]}>{p.status}</Badge>
            <span className="truncate">{mode}</span>
            <span className="ml-auto shrink-0 text-ink-faint">{formatDate(new Date(p.createdAt))}</span>
          </div>
        </div>
      </Link>

      <div ref={menuRef} className="absolute bottom-[42px] right-2">
        <button aria-label="Project actions" onClick={() => setMenu((v) => !v)}
          className="rounded-md p-1.5 text-ink-faint hover:bg-surface-3 hover:text-ink">
          <MoreHorizontal className="h-4 w-4" />
        </button>
        {menu && (
          <div className="absolute right-0 top-8 z-20 w-40 overflow-hidden rounded-lg border border-line bg-surface-2 py-1 shadow-xl">
            {[
              { icon: FolderOpen, label: "Open", fn: () => router.push(`/projects/${p.id}`) },
              { icon: Pencil, label: "Rename", fn: () => { setTitle(p.title); setRenaming(true); } },
              { icon: Copy, label: "Duplicate", fn: () => start(async () => { const r = await duplicateProject(p.id); if (r.error) alertErr(r.error); router.refresh(); }) },
              { icon: Trash2, label: "Delete", fn: () => setConfirmDelete(true), danger: true },
            ].map((a) => (
              <button key={a.label} onClick={() => { setMenu(false); a.fn(); }}
                className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-surface-3 ${a.danger ? "text-bad" : ""}`}>
                <a.icon className="h-3.5 w-3.5" /> {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {pending && <div className="absolute inset-0 grid place-items-center bg-black/50"><Loader2 className="h-5 w-5 animate-spin" /></div>}

      <Modal open={renaming} onClose={() => setRenaming(false)} title="Rename project">
        <form onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await renameProject(p.id, title);
            if (r.error) return setErr(r.error);
            setRenaming(false); router.refresh();
          });
        }}>
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} className="field" maxLength={200} />
          {err && <p className="mt-2 text-sm text-bad">{err}</p>}
          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setRenaming(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>Save</Button>
          </div>
        </form>
      </Modal>

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete project?">
        <p className="text-sm text-ink-muted">“{p.title}” and its timeline will be permanently deleted. Media in your library is kept.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Button>
          <Button variant="danger" disabled={pending} onClick={() => start(async () => {
            await deleteProject(p.id); setConfirmDelete(false); router.refresh();
          })}>Delete</Button>
        </div>
      </Modal>
    </div>
  );

  function alertErr(m: string) { setErr(m); }
}
