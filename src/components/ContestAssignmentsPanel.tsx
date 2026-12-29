"use client";

import { useCallback, useEffect, useState } from "react";
import { UserPlus, X } from "lucide-react";

interface SimpleUser {
  id: string;
  username: string;
  email: string;
}

interface AssignmentRow {
  id: string;
  userId: string;
  user: SimpleUser;
}

export function ContestAssignmentsPanel({
  contestId,
  contestTitle,
  onFeedback,
}: {
  contestId: string;
  contestTitle: string;
  onFeedback: (kind: "ok" | "err", text: string) => void;
}) {
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [contestants, setContestants] = useState<SimpleUser[]>([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/contests/${contestId}/assignments`);
      const data = await res.json();
      if (res.ok) {
        setAssignments(data.assignments || []);
        setContestants(data.contestants || []);
      }
    } finally {
      setLoading(false);
    }
  }, [contestId]);

  useEffect(() => {
    load();
  }, [load]);

  const assignedIds = new Set(assignments.map((a) => a.userId));
  const unassigned = contestants.filter((u) => !assignedIds.has(u.id));

  const handleAssign = async () => {
    if (!selectedUserId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/contests/${contestId}/assignments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userIds: [selectedUserId] }),
      });
      if (!res.ok) {
        const d = await res.json();
        onFeedback("err", d.error || "Failed to assign contestant.");
        return;
      }
      setSelectedUserId("");
      onFeedback("ok", `Assigned contestant to ${contestTitle}.`);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (userId: string, username: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/contests/${contestId}/assignments`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (!res.ok) {
        const d = await res.json();
        onFeedback("err", d.error || "Failed to remove contestant.");
        return;
      }
      onFeedback("ok", `Removed ${username} from ${contestTitle}.`);
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 pt-4 border-t border-rule space-y-3 bg-surface p-4 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          Assigned Contestants ({assignments.length})
        </span>
        <div className="flex items-center gap-2">
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            disabled={busy || unassigned.length === 0}
            className="editorial-input py-1 text-xs min-w-[180px]"
          >
            <option value="">
              {unassigned.length === 0 ? "All contestants assigned" : "Select contestant..."}
            </option>
            {unassigned.map((u) => (
              <option key={u.id} value={u.id}>
                {u.username} ({u.email})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy || !selectedUserId}
            onClick={handleAssign}
            className="editorial-btn px-3 py-1.5 text-[10px] shrink-0"
          >
            <UserPlus className="w-3 h-3" strokeWidth={1.5} />
            Assign
          </button>
        </div>
      </div>

      {loading ? (
        <p className="font-mono text-xs text-muted">Loading assignments...</p>
      ) : assignments.length === 0 ? (
        <p className="font-mono text-xs text-muted">
          No contestants assigned yet. (When HIDDEN, only assigned contestants &amp; admins can see this contest.)
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {assignments.map((a) => (
            <span
              key={a.id}
              className="inline-flex items-center gap-1.5 border border-ink bg-white px-2.5 py-1 font-mono text-xs text-ink"
            >
              {a.user.username}
              <button
                type="button"
                disabled={busy}
                onClick={() => handleRemove(a.userId, a.user.username)}
                className="text-muted hover:text-ink"
                title={`Remove ${a.user.username}`}
              >
                <X className="w-3 h-3" strokeWidth={1.5} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
