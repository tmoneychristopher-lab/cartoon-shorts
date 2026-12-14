"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  Upload, Search, Image as ImageIcon, Video, Music, FileText, Mic, Volume2, File, X, Download, Trash2, Loader2, AlertCircle,
} from "lucide-react";
import type { MediaAsset, MediaKind } from "@/db/schema";
import { Badge, Button, EmptyState, formatBytes, formatDate, formatDuration } from "@/components/ui";
import { deleteMedia, updateMedia } from "./actions";

const KINDS: { id: MediaKind | "all"; label: string; icon: typeof File }[] = [
  { id: "all", label: "All", icon: File },
  { id: "video", label: "Videos", icon: Video },
  { id: "image", label: "Images", icon: ImageIcon },
  { id: "audio", label: "Audio", icon: Volume2 },
  { id: "voiceover", label: "Voiceovers", icon: Mic },
  { id: "music", label: "Music", icon: Music },
  { id: "sfx", label: "Sound effects", icon: Volume2 },
  { id: "script", label: "Scripts", icon: FileText },
  { id: "other", label: "Other", icon: File },
];
const kindIcon = (k: string) => KINDS.find((x) => x.id === k)?.icon ?? File;

type Upload = { id: string; name: string; progress: number; error?: string };

export function MediaLibrary({ assets, projects, maxBytes }: { assets: MediaAsset[]; projects: { id: string; title: string }[]; maxBytes: number }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<MediaKind | "all">("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: assets.length };
    for (const a of assets) c[a.kind] = (c[a.kind] ?? 0) + 1;
    return c;
  }, [assets]);

  const shown = assets.filter((a) =>
    (kind === "all" || a.kind === kind) &&
    (!q || a.name.toLowerCase().includes(q.toLowerCase()) || a.tags.some((t) => t.toLowerCase().includes(q.toLowerCase()))));
  const current = assets.find((a) => a.id === selected) ?? null;

  function uploadFiles(files: FileList | File[]) {
    for (const f of Array.from(files)) {
      const id = crypto.randomUUID();
      setUploads((u) => [...u, { id, name: f.name, progress: 0 }]);
      const xhr = new XMLHttpRequest();
      const params = new URLSearchParams({ name: f.name });
      if (kind !== "all" && kind !== "video" && kind !== "image" && kind !== "script" && kind !== "other") params.set("kind", kind);
      xhr.open("PUT", `/api/media/upload?${params}`);
      xhr.setRequestHeader("Content-Type", f.type || "application/octet-stream");
      xhr.upload.onprogress = (e) => e.lengthComputable &&
        setUploads((u) => u.map((x) => x.id === id ? { ...x, progress: e.loaded / e.total } : x));
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          setUploads((u) => u.filter((x) => x.id !== id));
          router.refresh();
        } else {
          let msg = `Upload failed (${xhr.status})`;
          try { msg = JSON.parse(xhr.responseText).error ?? msg; } catch {}
          setUploads((u) => u.map((x) => x.id === id ? { ...x, error: msg } : x));
        }
      };
      xhr.onerror = () => setUploads((u) => u.map((x) => x.id === id ? { ...x, error: "Network error" } : x));
      xhr.send(f);
    }
  }

  return (
    <div className="flex gap-6">
      <div className="min-w-0 flex-1">
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); uploadFiles(e.dataTransfer.files); }}
          className={clsx("mb-5 flex items-center justify-between gap-4 rounded-xl border border-dashed p-4 transition",
            drag ? "border-ember bg-ember-soft" : "border-line-strong bg-surface")}>
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-surface-3 text-ember"><Upload className="h-4 w-4" /></div>
            <div>
              <div className="text-sm font-medium">Drop files to upload</div>
              <div className="text-xs text-ink-muted">Video, images, audio, scripts · up to {formatBytes(maxBytes)} each</div>
            </div>
          </div>
          <input ref={inputRef} type="file" multiple hidden onChange={(e) => { if (e.target.files) uploadFiles(e.target.files); e.target.value = ""; }}
            accept="video/*,image/*,audio/*,.txt,.md,.docx,.pdf,.srt,.vtt" />
          <Button variant="secondary" onClick={() => inputRef.current?.click()}>Choose files</Button>
        </div>

        {uploads.length > 0 && (
          <div className="mb-5 space-y-2">
            {uploads.map((u) => (
              <div key={u.id} className="card flex items-center gap-3 px-3 py-2 text-sm">
                {u.error ? <AlertCircle className="h-4 w-4 text-bad" /> : <Loader2 className="h-4 w-4 animate-spin text-ember" />}
                <span className="min-w-0 flex-1 truncate">{u.name}</span>
                {u.error ? (
                  <>
                    <span className="text-xs text-bad">{u.error}</span>
                    <button onClick={() => setUploads((x) => x.filter((y) => y.id !== u.id))} className="text-ink-faint hover:text-ink"><X className="h-4 w-4" /></button>
                  </>
                ) : (
                  <>
                    <div className="h-1.5 w-40 overflow-hidden rounded-full bg-surface-3"><div className="h-full bg-ember transition-all" style={{ width: `${u.progress * 100}%` }} /></div>
                    <span className="w-24 text-right font-mono text-xs text-ink-muted">{u.progress >= 1 ? "Processing…" : `${Math.round(u.progress * 100)}%`}</span>
                  </>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or tag" className="field pl-9" />
          </div>
          <div className="flex flex-wrap gap-1">
            {KINDS.filter((k) => k.id === "all" || counts[k.id]).map((k) => (
              <button key={k.id} onClick={() => setKind(k.id)}
                className={clsx("rounded-md px-2.5 py-1 text-xs transition",
                  kind === k.id ? "bg-surface-3 text-ink" : "text-ink-muted hover:text-ink")}>
                {k.label} <span className="text-ink-faint">{counts[k.id] ?? 0}</span>
              </button>
            ))}
          </div>
        </div>

        {shown.length === 0 ? (
          <EmptyState icon={<ImageIcon className="h-5 w-5" />}
            title={assets.length ? "Nothing matches" : "Your library is empty"}
            body={assets.length ? "Try another search or category." : "Uploads and generated media land here, ready to reuse in any project."} />
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {shown.map((a) => {
              const Icon = kindIcon(a.kind);
              const hasPoster = a.posterKey || (a.kind === "image" && !a.mime.includes("svg"));
              return (
                <button key={a.id} onClick={() => setSelected(a.id)}
                  className={clsx("card overflow-hidden text-left transition hover:border-line-strong", selected === a.id && "border-ember/60 ring-1 ring-ember/40")}>
                  <div className="relative grid aspect-video place-items-center bg-surface-2">
                    {hasPoster ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/media/${a.id}/poster`} alt="" loading="lazy" className="h-full w-full object-cover" />
                    ) : <Icon className="h-7 w-7 text-ink-faint" />}
                    {a.durationSec != null && (
                      <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1 font-mono text-[10px]">{formatDuration(a.durationSec)}</span>
                    )}
                  </div>
                  <div className="p-2.5">
                    <div className="truncate text-sm">{a.name}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-faint"><Icon className="h-3 w-3" />{a.kind} · {formatBytes(a.sizeBytes)}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {current && <Detail key={current.id} a={current} projects={projects} onClose={() => setSelected(null)} />}
    </div>
  );
}

function Detail({ a, projects, onClose }: { a: MediaAsset; projects: { id: string; title: string }[]; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState(a.name);
  const [tags, setTags] = useState(a.tags.join(", "));
  const [err, setErr] = useState<string>();
  const [confirm, setConfirm] = useState(false);
  const src = `/api/media/${a.id}/file`;

  const save = (patch: Parameters<typeof updateMedia>[1]) => start(async () => {
    const r = await updateMedia(a.id, patch);
    setErr(r.error); router.refresh();
  });

  return (
    <aside className="sticky top-8 h-fit w-80 shrink-0 animate-fade-up card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <span className="text-sm font-medium">Details</span>
        <button onClick={onClose} className="text-ink-faint hover:text-ink" aria-label="Close"><X className="h-4 w-4" /></button>
      </div>
      <div className="bg-black">
        {a.mime.startsWith("video/") && <video src={src} controls className="aspect-video w-full" preload="metadata" />}
        {a.mime.startsWith("image/") && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={a.name} className="max-h-60 w-full object-contain" />
        )}
        {a.mime.startsWith("audio/") && <div className="p-4"><audio src={src} controls className="w-full" preload="metadata" /></div>}
      </div>
      <div className="space-y-4 p-4 text-sm">
        <div>
          <span className="label">Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name !== a.name && save({ name })} className="field" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="label">Category</span>
            <select defaultValue={a.kind} onChange={(e) => save({ kind: e.target.value })} className="field">
              {KINDS.filter((k) => k.id !== "all").map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
          </div>
          <div>
            <span className="label">Project</span>
            <select defaultValue={a.projectId ?? ""} onChange={(e) => save({ projectId: e.target.value || null })} className="field">
              <option value="">None</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </div>
        </div>
        <div>
          <span className="label">Tags</span>
          <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="comma, separated"
            onBlur={() => tags !== a.tags.join(", ") && save({ tags: tags.split(",") })} className="field" />
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
          <dt className="text-ink-faint">Type</dt><dd className="truncate">{a.mime}</dd>
          <dt className="text-ink-faint">Size</dt><dd>{formatBytes(a.sizeBytes)}</dd>
          {a.width && <><dt className="text-ink-faint">Resolution</dt><dd>{a.width}×{a.height}</dd></>}
          {a.durationSec != null && <><dt className="text-ink-faint">Duration</dt><dd>{formatDuration(a.durationSec)}</dd></>}
          <dt className="text-ink-faint">Source</dt><dd><Badge>{a.source}</Badge></dd>
          <dt className="text-ink-faint">Added</dt><dd>{formatDate(new Date(a.createdAt))}</dd>
        </dl>
        {err && <p className="text-xs text-bad">{err}</p>}
        <div className="flex gap-2">
          <a href={`${src}?download`} className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border border-line bg-surface-3 text-sm hover:border-line-strong">
            <Download className="h-4 w-4" />Download
          </a>
          {confirm ? (
            <Button variant="danger" disabled={pending} onClick={() => start(async () => { await deleteMedia(a.id); onClose(); router.refresh(); })}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm"}
            </Button>
          ) : (
            <Button variant="danger" onClick={() => setConfirm(true)} aria-label="Delete"><Trash2 className="h-4 w-4" /></Button>
          )}
        </div>
      </div>
    </aside>
  );
}
