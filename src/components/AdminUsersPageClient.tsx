"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { AdminUsersPanel, type ManagedUser } from "@/components/AdminUsersPanel";

export function AdminUsersPageClient({ currentAdminId }: { currentAdminId: string }) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const flash = (kind: "ok" | "err", text: string) => {
    setBanner({ kind, text });
    setTimeout(() => setBanner(null), 5000);
  };

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      if (res.ok) {
        setUsers(data.users);
      } else {
        flash("err", data.error || "Failed to load users.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleToggleRole = async (u: ManagedUser) => {
    const nextRole = u.role === "ADMIN" ? "CONTESTANT" : "ADMIN";
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      flash("err", data.error || "Failed to update role.");
      return;
    }
    flash("ok", `${u.username} is now ${nextRole}.`);
    await loadUsers();
  };

  return (
    <div className="space-y-8">
      <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
        <Link href="/admin" className="hover:text-ink hover:underline">
          Admin
        </Link>
        <span className="mx-2">/</span>
        <span className="text-ink">Users</span>
      </div>

      <div className="border-b border-ink pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted mb-2">
            Judge Operations
          </p>
          <h1 className="font-serif text-4xl md:text-5xl leading-none text-ink">
            User Management
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <Link href="/admin" className="editorial-btn-secondary">
            &larr; Dashboard
          </Link>
          <button onClick={loadUsers} className="editorial-btn-secondary">
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              strokeWidth={1.5}
            />
            Refresh
          </button>
        </div>
      </div>

      {banner && (
        <div
          role="status"
          className={`border px-4 py-3 font-mono text-xs ${
            banner.kind === "ok"
              ? "border-ink bg-accepted text-ink font-medium"
              : "border-failed-ink bg-failed text-failed-ink"
          }`}
        >
          {banner.text}
        </div>
      )}

      <AdminUsersPanel
        users={users}
        currentAdminId={currentAdminId}
        onToggleRole={handleToggleRole}
        onFeedback={flash}
      />
    </div>
  );
}
