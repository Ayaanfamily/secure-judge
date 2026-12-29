"use client";

import { Fragment, useState } from "react";
import { KeyRound, Trash2, X } from "lucide-react";
import { formatDateTime } from "@/lib/contest-utils";

export interface ManagedUser {
  id: string;
  username: string;
  email: string;
  role: "CONTESTANT" | "ADMIN";
  createdAt: string;
  _count: { submissions: number };
}

export function AdminUsersPanel({
  users,
  currentAdminId,
  onToggleRole,
  onFeedback,
  onDeleted,
}: {
  users: ManagedUser[];
  currentAdminId: string;
  onToggleRole: (u: ManagedUser) => Promise<void>;
  onFeedback: (kind: "ok" | "err", text: string) => void;
  onDeleted?: () => Promise<void> | void;
}) {
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const openReset = (userId: string) => {
    setResetUserId((prev) => (prev === userId ? null : userId));
    setNewPassword("");
  };

  const handleDeleteUser = async (user: ManagedUser) => {
    if (!window.confirm(`Delete user "${user.username}" and all their submissions? This cannot be undone.`)) {
      return;
    }
    setDeletingId(user.id);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        onFeedback("err", data.error || "Failed to delete user.");
        return;
      }
      onFeedback("ok", `Deleted user ${user.username}.`);
      if (onDeleted) {
        await onDeleted();
      } else {
        window.location.reload();
      }
    } catch {
      onFeedback("err", "Network error while deleting user.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent, user: ManagedUser) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      onFeedback("err", "New password must be at least 8 characters.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${user.id}/password`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        onFeedback("err", data.error || "Failed to reset password.");
        return;
      }

      setResetUserId(null);
      setNewPassword("");
      onFeedback("ok", data.message || `Password reset for ${user.username}.`);
    } catch {
      onFeedback("err", "Network error while resetting password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border border-ink bg-white overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-ink bg-surface font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            <th className="py-3 px-4">Username</th>
            <th className="py-3 px-4">Email</th>
            <th className="py-3 px-4">Role</th>
            <th className="py-3 px-4 text-right">Submissions</th>
            <th className="py-3 px-4 hidden md:table-cell text-right">Joined</th>
            <th className="py-3 px-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {users.map((u) => {
            const isResetOpen = resetUserId === u.id;
            return (
              <Fragment key={u.id}>
                <tr className="hover:bg-paper">
                  <td className="py-3.5 px-4 font-mono text-sm font-medium text-ink">
                    {u.username}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-muted">{u.email}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`font-mono text-[10px] uppercase tracking-[0.1em] px-2 py-0.5 border border-ink ${
                        u.role === "ADMIN" ? "bg-ink text-paper" : "bg-paper text-ink"
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                    {u._count.submissions}
                  </td>
                  <td className="py-3.5 px-4 hidden md:table-cell text-right font-mono text-[11px] text-muted">
                    {formatDateTime(u.createdAt)}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openReset(u.id)}
                        className="editorial-btn-secondary px-2.5 py-1 text-[10px]"
                      >
                        {isResetOpen ? (
                          <>
                            <X className="w-3 h-3" strokeWidth={1.5} />
                            Cancel
                          </>
                        ) : (
                          <>
                            <KeyRound className="w-3 h-3" strokeWidth={1.5} />
                            Reset Password
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={u.id === currentAdminId}
                        onClick={() => onToggleRole(u)}
                        className="editorial-btn-secondary px-2.5 py-1 text-[10px]"
                      >
                        Make {u.role === "ADMIN" ? "Contestant" : "Admin"}
                      </button>
                      {u.role !== "ADMIN" && u.id !== currentAdminId && (
                        <button
                          type="button"
                          disabled={deletingId === u.id}
                          onClick={() => handleDeleteUser(u)}
                          className="editorial-btn-danger px-2.5 py-1 text-[10px]"
                        >
                          <Trash2 className="w-3 h-3" strokeWidth={1.5} />
                          {deletingId === u.id ? "Deleting..." : "Delete"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>

                {isResetOpen && (
                  <tr className="bg-surface">
                    <td colSpan={6} className="px-4 py-4">
                      <form
                        onSubmit={(e) => handleResetSubmit(e, u)}
                        className="flex flex-col sm:flex-row sm:items-end gap-3 max-w-2xl"
                      >
                        <div className="flex-1">
                          <label
                            htmlFor={`reset-pw-${u.id}`}
                            className="editorial-label"
                          >
                            New password for {u.username} (min 8 characters)
                          </label>
                          <input
                            id={`reset-pw-${u.id}`}
                            type="password"
                            required
                            minLength={8}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Enter new password"
                            className="editorial-input"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={saving}
                          className="editorial-btn px-4 py-2 shrink-0"
                        >
                          {saving ? "Saving..." : "Set Password"}
                        </button>
                      </form>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
