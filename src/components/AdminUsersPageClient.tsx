"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, Copy, RefreshCw, UserPlus, X } from "lucide-react";
import { AdminUsersPanel, type ManagedUser } from "@/components/AdminUsersPanel";

function generatePassword(length = 12): string {
  const charset = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = new Uint32Array(length);
  window.crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += charset[bytes[i] % charset.length];
  }
  return out;
}

interface CreatedCredentials {
  username: string;
  email: string;
  password: string;
  role: "CONTESTANT" | "ADMIN";
}

export function AdminUsersPageClient({ currentAdminId }: { currentAdminId: string }) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"CONTESTANT" | "ADMIN">("CONTESTANT");
  const [creating, setCreating] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<CreatedCredentials | null>(null);
  const [copied, setCopied] = useState(false);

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

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      flash("err", "Password must be at least 8 characters.");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash("err", data.error || "Failed to create user.");
        return;
      }

      setCreatedCreds({
        username: data.user.username,
        email: data.user.email,
        password,
        role: data.user.role,
      });
      setCopied(false);
      setUsername("");
      setEmail("");
      setPassword("");
      setRole("CONTESTANT");
      flash("ok", `Created account for ${data.user.username}.`);
      await loadUsers();
    } catch {
      flash("err", "Network error while creating user.");
    } finally {
      setCreating(false);
    }
  };

  const handleCopyCredentials = async () => {
    if (!createdCreds) return;
    const text = `Username: ${createdCreds.username}\nEmail: ${createdCreds.email}\nPassword: ${createdCreds.password}\nRole: ${createdCreds.role}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      flash("err", "Could not copy to clipboard.");
    }
  };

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

      <div className="border border-ink bg-white p-6 space-y-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted mb-1">
            Admin Provisioning
          </p>
          <h2 className="font-serif text-2xl text-ink">Create New User</h2>
        </div>

        <form onSubmit={handleCreateUser} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="new-user-username" className="editorial-label">
              Username
            </label>
            <input
              id="new-user-username"
              type="text"
              required
              minLength={3}
              maxLength={24}
              pattern="[a-zA-Z0-9_-]+"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. contestant02"
              className="editorial-input"
            />
          </div>

          <div>
            <label htmlFor="new-user-email" className="editorial-label">
              Email
            </label>
            <input
              id="new-user-email"
              type="email"
              required
              maxLength={120}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              className="editorial-input"
            />
          </div>

          <div>
            <label htmlFor="new-user-password" className="editorial-label">
              Password (min 8 characters)
            </label>
            <div className="flex gap-2">
              <input
                id="new-user-password"
                type="text"
                autoComplete="off"
                required
                minLength={8}
                maxLength={100}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Type or generate a password"
                className="editorial-input flex-1 font-mono"
              />
              <button
                type="button"
                onClick={() => setPassword(generatePassword(12))}
                className="editorial-btn-secondary shrink-0 px-3"
              >
                Generate
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="new-user-role" className="editorial-label">
              Role
            </label>
            <select
              id="new-user-role"
              value={role}
              onChange={(e) => setRole(e.target.value as "CONTESTANT" | "ADMIN")}
              className="editorial-input"
            >
              <option value="CONTESTANT">Contestant</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>

          <div className="md:col-span-2 flex justify-end">
            <button type="submit" disabled={creating} className="editorial-btn px-5 py-2.5">
              <UserPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
              {creating ? "Creating..." : "Create User"}
            </button>
          </div>
        </form>

        {createdCreds && (
          <div className="border border-ink bg-surface p-4 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                  Account Created &mdash; Share Once
                </p>
                <p className="font-mono text-xs text-ink mt-1">
                  Username: <span className="font-semibold">{createdCreds.username}</span>{" "}
                  &middot; Email: <span className="font-semibold">{createdCreds.email}</span>{" "}
                  &middot; Role: <span className="font-semibold">{createdCreds.role}</span>
                </p>
                <p className="font-mono text-xs text-ink mt-1">
                  Password:{" "}
                  <span className="font-semibold select-all">{createdCreds.password}</span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyCredentials}
                  className="editorial-btn-secondary px-2.5 py-1 text-[10px]"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3" strokeWidth={1.5} />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" strokeWidth={1.5} />
                      Copy
                    </>
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Dismiss credentials"
                  onClick={() => setCreatedCreds(null)}
                  className="editorial-btn-secondary px-2 py-1 text-[10px]"
                >
                  <X className="w-3 h-3" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <AdminUsersPanel
        users={users}
        currentAdminId={currentAdminId}
        onToggleRole={handleToggleRole}
        onFeedback={flash}
        onDeleted={loadUsers}
      />
    </div>
  );
}
