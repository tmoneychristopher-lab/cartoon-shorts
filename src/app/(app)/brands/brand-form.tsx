"use client";

import { submitKeepingValues } from "@/components/use-form-submit";
import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import type { BrandProfile } from "@/db/schema";
import { Button, Field } from "@/components/ui";
import { saveBrand, deleteBrand, type BrandState } from "./actions";

export function BrandForm({ brand }: { brand?: BrandProfile }) {
  const [state, action, pending] = useActionState<BrandState, FormData>(saveBrand.bind(null, brand?.id ?? null), undefined);
  const [colors, setColors] = useState(brand?.colors.join(", ") ?? "#FF5C35, #111114, #EDEDF0");
  const [confirm, setConfirm] = useState(false);
  const swatches = colors.split(",").map((c) => c.trim()).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
  const ta = (name: keyof BrandProfile, label: string, ph: string, rows = 3) => (
    <Field label={label}><textarea name={name} rows={rows} defaultValue={(brand?.[name] as string) ?? ""} placeholder={ph} className="field resize-y" /></Field>
  );

  return (
    <form onSubmit={submitKeepingValues(action)} className="space-y-6">
      <section className="card grid gap-5 p-5 md:grid-cols-2">
        <h2 className="text-sm font-medium md:col-span-2">Channel</h2>
        <Field label="Channel name"><input name="channelName" required defaultValue={brand?.channelName} className="field" /></Field>
        <Field label="Preferred voice"><input name="preferredVoice" defaultValue={brand?.preferredVoice} placeholder="e.g. Warm British male" className="field" /></Field>
        <div className="md:col-span-2">{ta("description", "Channel description", "Who it's for and what it covers")}</div>
      </section>

      <section className="card grid gap-5 p-5 md:grid-cols-2">
        <h2 className="text-sm font-medium md:col-span-2">Look</h2>
        {ta("visualIdentity", "Visual identity", "Grade, framing, typography, overall feel")}
        <div>
          <Field label="Brand colors" hint="Hex values, comma separated">
            <input name="colors" value={colors} onChange={(e) => setColors(e.target.value)} className="field font-mono" />
          </Field>
          <div className="mt-2 flex gap-1.5">{swatches.map((c, i) => <span key={i} className="h-6 w-6 rounded-md border border-white/10" style={{ background: c }} />)}</div>
        </div>
        {ta("editingPreferences", "Editing preferences", "Pacing, transitions, caption style")}
        <Field label="Preferred footage sources" hint="Comma separated, e.g. Pexels, Wikimedia Commons, own uploads">
          <input name="footageSources" defaultValue={brand?.footageSources.join(", ")} className="field" />
        </Field>
      </section>

      <section className="card grid gap-5 p-5 md:grid-cols-2">
        <h2 className="text-sm font-medium md:col-span-2">Voice and writing</h2>
        {ta("scriptStyle", "Scriptwriting style", "Hooks, structure, vocabulary, sentence length")}
        {ta("narrationStyle", "Narration style", "Pace, energy, emphasis")}
        {ta("musicPreferences", "Music preferences", "Genres, moods, volume under narration")}
        {ta("introOutro", "Intro and outro", "Standard opening line, end screen, call to action")}
        <div className="md:col-span-2">{ta("contentRules", "Content rules", "Things to always or never do", 4)}</div>
      </section>

      {state?.error && <p role="alert" className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-sm text-bad">{state.error}</p>}
      {state?.ok && <p role="status" className="rounded-lg border border-ok/30 bg-ok/10 px-3 py-2 text-sm text-ok">Saved</p>}

      <div className="flex justify-between">
        {brand ? (
          confirm ? (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-ink-muted">Delete this profile?</span>
              <Button type="button" variant="danger" onClick={() => deleteBrand(brand.id)}>Delete</Button>
              <Button type="button" variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button>
            </div>
          ) : <Button type="button" variant="ghost" className="text-bad" onClick={() => setConfirm(true)}>Delete profile</Button>
        ) : <span />}
        <Button type="submit" disabled={pending}>{pending && <Loader2 className="h-4 w-4 animate-spin" />}{brand ? "Save changes" : "Create profile"}</Button>
      </div>
    </form>
  );
}
