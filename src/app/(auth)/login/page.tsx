import { AuthForm } from "../auth-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-1 font-display text-xl font-semibold">Welcome back</h1>
      <p className="mb-6 text-sm text-ink-muted">Sign in to your studio.</p>
      <AuthForm mode="login" />
    </>
  );
}
