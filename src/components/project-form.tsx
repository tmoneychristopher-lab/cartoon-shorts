"use client";

import { submitKeepingValues } from "@/components/use-form-submit";
import { useActionState, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Check, Loader2 } from "lucide-react";
import type { CreationMode, ProjectSettings } from "@/db/schema";
import { CREATION_MODES, FORMATS, LANGUAGES, VISUAL_STYLES } from "@/lib/options";
import { Button, Field } from "./ui";
import type { FormState } from "@/app/(app)/projects/actions";

type Initial = { title: string; creationMode: CreationMode; settings: ProjectSettings; brandProfileId: string | null };
type ModelOpt = { id: string; label: string; connected: boolean };

const sourceLabel: Record<CreationMode, { label: string; ph: string; rows: number }> = {
  topic: { label: "Topic", ph: "e.g. The rise and fall of the Hanseatic League", rows: 2 },
  brief: { label: "Brief", ph: "Angle, audience, key points, tone…", rows: 5 },
  outline: { label: "Outline", ph: "1. Hook\n2. Background\n3. …", rows: 8 },
  script: { label: "Script", ph: "Paste your full narration script", rows: 12 },
  voiceover: { label: "Description", ph: "What the voiceover is about, to guide visual matching", rows: 3 },
  footage: { label: "Description", ph: "What the footage shows and how it should be cut", rows: 3 },
  talking_head: { label: "Description", ph: "What the recording covers", rows: 3 },
  avatar: { label: "Script", ph: "What the presenter should say", rows: 8 },
};

export function ProjectForm({
  action, initial, brands, models, submitLabel,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  initial?: Initial;
  brands: { id: string; channelName: string }[];
  models: ModelOpt[];
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [mode, setMode] = useState<CreationMode>(initial?.creationMode ?? "topic");
  const s = initial?.settings ?? {};
  const src = sourceLabel[mode];
  const anyModel = models.some((m) => m.connected);

  return (
    <form onSubmit={submitKeepingValues(formAction)} className="space-y-8">
      <section>
        <h2 className="mb-3 text-sm font-medium text-ink-muted">How do you want to start?</h2>
        <input type="hidden" name="creationMode" value={mode} />
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {CREATION_MODES.map((m) => (
            <button key={m.id} type="button" onClick={() => setMode(m.id)}
              className={clsx("relative rounded-xl border p-3 text-left transition",
                mode === m.id ? "border-ember/60 bg-ember-soft" : "border-line bg-surface hover:border-line-strong")}>
              {mode === m.id && <Check className="absolute right-2.5 top-2.5 h-4 w-4 text-ember" />}
              <div className="text-sm font-medium">
                {m.label}
                {m.stage > 4 && <span className="ml-1.5 rounded bg-surface-3 px-1 py-px text-[10px] font-normal text-ink-faint">Stage {m.stage}</span>}
              </div>
              <div className="mt-0.5 text-xs leading-snug text-ink-muted">{m.blurb}</div>
            </button>
          ))}
        </div>
      </section>

      <section className="card grid gap-5 p-5 md:grid-cols-2">
        <div className="md:col-span-2">
          <Field label="Video title"><input name="title" defaultValue={initial?.title} className="field" required maxLength={200} /></Field>
        </div>
        <div className="md:col-span-2">
          <Field label={src.label}>
            <textarea name="topic" defaultValue={s.topic} rows={src.rows} placeholder={src.ph} className="field resize-y font-normal" />
          </Field>
        </div>
        <Field label="Target duration (minutes)">
          <input name="durationMin" type="number" min={1} max={120} defaultValue={s.durationMin ?? 10} className="field" />
        </Field>
        <Field label="Language">
          <select name="language" defaultValue={s.language ?? "English"} className="field">
            {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
          </select>
        </Field>
        <Field label="Format">
          <select name="format" defaultValue={s.format ?? "16:9"} className="field">
            {FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label} · {f.res}</option>)}
          </select>
        </Field>
        <Field label="Visual style">
          <select name="visualStyle" defaultValue={s.visualStyle ?? VISUAL_STYLES[0]} className="field">
            {VISUAL_STYLES.map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
        <Field label="AI model" hint={anyModel ? undefined : "No reasoning provider is connected yet."}>
          <select name="model" defaultValue={s.model ?? ""} className="field">
            <option value="">{anyModel ? "Choose a model" : "None connected"}</option>
            {models.map((m) => (
              <option key={m.id} value={m.id} disabled={!m.connected}>{m.label}{m.connected ? "" : " — not connected"}</option>
            ))}
          </select>
        </Field>
        <Field label="Narrator voice" hint="Voice library arrives with the speech integration (Stage 4).">
          <input name="voice" defaultValue={s.voice} placeholder="e.g. Deep male, documentary" className="field" />
        </Field>
        <Field label="Brand profile">
          <select name="brandProfileId" defaultValue={initial?.brandProfileId ?? ""} className="field">
            <option value="">None</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.channelName}</option>)}
          </select>
        </Field>
        <label className="flex items-center gap-3 self-end rounded-lg border border-line bg-surface-2 px-3 py-2.5">
          <input type="checkbox" name="research" defaultChecked={s.research ?? true} className="h-4 w-4 accent-[#FF5C35]" />
          <span className="text-sm">Research the topic before writing <span className="text-ink-faint">(with sources)</span></span>
        </label>
        <div className="md:col-span-2">
          <Field label="Custom instructions">
            <textarea name="instructions" defaultValue={s.instructions} rows={3} placeholder="Anything the writer and editor should follow" className="field resize-y" />
          </Field>
        </div>
      </section>

      {state?.error && <p role="alert" className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-sm text-bad">{state.error}</p>}
      {state?.ok && <p role="status" className="rounded-lg border border-ok/30 bg-ok/10 px-3 py-2 text-sm text-ok">Saved</p>}

      <div className="flex items-center justify-between gap-4">
        <p className="text-xs text-ink-faint">
          Script, voiceover and media files can be added from the <Link href="/media" className="text-ember hover:underline">media library</Link>. Generation starts in Stage 4 and always asks for your approval first.
        </p>
        <Button type="submit" disabled={pending}>{pending && <Loader2 className="h-4 w-4 animate-spin" />}{submitLabel}</Button>
      </div>
    </form>
  );
}
