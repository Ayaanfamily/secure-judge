import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { canAccessContest } from "@/lib/contest-access";
import { formatDateTime } from "@/lib/contest-utils";
import { computeUserProblemScore } from "@/lib/scoring";
import { CountdownBadge } from "@/components/CountdownBadge";

export const dynamic = "force-dynamic";

export default async function ContestDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await getSession();

  const contest = await prisma.contest.findUnique({
    where: { slug },
    include: {
      problems: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          code: true,
          title: true,
          order: true,
          timeLimitMs: true,
          memoryLimitMb: true,
          maxScore: true,
          pdfName: true,
          subtasks: {
            orderBy: { number: "asc" },
            select: { id: true, number: true, title: true, points: true },
          },
        },
      },
    },
  });

  if (!contest || !(await canAccessContest(contest.id, session?.id, session?.role))) {
    notFound();
  }

  const userSubs = session
    ? await prisma.submission.findMany({
        where: {
          userId: session.id,
          problemId: { in: contest.problems.map((p) => p.id) },
        },
        select: {
          userId: true,
          problemId: true,
          score: true,
          createdAt: true,
          subtaskResults: true,
        },
      })
    : [];

  let totalUserScore = 0;
  let totalMaxScore = 0;

  const problemRows = contest.problems.map((p) => {
    const computed = computeUserProblemScore(p.id, p.subtasks, userSubs);
    const maxPts = computed.maxScore || p.maxScore;
    totalUserScore += computed.totalScore;
    totalMaxScore += maxPts;
    return { ...p, maxPts, userScore: computed.totalScore, subCount: computed.submissionCount };
  });

  return (
    <div className="space-y-8">
      <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
        <Link href="/contests" className="hover:text-ink underline-offset-4 hover:underline">
          Contests
        </Link>
        <span className="mx-2">/</span>
        <span className="text-ink">{contest.slug}</span>
      </div>

      <div className="border-b border-ink pb-8 flex flex-col lg:flex-row lg:items-start justify-between gap-6">
        <div className="space-y-3 max-w-3xl">
          <h1 className="font-serif text-4xl md:text-5xl leading-[1.08] tracking-[-0.02em] text-ink">
            {contest.title}
          </h1>
          {contest.description && (
            <p className="text-[15px] text-muted leading-relaxed">{contest.description}</p>
          )}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-[11px] uppercase tracking-[0.08em] text-muted pt-1">
            <span>START: {formatDateTime(contest.startTime)}</span>
            <span>END: {formatDateTime(contest.endTime)}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 pt-3">
            <Link href={`/contests/${contest.slug}/score`} className="editorial-btn-secondary">
              My Score ({session ? `${totalUserScore}/${totalMaxScore}` : "Sign in"})
            </Link>
            <Link href={`/contests/${contest.slug}/scoreboard`} className="editorial-btn-secondary">
              Scoreboard
            </Link>
          </div>
        </div>

        <CountdownBadge
          startTime={contest.startTime.toISOString()}
          endTime={contest.endTime.toISOString()}
          variant="panel"
        />
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl text-ink">Problems</h2>
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
            {problemRows.length} TASKS &middot; {totalMaxScore} PTS TOTAL
          </span>
        </div>

        {problemRows.length === 0 ? (
          <div className="border border-ink bg-white p-10 text-center font-mono text-xs text-muted uppercase tracking-[0.08em]">
            No problems have been added to this contest yet.
          </div>
        ) : (
          <div className="border border-ink bg-white overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-ink bg-surface font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                  <th className="py-3 px-4 w-20">Code</th>
                  <th className="py-3 px-4">Problem Title</th>
                  <th className="py-3 px-4 hidden md:table-cell">Limits</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Subtasks</th>
                  <th className="py-3 px-4 text-right w-32">Score</th>
                  <th className="py-3 px-4 text-right w-32">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {problemRows.map((p) => {
                  const isFull = session && p.maxPts > 0 && p.userScore === p.maxPts;
                  const isPartial = session && p.userScore > 0 && p.userScore < p.maxPts;
                  return (
                    <tr key={p.id} className="hover:bg-paper transition-colors">
                      <td className="py-4 px-4 font-mono text-sm font-semibold text-ink">
                        {p.code}
                      </td>
                      <td className="py-4 px-4">
                        <Link
                          href={`/contests/${contest.slug}/problems/${p.id}`}
                          className="font-serif text-xl text-ink hover:underline underline-offset-4"
                        >
                          {p.title}
                        </Link>
                        {p.pdfName && (
                          <span className="ml-2.5 font-mono text-[10px] uppercase tracking-[0.08em] px-1.5 py-0.5 border border-rule text-muted">
                            PDF
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 hidden md:table-cell font-mono text-xs text-muted tabular-nums">
                        {p.timeLimitMs / 1000}s / {p.memoryLimitMb}MB
                      </td>
                      <td className="py-4 px-4 hidden sm:table-cell font-mono text-xs text-muted">
                        {p.subtasks.length} ({p.maxPts} pts)
                      </td>
                      <td className="py-4 px-4 text-right">
                        {session ? (
                          <span
                            className={`inline-block font-serif text-xl tabular-nums px-2.5 py-0.5 border ${
                              isFull
                                ? "border-ink bg-accepted text-ink font-medium"
                                : isPartial
                                ? "border-ink bg-partial text-partial-ink"
                                : "border-transparent text-muted"
                            }`}
                          >
                            {p.userScore}
                            <span className="font-mono text-[11px] ml-0.5">/{p.maxPts}</span>
                          </span>
                        ) : (
                          <span className="font-mono text-xs text-muted">&mdash;</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right">
                        <Link
                          href={`/contests/${contest.slug}/problems/${p.id}`}
                          className="editorial-btn-secondary px-3 py-1.5 text-[11px]"
                        >
                          Open &rarr;
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
