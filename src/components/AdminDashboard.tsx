"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Trash2, Upload, Plus, ExternalLink } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { AdminUsersPanel } from "@/components/AdminUsersPanel";
import { ContestAssignmentsPanel } from "@/components/ContestAssignmentsPanel";
import { formatDateTime, languageLabel } from "@/lib/contest-utils";
import type { SubmissionStatus } from "@/lib/types";

type Tab = "overview" | "contests" | "problems" | "subtasks" | "users" | "submissions";

interface OverviewStats {
  users: number;
  contests: number;
  problems: number;
  submissions: number;
  accepted: number;
  runnerMode: string;
}

interface AdminContest {
  id: string;
  slug: string;
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  isPublic: boolean;
  problems: {
    id: string;
    code: string;
    title: string;
    order: number;
    maxScore: number;
    pdfName: string | null;
    _count: { subtasks: number; submissions: number };
  }[];
}

interface AdminTestCase {
  id: string;
  order: number;
  input: string;
  expectedOutput: string;
  isSample: boolean;
}

interface AdminSubtask {
  id: string;
  number: number;
  title: string;
  points: number;
  testCases: AdminTestCase[];
}

interface AdminProblem {
  id: string;
  contestId: string;
  code: string;
  title: string;
  order: number;
  timeLimitMs: number;
  memoryLimitMb: number;
  pdfName: string | null;
  statementMd: string | null;
  maxScore: number;
  contest: { id: string; slug: string; title: string };
  subtasks: AdminSubtask[];
  _count: { submissions: number };
}

interface AdminUser {
  id: string;
  username: string;
  email: string;
  role: "CONTESTANT" | "ADMIN";
  createdAt: string;
  _count: { submissions: number };
}

interface AdminSubmission {
  id: string;
  language: string;
  status: SubmissionStatus;
  score: number;
  maxScore: number;
  timeMs: number | null;
  isPublic: boolean;
  createdAt: string;
  user: { id: string; username: string; email: string };
  problem: {
    id: string;
    code: string;
    title: string;
    contest: { slug: string; title: string };
  };
}

function toDatetimeLocalValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function AdminDashboard({ currentAdminId }: { currentAdminId: string }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [assignContestId, setAssignContestId] = useState<string | null>(null);
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [contests, setContests] = useState<AdminContest[]>([]);
  const [problems, setProblems] = useState<AdminProblem[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [submissions, setSubmissions] = useState<AdminSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Contest form state
  const [cTitle, setCTitle] = useState("");
  const [cSlug, setCSlug] = useState("");
  const [cDesc, setCDesc] = useState("");
  const [cStart, setCStart] = useState(() => toDatetimeLocalValue(new Date()));
  const [cEnd, setCEnd] = useState(() =>
    toDatetimeLocalValue(new Date(Date.now() + 3 * 60 * 60 * 1000))
  );
  const [cPublic, setCPublic] = useState(true);

  // Problem form state
  const [pContestId, setPContestId] = useState("");
  const [pCode, setPCode] = useState("A");
  const [pTitle, setPTitle] = useState("");
  const [pOrder, setPOrder] = useState("1");
  const [pTimeLimit, setPTimeLimit] = useState("2000");
  const [pMemLimit, setPMemLimit] = useState("256");
  const [pStatement, setPStatement] = useState("");
  const [pPdf, setPPdf] = useState<File | null>(null);
  const [uploadingProblem, setUploadingProblem] = useState(false);

  // Subtask & testcase builder state
  const [selectedProblemId, setSelectedProblemId] = useState("");
  const [stNumber, setStNumber] = useState("");
  const [stTitle, setStTitle] = useState("");
  const [stPoints, setStPoints] = useState("25");
  const [tcSubtaskId, setTcSubtaskId] = useState("");
  const [tcInput, setTcInput] = useState("");
  const [tcOutput, setTcOutput] = useState("");
  const [tcSample, setTcSample] = useState(false);

  // Rejudge state
  const [rejudgingId, setRejudgingId] = useState<string | null>(null);

  const flash = (kind: "ok" | "err", text: string) => {
    setBanner({ kind, text });
    setTimeout(() => setBanner(null), 4500);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, cRes, pRes, uRes, sRes] = await Promise.all([
        fetch("/api/admin/overview"),
        fetch("/api/admin/contests"),
        fetch("/api/admin/problems"),
        fetch("/api/admin/users"),
        fetch("/api/admin/submissions"),
      ]);

      if (ovRes.ok) {
        const d = await ovRes.json();
        setStats(d.stats);
      }
      if (cRes.ok) {
        const d = await cRes.json();
        setContests(d.contests);
        setPContestId((prev) => prev || d.contests[0]?.id || "");
      }
      if (pRes.ok) {
        const d = await pRes.json();
        setProblems(d.problems);
        setSelectedProblemId((prev) => prev || d.problems[0]?.id || "");
      }
      if (uRes.ok) {
        const d = await uRes.json();
        setUsers(d.users);
      }
      if (sRes.ok) {
        const d = await sRes.json();
        setSubmissions(d.submissions);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectedProblem = problems.find((p) => p.id === selectedProblemId) ?? null;

  useEffect(() => {
    if (selectedProblem && selectedProblem.subtasks.length > 0) {
      if (!selectedProblem.subtasks.some((st) => st.id === tcSubtaskId)) {
        setTcSubtaskId(selectedProblem.subtasks[0].id);
      }
    } else {
      setTcSubtaskId("");
    }
  }, [selectedProblem, tcSubtaskId]);

  const handleCreateContest = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/contests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: cTitle,
        slug: cSlug || undefined,
        description: cDesc,
        startTime: new Date(cStart).toISOString(),
        endTime: new Date(cEnd).toISOString(),
        isPublic: cPublic,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      flash("err", data.error || "Failed to create contest.");
      return;
    }
    setCTitle("");
    setCSlug("");
    setCDesc("");
    flash("ok", `Contest "${data.contest.title}" created.`);
    await loadAll();
  };

  const handleDeleteContest = async (id: string, title: string) => {
    if (!confirm(`Delete contest "${title}" and all its problems/submissions?`)) return;
    const res = await fetch(`/api/admin/contests/${id}`, { method: "DELETE" });
    if (!res.ok) {
      flash("err", "Failed to delete contest.");
      return;
    }
    flash("ok", `Deleted contest "${title}".`);
    await loadAll();
  };

  const handleToggleContestVisibility = async (c: AdminContest) => {
    const res = await fetch(`/api/admin/contests/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublic: !c.isPublic }),
    });
    if (res.ok) {
      flash("ok", `Contest is now ${!c.isPublic ? "public" : "hidden"}.`);
      await loadAll();
    }
  };

  const handleCreateProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pContestId) {
      flash("err", "Select a contest first.");
      return;
    }
    setUploadingProblem(true);
    try {
      const fd = new FormData();
      fd.set("contestId", pContestId);
      fd.set("code", pCode);
      fd.set("title", pTitle);
      fd.set("order", pOrder);
      fd.set("timeLimitMs", pTimeLimit);
      fd.set("memoryLimitMb", pMemLimit);
      fd.set("statementMd", pStatement);
      if (pPdf) fd.set("pdf", pPdf);

      const res = await fetch("/api/admin/problems", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        flash("err", data.error || "Failed to add problem.");
        return;
      }
      setPTitle("");
      setPStatement("");
      setPPdf(null);
      setPCode(String.fromCharCode(pCode.charCodeAt(0) + 1 <= 90 ? pCode.charCodeAt(0) + 1 : 65));
      setPOrder(String(Number(pOrder || 1) + 1));
      flash("ok", `Problem ${data.problem.code} added.`);
      await loadAll();
    } finally {
      setUploadingProblem(false);
    }
  };

  const handleReplacePdf = async (problemId: string, file: File) => {
    const fd = new FormData();
    fd.set("pdf", file);
    const res = await fetch(`/api/admin/problems/${problemId}`, {
      method: "PATCH",
      body: fd,
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      flash("err", d.error || "PDF upload failed.");
      return;
    }
    flash("ok", "PDF statement updated in PostgreSQL.");
    await loadAll();
  };

  const handleDeleteProblem = async (id: string, title: string) => {
    if (!confirm(`Delete problem "${title}" and its subtasks/submissions?`)) return;
    const res = await fetch(`/api/admin/problems/${id}`, { method: "DELETE" });
    if (res.ok) {
      flash("ok", `Deleted problem "${title}".`);
      await loadAll();
    }
  };

  const handleCreateSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProblemId) return;
    const res = await fetch(`/api/admin/problems/${selectedProblemId}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        number: stNumber ? Number(stNumber) : undefined,
        title: stTitle,
        points: Number(stPoints),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      flash("err", data.error || "Failed to add subtask.");
      return;
    }
    setStNumber("");
    setStTitle("");
    flash("ok", `Added Subtask ${data.subtask.number} (${data.subtask.points} pts).`);
    await loadAll();
  };

  const handleDeleteSubtask = async (id: string) => {
    if (!confirm("Delete this subtask and all its test cases?")) return;
    const res = await fetch(`/api/admin/subtasks/${id}`, { method: "DELETE" });
    if (res.ok) {
      flash("ok", "Subtask deleted.");
      await loadAll();
    }
  };

  const handleCreateTestCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tcSubtaskId) {
      flash("err", "Create/select a subtask first.");
      return;
    }
    const res = await fetch(`/api/admin/subtasks/${tcSubtaskId}/testcases`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        input: tcInput,
        expectedOutput: tcOutput,
        isSample: tcSample,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      flash("err", data.error || "Failed to add test case.");
      return;
    }
    setTcInput("");
    setTcOutput("");
    setTcSample(false);
    flash("ok", `Added test case #${data.testCase.order}.`);
    await loadAll();
  };

  const handleDeleteTestCase = async (id: string) => {
    const res = await fetch(`/api/admin/testcases/${id}`, { method: "DELETE" });
    if (res.ok) {
      flash("ok", "Test case deleted.");
      await loadAll();
    }
  };

  const handleToggleRole = async (u: AdminUser) => {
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
    await loadAll();
  };

  const handleRejudge = async (submissionId: string) => {
    setRejudgingId(submissionId);
    try {
      const res = await fetch(`/api/submissions/${submissionId}/rejudge`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        flash("err", data.error || "Rejudge failed.");
        return;
      }
      flash(
        "ok",
        `Rejudged #${submissionId.slice(-7)}: ${data.submission.status} (${data.submission.score}/${data.submission.maxScore})`
      );
      await loadAll();
    } finally {
      setRejudgingId(null);
    }
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "contests", label: `Contests (${contests.length})` },
    { id: "problems", label: `Problems & PDF (${problems.length})` },
    { id: "subtasks", label: "Subtasks & Tests" },
    { id: "users", label: `Users (${users.length})` },
    { id: "submissions", label: `Submissions (${submissions.length})` },
  ];

  return (
    <div className="space-y-8">
      <div className="border-b border-ink pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted mb-2">
            Judge Operations
          </p>
          <h1 className="font-serif text-4xl md:text-5xl leading-none text-ink">
            Admin Dashboard
          </h1>
        </div>
        <button onClick={loadAll} className="editorial-btn-secondary">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} strokeWidth={1.5} />
          Refresh
        </button>
      </div>

      {banner && (
        <div
          className={`border px-4 py-3 font-mono text-xs ${
            banner.kind === "ok"
              ? "border-ink bg-accepted text-ink font-medium"
              : "border-failed-ink bg-failed text-failed-ink"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap border border-ink bg-surface divide-x divide-ink">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${
              tab === t.id
                ? "bg-ink text-paper"
                : "bg-surface text-ink hover:bg-paper"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="border border-ink bg-white p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                Registered Users
              </div>
              <div className="font-serif text-5xl tabular-nums text-ink mt-2">
                {stats?.users ?? "—"}
              </div>
            </div>
            <div className="border border-ink bg-white p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                Contests
              </div>
              <div className="font-serif text-5xl tabular-nums text-ink mt-2">
                {stats?.contests ?? "—"}
              </div>
            </div>
            <div className="border border-ink bg-white p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                Problems
              </div>
              <div className="font-serif text-5xl tabular-nums text-ink mt-2">
                {stats?.problems ?? "—"}
              </div>
            </div>
            <div className="border border-ink bg-white p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                Total Submissions
              </div>
              <div className="font-serif text-5xl tabular-nums text-ink mt-2">
                {stats?.submissions ?? "—"}
              </div>
            </div>
            <div className="border border-ink bg-accepted text-ink p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em]">
                Accepted (Full Score)
              </div>
              <div className="font-serif text-5xl tabular-nums mt-2">
                {stats?.accepted ?? "—"}
              </div>
            </div>
            <div className="border border-ink bg-surface p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                Active Runner Mode
              </div>
              <div className="font-mono text-2xl uppercase tracking-[0.08em] text-ink mt-4">
                {stats?.runnerMode ?? "—"}
              </div>
            </div>
          </div>

          <div className="border border-ink bg-white p-6 font-mono text-xs text-muted space-y-1.5">
            <p className="text-ink uppercase tracking-[0.1em] font-semibold">Quick Workflow</p>
            <p>1. Create a contest in the Contests tab.</p>
            <p>2. Upload problems and PDF statements (stored as PostgreSQL Bytes) in Problems &amp; PDF.</p>
            <p>3. Add IOI subtasks (points) and test cases in Subtasks &amp; Tests.</p>
            <p>4. Promote moderators or rejudge submissions from Users &amp; Submissions.</p>
          </div>
        </div>
      )}

      {/* CONTESTS */}
      {tab === "contests" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleCreateContest} className="lg:col-span-5 border border-ink bg-white p-6 space-y-4">
            <h2 className="font-serif text-2xl text-ink border-b border-rule pb-2">
              Create Contest
            </h2>
            <div>
              <label className="editorial-label">Title</label>
              <input
                required
                className="editorial-input"
                value={cTitle}
                onChange={(e) => setCTitle(e.target.value)}
                placeholder="Summer IOI Qualification"
              />
            </div>
            <div>
              <label className="editorial-label">Slug (optional)</label>
              <input
                className="editorial-input"
                value={cSlug}
                onChange={(e) => setCSlug(e.target.value)}
                placeholder="summer-ioi-qual"
              />
            </div>
            <div>
              <label className="editorial-label">Description</label>
              <textarea
                rows={3}
                className="editorial-input"
                value={cDesc}
                onChange={(e) => setCDesc(e.target.value)}
                placeholder="Three tasks, 5 hours, IOI subtask scoring."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="editorial-label">Start Time</label>
                <input
                  type="datetime-local"
                  required
                  className="editorial-input"
                  value={cStart}
                  onChange={(e) => setCStart(e.target.value)}
                />
              </div>
              <div>
                <label className="editorial-label">End Time</label>
                <input
                  type="datetime-local"
                  required
                  className="editorial-input"
                  value={cEnd}
                  onChange={(e) => setCEnd(e.target.value)}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 font-mono text-xs text-ink">
              <input
                type="checkbox"
                checked={cPublic}
                onChange={(e) => setCPublic(e.target.checked)}
              />
              Visible to contestants
            </label>
            <button type="submit" className="editorial-btn w-full">
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              Create Contest
            </button>
          </form>

          <div className="lg:col-span-7 border border-ink bg-white divide-y divide-rule">
            {contests.length === 0 ? (
              <div className="p-8 font-mono text-xs text-muted uppercase">No contests yet.</div>
            ) : (
              contests.map((c) => (
                <div key={c.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/contests/${c.slug}`}
                        className="font-serif text-2xl text-ink hover:underline"
                      >
                        {c.title}
                      </Link>
                      <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 border border-ink bg-surface">
                        {c.isPublic ? "PUBLIC" : "HIDDEN"}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-muted">
                      /{c.slug} &middot; {c.problems.length} problems &middot; {formatDateTime(c.startTime)} &rarr; {formatDateTime(c.endTime)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => setAssignContestId((prev) => (prev === c.id ? null : c.id))}
                      className="editorial-btn-secondary px-3 py-1.5 text-[11px]"
                    >
                      {assignContestId === c.id ? "Close Assign" : "Assign"}
                    </button>
                    <button
                      onClick={() => handleToggleContestVisibility(c)}
                      className="editorial-btn-secondary px-3 py-1.5 text-[11px]"
                    >
                      {c.isPublic ? "Hide" : "Publish"}
                    </button>
                    <button
                      onClick={() => handleDeleteContest(c.id, c.title)}
                      className="editorial-btn-danger"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Delete
                    </button>
                  </div>
                
                  {assignContestId === c.id && (
                    <ContestAssignmentsPanel contestId={c.id} contestTitle={c.title} onFeedback={flash} />
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* PROBLEMS & PDF */}
      {tab === "problems" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleCreateProblem} className="lg:col-span-5 border border-ink bg-white p-6 space-y-4">
            <h2 className="font-serif text-2xl text-ink border-b border-rule pb-2">
              Add Problem &amp; PDF
            </h2>
            <div>
              <label className="editorial-label">Contest</label>
              <select
                required
                className="editorial-input"
                value={pContestId}
                onChange={(e) => setPContestId(e.target.value)}
              >
                <option value="">Select contest...</option>
                {contests.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.slug})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="editorial-label">Code</label>
                <input
                  required
                  className="editorial-input"
                  value={pCode}
                  onChange={(e) => setPCode(e.target.value)}
                  placeholder="A"
                />
              </div>
              <div className="col-span-2">
                <label className="editorial-label">Order</label>
                <input
                  type="number"
                  min={1}
                  className="editorial-input"
                  value={pOrder}
                  onChange={(e) => setPOrder(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="editorial-label">Problem Title</label>
              <input
                required
                className="editorial-input"
                value={pTitle}
                onChange={(e) => setPTitle(e.target.value)}
                placeholder="Mountain Trails"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="editorial-label">Time Limit (ms)</label>
                <input
                  type="number"
                  min={200}
                  className="editorial-input"
                  value={pTimeLimit}
                  onChange={(e) => setPTimeLimit(e.target.value)}
                />
              </div>
              <div>
                <label className="editorial-label">Memory (MB)</label>
                <input
                  type="number"
                  min={32}
                  className="editorial-input"
                  value={pMemLimit}
                  onChange={(e) => setPMemLimit(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="editorial-label">PDF Statement (stored in PostgreSQL)</label>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => setPPdf(e.target.files?.[0] ?? null)}
                className="editorial-input py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="editorial-label">Optional Summary / Notes</label>
              <textarea
                rows={3}
                className="editorial-input"
                value={pStatement}
                onChange={(e) => setPStatement(e.target.value)}
                placeholder="Short statement notes or fallback text..."
              />
            </div>
            <button type="submit" disabled={uploadingProblem} className="editorial-btn w-full">
              <Upload className="w-3.5 h-3.5" strokeWidth={1.5} />
              {uploadingProblem ? "Uploading..." : "Add Problem"}
            </button>
          </form>

          <div className="lg:col-span-7 border border-ink bg-white divide-y divide-rule">
            {problems.length === 0 ? (
              <div className="p-8 font-mono text-xs text-muted uppercase">No problems yet.</div>
            ) : (
              problems.map((p) => (
                <div key={p.id} className="p-5 flex flex-col gap-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold px-1.5 py-0.5 border border-ink bg-surface">
                          {p.code}
                        </span>
                        <Link
                          href={`/contests/${p.contest.slug}/problems/${p.id}`}
                          className="font-serif text-2xl text-ink hover:underline"
                        >
                          {p.title}
                        </Link>
                      </div>
                      <div className="font-mono text-[11px] text-muted mt-1">
                        {p.contest.title} &middot; {p.timeLimitMs}ms / {p.memoryLimitMb}MB &middot; {p.maxScore} pts &middot; {p.subtasks.length} subtasks
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {p.pdfName && (
                        <a
                          href={`/api/problems/${p.id}/pdf`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="editorial-btn-secondary px-2.5 py-1.5 text-[10px]"
                        >
                          <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                          PDF
                        </a>
                      )}
                      <label className="editorial-btn-secondary px-2.5 py-1.5 text-[10px] cursor-pointer">
                        <Upload className="w-3 h-3" strokeWidth={1.5} />
                        {p.pdfName ? "Replace PDF" : "Upload PDF"}
                        <input
                          type="file"
                          accept="application/pdf,.pdf"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleReplacePdf(p.id, f);
                          }}
                        />
                      </label>
                      <button
                        onClick={() => handleDeleteProblem(p.id, p.title)}
                        className="editorial-btn-danger px-2.5 py-1.5"
                      >
                        <Trash2 className="w-3 h-3" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SUBTASKS & TESTCASES */}
      {tab === "subtasks" && (
        <div className="space-y-6">
          <div className="border border-ink bg-white p-5 flex flex-col sm:flex-row sm:items-center gap-4">
            <label className="editorial-label mb-0 shrink-0">Select Problem</label>
            <select
              className="editorial-input max-w-lg"
              value={selectedProblemId}
              onChange={(e) => setSelectedProblemId(e.target.value)}
            >
              {problems.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.contest.slug}] {p.code} — {p.title} ({p.maxScore} pts)
                </option>
              ))}
            </select>
          </div>

          {!selectedProblem ? (
            <div className="border border-ink bg-white p-8 font-mono text-xs text-muted uppercase">
              Add a problem first to configure subtasks and test cases.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-5">
                {/* Add Subtask */}
                <form onSubmit={handleCreateSubtask} className="border border-ink bg-white p-5 space-y-3">
                  <h2 className="font-serif text-xl text-ink border-b border-rule pb-2">
                    Add Subtask
                  </h2>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="editorial-label">Number (auto)</label>
                      <input
                        type="number"
                        min={1}
                        className="editorial-input"
                        value={stNumber}
                        onChange={(e) => setStNumber(e.target.value)}
                        placeholder="auto"
                      />
                    </div>
                    <div>
                      <label className="editorial-label">Points</label>
                      <input
                        type="number"
                        required
                        min={1}
                        className="editorial-input"
                        value={stPoints}
                        onChange={(e) => setStPoints(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="editorial-label">Constraints / Label</label>
                    <input
                      className="editorial-input"
                      value={stTitle}
                      onChange={(e) => setStTitle(e.target.value)}
                      placeholder="e.g. N ≤ 1,000"
                    />
                  </div>
                  <button type="submit" className="editorial-btn w-full">
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Add Subtask
                  </button>
                </form>

                {/* Add Test Case */}
                <form onSubmit={handleCreateTestCase} className="border border-ink bg-white p-5 space-y-3">
                  <h2 className="font-serif text-xl text-ink border-b border-rule pb-2">
                    Add Test Case
                  </h2>
                  <div>
                    <label className="editorial-label">Target Subtask</label>
                    <select
                      required
                      className="editorial-input"
                      value={tcSubtaskId}
                      onChange={(e) => setTcSubtaskId(e.target.value)}
                    >
                      {selectedProblem.subtasks.length === 0 ? (
                        <option value="">No subtasks yet</option>
                      ) : (
                        selectedProblem.subtasks.map((st) => (
                          <option key={st.id} value={st.id}>
                            Subtask {st.number} ({st.points} pts) — {st.title || "untitled"}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="editorial-label">Standard Input (stdin)</label>
                    <textarea
                      rows={4}
                      required
                      className="editorial-input text-xs"
                      value={tcInput}
                      onChange={(e) => setTcInput(e.target.value)}
                      placeholder={"5\n1 2 3 4 5"}
                    />
                  </div>
                  <div>
                    <label className="editorial-label">Expected Output (stdout)</label>
                    <textarea
                      rows={3}
                      required
                      className="editorial-input text-xs"
                      value={tcOutput}
                      onChange={(e) => setTcOutput(e.target.value)}
                      placeholder="15"
                    />
                  </div>
                  <label className="flex items-center gap-2 font-mono text-xs text-ink">
                    <input
                      type="checkbox"
                      checked={tcSample}
                      onChange={(e) => setTcSample(e.target.checked)}
                    />
                    Show as Sample Case on problem page
                  </label>
                  <button
                    type="submit"
                    disabled={selectedProblem.subtasks.length === 0}
                    className="editorial-btn w-full"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Add Test Case
                  </button>
                </form>
              </div>

              {/* Subtask list */}
              <div className="lg:col-span-7 space-y-4">
                {selectedProblem.subtasks.length === 0 ? (
                  <div className="border border-ink bg-white p-8 font-mono text-xs text-muted uppercase">
                    No subtasks defined for {selectedProblem.code}.
                  </div>
                ) : (
                  selectedProblem.subtasks.map((st) => (
                    <div key={st.id} className="border border-ink bg-white">
                      <div className="border-b border-ink bg-surface px-5 py-3 flex items-center justify-between gap-3">
                        <div>
                          <span className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-ink">
                            Subtask {st.number}
                          </span>
                          <span className="ml-3 font-serif text-xl text-ink tabular-nums">
                            {st.points} pts
                          </span>
                          {st.title && (
                            <span className="ml-3 font-mono text-[11px] text-muted">
                              {st.title}
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => handleDeleteSubtask(st.id)}
                          className="editorial-btn-danger px-2.5 py-1 text-[10px]"
                        >
                          <Trash2 className="w-3 h-3" strokeWidth={1.5} />
                          Delete
                        </button>
                      </div>

                      {st.testCases.length === 0 ? (
                        <div className="p-4 font-mono text-xs text-muted">
                          No test cases yet.
                        </div>
                      ) : (
                        <div className="divide-y divide-rule">
                          {st.testCases.map((tc) => (
                            <div key={tc.id} className="p-4 flex items-start justify-between gap-4">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 min-w-0">
                                <div>
                                  <div className="font-mono text-[10px] uppercase text-muted mb-1">
                                    Case #{tc.order} Input{" "}
                                    {tc.isSample && (
                                      <span className="ml-1 px-1 border border-ink bg-paper text-ink">
                                        SAMPLE
                                      </span>
                                    )}
                                  </div>
                                  <pre className="border border-rule bg-paper p-2 font-mono text-[11px] overflow-x-auto max-h-24">
                                    {tc.input}
                                  </pre>
                                </div>
                                <div>
                                  <div className="font-mono text-[10px] uppercase text-muted mb-1">
                                    Expected Output
                                  </div>
                                  <pre className="border border-rule bg-paper p-2 font-mono text-[11px] overflow-x-auto max-h-24">
                                    {tc.expectedOutput}
                                  </pre>
                                </div>
                              </div>
                              <button
                                onClick={() => handleDeleteTestCase(tc.id)}
                                className="editorial-btn-danger px-2 py-1 shrink-0"
                                title="Delete test case"
                              >
                                <Trash2 className="w-3 h-3" strokeWidth={1.5} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* USERS */}
      {tab === "users" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
              Manage roles or reset passwords for any account
            </p>
            <Link
              href="/admin/users"
              className="editorial-btn-secondary px-3 py-1.5 text-[10px]"
            >
              Open Full Users Page &rarr;
            </Link>
          </div>
          <AdminUsersPanel
            users={users}
            currentAdminId={currentAdminId}
            onToggleRole={handleToggleRole}
            onFeedback={flash}
            onDeleted={loadAll}
          />
        </div>
      )}

      {/* SUBMISSIONS */}
      {tab === "submissions" && (
        <div className="border border-ink bg-white overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-ink bg-surface font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Author</th>
                <th className="py-3 px-4">Problem</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Score</th>
                <th className="py-3 px-4 hidden md:table-cell">Lang</th>
                <th className="py-3 px-4 hidden sm:table-cell text-right">Time</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {submissions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center font-mono text-xs text-muted uppercase">
                    No submissions yet.
                  </td>
                </tr>
              ) : (
                submissions.map((s) => (
                  <tr key={s.id} className="hover:bg-paper">
                    <td className="py-3 px-4 font-mono text-xs">
                      <Link href={`/submissions/${s.id}`} className="underline underline-offset-4">
                        #{s.id.slice(-7)}
                      </Link>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-ink">{s.user.username}</td>
                    <td className="py-3 px-4 font-serif text-lg text-ink">
                      <span className="font-mono text-xs text-muted mr-1">{s.problem.code}</span>
                      {s.problem.title}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={s.status} compact />
                    </td>
                    <td className="py-3 px-4 text-right font-serif text-lg tabular-nums">
                      {s.score}/{s.maxScore}
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell font-mono text-[11px] text-muted">
                      {languageLabel(s.language)}
                    </td>
                    <td className="py-3 px-4 hidden sm:table-cell text-right font-mono text-xs text-muted tabular-nums">
                      {s.timeMs !== null ? `${s.timeMs}ms` : "—"}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        disabled={rejudgingId === s.id}
                        onClick={() => handleRejudge(s.id)}
                        className="editorial-btn-secondary px-2.5 py-1 text-[10px]"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${rejudgingId === s.id ? "animate-spin" : ""}`}
                          strokeWidth={1.5}
                        />
                        {rejudgingId === s.id ? "..." : "Rejudge"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
