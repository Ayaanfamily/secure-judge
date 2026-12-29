import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login?next=/settings");
  }

  return (
    <div className="max-w-2xl space-y-8">
      <div className="border-b border-ink pb-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted mb-2">
          Account Preferences
        </p>
        <h1 className="font-serif text-4xl md:text-5xl leading-none text-ink">
          Settings
        </h1>
      </div>

      <div className="border border-ink bg-surface p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            Handle
          </div>
          <div className="font-mono text-sm text-ink mt-1">{session.username}</div>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            Email
          </div>
          <div className="font-mono text-sm text-ink mt-1 break-all">{session.email}</div>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            Role
          </div>
          <div className="mt-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] px-2 py-0.5 border border-ink bg-paper text-ink">
              {session.role}
            </span>
          </div>
        </div>
      </div>

      <ChangePasswordForm />
    </div>
  );
}
