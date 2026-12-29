import Link from "next/link";

export const dynamic = "force-dynamic";

export default function RegisterPage() {
  return (
    <div className="max-w-md mx-auto py-16">
      <div className="border border-ink bg-white p-8 space-y-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
          Registration Closed
        </p>
        <h1 className="font-serif text-3xl text-ink">Admin-managed accounts</h1>
        <p className="text-sm text-muted leading-relaxed">
          Public registration is disabled. Only an administrator can create new user accounts.
        </p>
        <Link href="/login" className="editorial-btn w-full">
          Return to Sign in
        </Link>
      </div>
    </div>
  );
}
