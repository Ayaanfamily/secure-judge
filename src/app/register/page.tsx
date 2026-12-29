import { Suspense } from "react";
import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default function RegisterPage() {
  const allowRegistration =
    (process.env.ALLOW_REGISTRATION ?? "true").trim().toLowerCase() !== "false";

  if (!allowRegistration) {
    return (
      <div className="max-w-md mx-auto py-16">
        <div className="border border-ink bg-white p-8 space-y-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
            Registration Closed
          </p>
          <h1 className="font-serif text-3xl text-ink">New accounts disabled</h1>
          <p className="text-sm text-muted leading-relaxed">
            Public registration is currently turned off by the contest administrator.
          </p>
          <Link href="/login" className="editorial-btn w-full">
            Return to Sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <Suspense fallback={<div className="py-16 text-center font-mono text-xs text-muted">LOADING...</div>}>
      <AuthForm mode="register" />
    </Suspense>
  );
}
