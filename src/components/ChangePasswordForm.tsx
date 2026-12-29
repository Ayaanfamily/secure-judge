"use client";

import { useState } from "react";

export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (newPassword.length < 8) {
      setMessage({ kind: "err", text: "New password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage({ kind: "err", text: "New password and confirmation do not match." });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ kind: "err", text: data.error || "Failed to update password." });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMessage({ kind: "ok", text: data.message || "Password updated successfully." });
    } catch {
      setMessage({ kind: "err", text: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="border border-ink bg-white p-6 md:p-8 space-y-5">
      <div className="border-b border-rule pb-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted mb-1">
          Security
        </p>
        <h2 className="font-serif text-3xl leading-tight text-ink">Change Password</h2>
      </div>

      {message && (
        <div
          role="status"
          className={`border px-4 py-3 font-mono text-xs ${
            message.kind === "ok"
              ? "border-ink bg-accepted text-ink font-medium"
              : "border-failed-ink bg-failed text-failed-ink"
          }`}
        >
          {message.text}
        </div>
      )}

      <div>
        <label htmlFor="currentPassword" className="editorial-label">
          Current Password
        </label>
        <input
          id="currentPassword"
          type="password"
          required
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          placeholder="••••••••"
          className="editorial-input"
        />
      </div>

      <div>
        <label htmlFor="newPassword" className="editorial-label">
          New Password (min 8 characters)
        </label>
        <input
          id="newPassword"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="At least 8 characters"
          className="editorial-input"
        />
      </div>

      <div>
        <label htmlFor="confirmPassword" className="editorial-label">
          Confirm New Password
        </label>
        <input
          id="confirmPassword"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Repeat new password"
          className="editorial-input"
        />
      </div>

      <button type="submit" disabled={submitting} className="editorial-btn px-6 py-2.5">
        {submitting ? "Updating..." : "Update Password"}
      </button>
    </form>
  );
}
