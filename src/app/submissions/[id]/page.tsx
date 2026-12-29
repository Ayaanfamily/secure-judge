import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import {
  formatDateTime,
  languageLabel,
  parseSubtaskResults,
} from "@/lib/contest-utils";
import { StatusBadge } from "@/components/StatusBadge";
import { SubmissionDetailActions } from "@/components/SubmissionDetailActions";
import type { SubmissionStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function SubmissionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();

  const submission = await prisma.submission.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, username: true } },
      problem: {
        select: {
          id: true,
          code: true,
          title: true,
          timeLimitMs: true,
          memoryLimitMb: true,
          contest: { select: { id: true, slug: true, title: true } },
        },
      },
    },
  });

  if (!submission) {
    notFound();
  }

  const isOwner = Boolean(session && session.id === submission.userId);
  const isAdmin = session?.role === "ADMIN";
  const canView = submission.isPublic || isOwner || isAdmin;

  if (!canView) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center border border-ink bg-white p-10 space-y-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
          Access Restricted
        </p>
        <h1 className="font-serif text-3xl text-ink">Private Submission</h1>
        <p className="text-sm text-muted leading-relaxed">
          This submission is marked private by its author. Only the author and administrators may inspect its verdict and source code.
        </p>
        <div className="pt-2">
          <Link href="/submissions?scope=public" className="editorial-btn-secondary">
            View Public Submissions
          </Link>
        </div>
      </div>
    );
  }

  const subtaskResults = parseSubtaskResults(submission.subtaskResults);
  const lines = submission.code.replace(/\r\n/g, "\n").split("\n");
  const isFullScore =
    submission.maxScore > 0 && submission.score === submission.maxScore;

  return (
    <div className="space-y-8">
      <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
        <Link href="/submissions" className="hover:text-ink hover:underline">
          Submissions
        </Link>
        <span className="mx-2">/</span>
        <span className="text-ink">#{submission.id.slice(-7)}</span>
      </div>

      {/* Hero Verdict Header */}
      <div className="border border-ink bg-white">
        <div className="p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge status={submission.status as SubmissionStatus} />
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] px-2 py-0.5 border border-ink bg-paper text-ink">
                {submission.isPublic ? "PUBLIC" : "PRIVATE"}
              </span>
              <span className="font-mono text-[11px] tracking-[0.04em] text-muted">
                <span className="uppercase tracking-[0.1em]">ID:</span> {submission.id}
              </span>
            </div>

            <h1 className="font-serif text-3xl md:text-4xl leading-tight text-ink">
              <Link
                href={`/contests/${submission.problem.contest.slug}/problems/${submission.problem.id}`}
                className="hover:underline underline-offset-4"
              >
                {submission.problem.code} &mdash; {submission.problem.title}
              </Link>
            </h1>

            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
              Contest:{" "}
              <Link
                href={`/contests/${submission.problem.contest.slug}`}
                className="text-ink underline underline-offset-4"
              >
                {submission.problem.contest.title}
              </Link>
            </p>
          </div>

          <div
            className={`border border-ink px-7 py-5 text-right shrink-0 ${
              isFullScore ? "bg-accepted text-ink" : "bg-paper text-ink"
            }`}
          >
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] opacity-80">
              Final Score
            </div>
            <div className="font-serif text-6xl leading-none tabular-nums mt-1">
              {submission.score}
              <span className="font-mono text-base ml-1 opacity-80">
                /{submission.maxScore}
              </span>
            </div>
          </div>
        </div>

        {/* Metadata bar */}
        <div className="border-t border-ink bg-surface grid grid-cols-2 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-rule">
          <div className="px-5 py-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Author
            </div>
            <div className="font-mono text-sm text-ink mt-0.5">{submission.user.username}</div>
          </div>
          <div className="px-5 py-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Language
            </div>
            <div className="font-mono text-sm text-ink mt-0.5">
              {languageLabel(submission.language)}
            </div>
          </div>
          <div className="px-5 py-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Max Time
            </div>
            <div className="font-mono text-sm text-ink tabular-nums mt-0.5">
              {submission.timeMs !== null ? `${submission.timeMs} ms` : "—"}
            </div>
          </div>
          <div className="px-5 py-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Visibility
            </div>
            <div className="font-mono text-sm text-ink mt-0.5">
              {submission.isPublic ? "Public" : "Private"}
            </div>
          </div>
          <div className="px-5 py-3.5 col-span-2 md:col-span-1">
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Submitted
            </div>
            <div className="font-mono text-xs text-ink mt-1">
              {formatDateTime(submission.createdAt)}
            </div>
          </div>
        </div>

        {/* Actions bar */}
        <div className="border-t border-ink px-5 py-3.5 bg-paper">
          <SubmissionDetailActions
            submissionId={submission.id}
            initialIsPublic={submission.isPublic}
            canTogglePublic={isOwner || isAdmin}
            isAdmin={isAdmin}
            code={submission.code}
          />
        </div>
      </div>

      {/* Compile / System Log */}
      {submission.compileLog && (
        <section className="border border-failed-ink bg-failed p-5 space-y-2">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-failed-ink font-semibold">
            {submission.status === "CE" ? "Compiler Output" : "Judge Log"}
          </h2>
          <pre className="font-mono text-xs text-ink bg-white border border-ink p-4 overflow-x-auto whitespace-pre-wrap">
            {submission.compileLog}
          </pre>
        </section>
      )}

      {/* Subtask Breakdown Cards */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl text-ink">Subtask Breakdown</h2>
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
            {subtaskResults.length} SUBTASKS EVALUATED
          </span>
        </div>

        {subtaskResults.length === 0 ? (
          <div className="border border-ink bg-white p-6 font-mono text-xs text-muted uppercase">
            No subtask breakdown recorded for this submission.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {subtaskResults.map((st) => {
              const full = st.points > 0 && st.earned === st.points;
              return (
                <div
                  key={st.subtaskId || st.number}
                  className={`border border-ink p-5 flex flex-col justify-between gap-4 ${
                    full ? "bg-accepted text-ink" : "bg-white text-ink"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-mono text-[11px] uppercase tracking-[0.12em] font-semibold">
                        Subtask {st.number}
                      </span>
                      <span
                        className={`font-mono text-[10px] uppercase tracking-[0.1em] px-2 py-0.5 border ${
                          full
                            ? "border-ink bg-paper text-ink font-semibold"
                            : "border-failed-ink bg-failed text-failed-ink"
                        }`}
                      >
                        {st.status}
                      </span>
                    </div>

                    <div className="font-serif text-5xl leading-none tabular-nums">
                      {st.earned}
                      <span className="font-mono text-sm ml-1 opacity-80">
                        /{st.points}
                      </span>
                    </div>

                    {st.title && (
                      <p className="font-mono text-[11px] mt-2 leading-snug opacity-90">
                        {st.title}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2 pt-3 border-t border-ink/30">
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.1em]">
                      <span>Cases: {st.cases?.length ?? 0}</span>
                      <span className="tabular-nums">
                        {st.timeMs !== null ? `${st.timeMs} ms max` : "—"}
                      </span>
                    </div>

                    {st.cases && st.cases.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {st.cases.map((tc) => (
                          <span
                            key={tc.caseId || tc.order}
                            title={`Case ${tc.order}: ${tc.status}${tc.timeMs !== null ? ` (${tc.timeMs}ms)` : ""}${tc.message ? ` — ${tc.message}` : ""}`}
                            className={`font-mono text-[10px] px-2 py-0.5 border ${
                              tc.status === "AC"
                                ? full
                                  ? "border-ink bg-paper text-ink"
                                  : "border-ink bg-accepted text-ink"
                                : "border-failed-ink bg-failed text-failed-ink"
                            }`}
                          >
                            #{tc.order} {tc.status === "SYSTEM_ERROR" ? "ERR" : tc.status}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Source Code Viewer */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl text-ink">Source Code</h2>
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
            {lines.length} LINES &middot; {languageLabel(submission.language)}
          </span>
        </div>

        <div className="border border-ink bg-white overflow-x-auto">
          <table className="w-full border-collapse font-mono text-[12.5px] leading-[1.6]">
            <tbody>
              {lines.map((line, idx) => (
                <tr key={idx} className="hover:bg-paper">
                  <td className="select-none w-12 text-right pr-3 pl-2 py-0 text-muted border-r border-rule bg-surface align-top tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="pl-4 pr-4 py-0 whitespace-pre text-ink">
                    {line === "" ? " " : line}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
