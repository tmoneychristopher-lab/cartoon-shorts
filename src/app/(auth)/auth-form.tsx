"use client";

import { submitKeepingValues } from "@/components/use-form-submit";
import Link from "next/link";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button, Field } from "@/components/ui";
import { login, signup, type AuthState } from "./actions";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "login" ? login : signup, undefined);
  return (
    <form onSubmit={submitKeepingValues(action)} className="space-y-4">
      {mode === "signup" && (
        <Field label="Name"><input name="name" className="field" autoComplete="name" required /></Field>
      )}
      <Field label="Email"><input name="email" type="email" className="field" autoComplete="email" required /></Field>
      <Field label="Password" hint={mode === "signup" ? "At least 8 characters" : undefined}>
        <input name="password" type="password" minLength={mode === "signup" ? 8 : undefined} className="field" autoComplete={mode === "login" ? "current-password" : "new-password"} required />
      </Field>
      {state?.error && <p role="alert" className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-sm text-bad">{state.error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        {mode === "login" ? "Sign in" : "Create account"}
      </Button>
      <p className="text-center text-sm text-ink-muted">
        {mode === "login" ? (
          <>No account? <Link href="/signup" className="text-ember hover:underline">Create one</Link></>
        ) : (
          <>Already have an account? <Link href="/login" className="text-ember hover:underline">Sign in</Link></>
        )}
      </p>
    </form>
  );
}
