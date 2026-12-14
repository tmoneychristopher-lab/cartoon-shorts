import { AuthForm } from "../auth-form";

export const metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <>
      <h1 className="mb-1 font-display text-xl font-semibold">Create your studio</h1>
      <p className="mb-6 text-sm text-ink-muted">Research, script, narrate and edit long-form video.</p>
      <AuthForm mode="signup" />
    </>
  );
}
