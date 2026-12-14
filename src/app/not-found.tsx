import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center text-center">
      <div>
        <p className="font-mono text-sm text-ember">404</p>
        <h1 className="mt-2 font-display text-2xl font-semibold">This page doesn&apos;t exist</h1>
        <Link href="/dashboard" className="mt-4 inline-block text-sm text-ink-muted hover:text-ink">Back to dashboard</Link>
      </div>
    </div>
  );
}
