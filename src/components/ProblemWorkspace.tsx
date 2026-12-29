"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ExternalLink, FileText, Play } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import type { Language, SubmissionStatus } from "@/lib/types";
import { formatRelativeTime } from "@/lib/contest-utils";

const STARTER_TEMPLATES: Record<Language, string> = {
  CPP: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // Write your solution here

    return 0;
}
`,
  PYTHON: `import sys

def solve():
    data = sys.stdin.read().split()
    if not data:
        return
    # Write your solution here

if __name__ == "__main__":
    solve()
`,
};

export interface ProblemRecentSubmission {
  id: string;
  language: Language;
  status: SubmissionStatus;
  score: number;
  maxScore: number;
  timeMs: number | null;
  createdAt: string;
}

export function ProblemWorkspace({
  problemId,
  problemCode,
  problemTitle,
  hasPdf,
  statementMd,
  timeLimitMs,
  memoryLimitMb,
  maxScore,
  subtasks,
  samples,
  isAuthenticated,
  initialSubmissions,
  contestSlug,
}: {
  problemId: string;
  problemCode: string;
  problemTitle: string;
  hasPdf: boolean;
  statementMd: string;
  timeLimitMs: number;
  memoryLimitMb: number;
  maxScore: number;
  subtasks: { id: string; number: number; title: string; points: number }[];
  samples: { id: string; order: number; input: string; expectedOutput: string }[];
  isAuthenticated: boolean;
  initialSubmissions: ProblemRecentSubmission[];
  contestSlug: string;
}) {
  const router = useRouter();
  const [language, setLanguage] = useState<Language>("CPP");
  const [codeByLang, setCodeByLang] = useState<Record<Language, string>>({
    CPP: STARTER_TEMPLATES.CPP,
    PYTHON: STARTER_TEMPLATES.PYTHON,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentSubs, setRecentSubs] = useState<ProblemRecentSubmission[]>(initialSubmissions);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      router.push(`/login?next=/contests/${encodeURIComponent(contestSlug)}/problems/${problemId}`);
      return;
    }

    const code = codeByLang[language];
    if (!code.trim()) {
      setError("Please enter source code before submitting.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problemId, language, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Submission failed.");
        return;
      }

      const newSub = data.submission;
      setRecentSubs((prev) => [
        {
          id: newSub.id,
          language: newSub.language,
          status: newSub.status,
          score: newSub.score,
          maxScore: newSub.maxScore,
          timeMs: newSub.timeMs,
          createdAt: newSub.createdAt,
        },
        ...prev,
      ]);
      router.push(`/submissions/${newSub.id}`);
    } catch {
      setError("Network error while submitting solution.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header strip */}
      <div className="border-b border-ink pb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs uppercase tracking-[0.12em] px-2 py-0.5 border border-ink bg-surface">
              Problem {problemCode}
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted tabular-nums">
              {timeLimitMs / 1000}s &middot; {memoryLimitMb} MB &middot; {maxScore} PTS
            </span>
          </div>
          <h1 className="font-serif text-4xl leading-tight tracking-[-0.015em] text-ink">
            {problemTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasPdf && (
            <a
              href={`/api/problems/${problemId}/pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="editorial-btn-secondary px-3 py-1.5 text-[11px]"
            >
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
              Open PDF
            </a>
          )}
          <Link
            href={`/contests/${contestSlug}/scoreboard`}
            className="editorial-btn-secondary px-3 py-1.5 text-[11px]"
          >
            Scoreboard
          </Link>
        </div>
      </div>

      {/* Main split workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: PDF Statement Viewer + Subtask Overview */}
        <div className="xl:col-span-7 space-y-5">
          <div className="border border-ink bg-white">
            <div className="border-b border-ink bg-surface px-4 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
                <FileText className="w-3.5 h-3.5" strokeWidth={1.5} />
                Problem Statement
              </div>
              {hasPdf && (
                <a
                  href={`/api/problems/${problemId}/pdf`}
                  download
                  className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted hover:text-ink underline underline-offset-4"
                >
                  Download PDF
                </a>
              )}
            </div>

            {hasPdf ? (
              <div className="w-full h-[680px] bg-paper">
                <iframe
                  src={`/api/problems/${problemId}/pdf#toolbar=1&navpanes=0`}
                  title={`${problemCode} - ${problemTitle} PDF Statement`}
                  className="w-full h-full border-0"
                />
              </div>
            ) : (
              <div className="p-8 space-y-4">
                <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
                  No PDF uploaded — Text summary
                </p>
                <div className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink">
                  {statementMd || "No problem statement has been provided yet."}
                </div>
              </div>
            )}
          </div>

          {hasPdf && statementMd && (
            <div className="border border-ink bg-white p-5 space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                Statement Notes
              </p>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{statementMd}</p>
            </div>
          )}

          {/* Subtasks & Samples summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-ink bg-white p-5 space-y-3">
              <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted border-b border-rule pb-2">
                Subtasks ({subtasks.length})
              </h2>
              {subtasks.length === 0 ? (
                <p className="font-mono text-xs text-muted">No subtasks configured.</p>
              ) : (
                <ul className="space-y-2">
                  {subtasks.map((st) => (
                    <li
                      key={st.id}
                      className="flex items-baseline justify-between gap-3 text-sm"
                    >
                      <span className="font-mono text-xs text-ink">
                        S{st.number}
                        {st.title ? ` — ${st.title}` : ""}
                      </span>
                      <span className="font-serif text-lg tabular-nums text-ink shrink-0">
                        {st.points} pts
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border border-ink bg-white p-5 space-y-3">
              <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted border-b border-rule pb-2">
                Sample Cases ({samples.length})
              </h2>
              {samples.length === 0 ? (
                <p className="font-mono text-xs text-muted">See PDF statement for samples.</p>
              ) : (
                <div className="space-y-3">
                  {samples.map((s) => (
                    <div key={s.id} className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="font-mono text-[10px] uppercase text-muted mb-1">
                          In #{s.order}
                        </div>
                        <pre className="border border-rule bg-paper p-2 font-mono text-[11px] overflow-x-auto max-h-24">
                          {s.input}
                        </pre>
                      </div>
                      <div>
                        <div className="font-mono text-[10px] uppercase text-muted mb-1">
                          Out #{s.order}
                        </div>
                        <pre className="border border-rule bg-paper p-2 font-mono text-[11px] overflow-x-auto max-h-24">
                          {s.expectedOutput}
                        </pre>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Code Editor + Submit + Recent Submissions */}
        <div className="xl:col-span-5 space-y-5 xl:sticky xl:top-20">
          <form onSubmit={handleSubmit} className="border border-ink bg-white">
            <div className="border-b border-ink bg-surface px-4 py-2.5 flex items-center justify-between gap-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
                Submit Solution
              </span>
              <select
                aria-label="Language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className="border border-ink bg-white px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-ink focus:outline-none"
              >
                <option value="CPP">C++17 (GCC)</option>
                <option value="PYTHON">Python 3</option>
              </select>
            </div>

            {error && (
              <div className="m-4 border border-failed-ink bg-failed text-failed-ink px-3 py-2 font-mono text-xs">
                {error}
              </div>
            )}

            <div className="p-0">
              <textarea
                aria-label="Source code"
                value={codeByLang[language]}
                onChange={(e) =>
                  setCodeByLang((prev) => ({ ...prev, [language]: e.target.value }))
                }
                spellCheck={false}
                rows={18}
                className="w-full bg-[#FCFBF8] px-4 py-3 font-mono text-[12.5px] leading-[1.55] text-ink border-0 focus:outline-none resize-y"
                placeholder="Paste your solution source code here..."
              />
            </div>

            <div className="border-t border-ink bg-surface px-4 py-3 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  setCodeByLang((prev) => ({
                    ...prev,
                    [language]: STARTER_TEMPLATES[language],
                  }))
                }
                className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted hover:text-ink underline underline-offset-4"
              >
                Reset template
              </button>
              <button type="submit" disabled={submitting} className="editorial-btn px-5 py-2">
                <Play className="w-3.5 h-3.5" strokeWidth={1.5} />
                {submitting
                  ? "Judging..."
                  : isAuthenticated
                  ? "Submit Solution"
                  : "Sign in to Submit"}
              </button>
            </div>
          </form>

          {/* Recent submissions for this problem */}
          <div className="border border-ink bg-white">
            <div className="border-b border-ink bg-surface px-4 py-2.5 flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
                Your Recent Submissions
              </span>
              <Link
                href="/submissions"
                className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted hover:text-ink underline underline-offset-4"
              >
                View all
              </Link>
            </div>
            {!isAuthenticated ? (
              <div className="p-4 font-mono text-xs text-muted">
                <Link href="/login" className="text-ink underline underline-offset-4">
                  Sign in
                </Link>{" "}
                to track your submission history.
              </div>
            ) : recentSubs.length === 0 ? (
              <div className="p-4 font-mono text-xs text-muted">
                No submissions for {problemCode} yet.
              </div>
            ) : (
              <div className="divide-y divide-rule">
                {recentSubs.slice(0, 6).map((sub) => (
                  <Link
                    key={sub.id}
                    href={`/submissions/${sub.id}`}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-paper transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <StatusBadge status={sub.status} compact />
                      <span className="font-mono text-[11px] text-muted uppercase">
                        {sub.language}
                      </span>
                      <span className="font-mono text-[11px] text-muted">
                        {formatRelativeTime(sub.createdAt)}
                      </span>
                    </div>
                    <span className="font-serif text-lg tabular-nums text-ink shrink-0">
                      {sub.score}
                      <span className="font-mono text-[10px] text-muted ml-0.5">
                        /{sub.maxScore}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
