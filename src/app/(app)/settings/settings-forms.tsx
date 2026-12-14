"use client";

import { submitKeepingValues } from "@/components/use-form-submit";
import { useActionState } from "react";
import { Button, Field } from "@/components/ui";
import { changePassword, updateProfile, type SettingsState } from "./actions";

function Msg({ s }: { s: SettingsState }) {
  if (s?.error) return <p className="text-sm text-bad">{s.error}</p>;
  if (s?.ok) return <p className="text-sm text-ok">{s.ok}</p>;
  return null;
}

export function SettingsForms({ name, email }: { name: string; email: string }) {
  const [ps, profileAction, pp] = useActionState<SettingsState, FormData>(updateProfile, undefined);
  const [ws, pwAction, wp] = useActionState<SettingsState, FormData>(changePassword, undefined);
  return (
    <div className="max-w-xl space-y-6">
      <form onSubmit={submitKeepingValues(profileAction)} className="card space-y-4 p-5">
        <h2 className="text-sm font-medium">Profile</h2>
        <Field label="Name"><input name="name" defaultValue={name} className="field" /></Field>
        <Field label="Email"><input value={email} disabled className="field" /></Field>
        <div className="flex items-center justify-between"><Msg s={ps} /><Button disabled={pp} className="ml-auto">Save</Button></div>
      </form>
      <form onSubmit={submitKeepingValues(pwAction)} className="card space-y-4 p-5">
        <h2 className="text-sm font-medium">Password</h2>
        <Field label="Current password"><input name="current" type="password" autoComplete="current-password" className="field" required /></Field>
        <Field label="New password"><input name="next" type="password" autoComplete="new-password" minLength={8} className="field" required /></Field>
        <div className="flex items-center justify-between"><Msg s={ws} /><Button disabled={wp} className="ml-auto">Change password</Button></div>
      </form>
    </div>
  );
}
