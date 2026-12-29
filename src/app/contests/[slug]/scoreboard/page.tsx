import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { computeUserProblemScore } from "@/lib/scoring";
import { formatRelativeTime } from "@/lib/contest-utils";

export const dynamic = "force-dynamic";

export default async function ScoreboardPage({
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
          maxScore: true,
          subtasks: {
            orderBy: { number: "asc" },
            select: { id: true, number: true, title: true, points: true },
          },
        },
      },
    },
  });

  if (!contest || (!contest.isPublic && session?.role !== "ADMIN")) {
    notFound();
  }

  const problemIds = contest.problems.map((p) => p.id);
  const submissions = await prisma.submission.findMany({
    where: { problemId: { in: problemIds } },
    select: {
      userId: true,
      problemId: true,
      score: true,
      createdAt: true,
      subtaskResults: true,
      user: { select: { id: true, username: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  const byUser = new Map<
    string,
    { username: string; subs: typeof submissions; lastSubmitAt: Date }
  >();

  for (const sub of submissions) {
    const existing = byUser.get(sub.userId);
    if (!existing) {
      byUser.set(sub.userId, {
        username: sub.user.username,
        subs: [sub],
        lastSubmitAt: sub.createdAt,
      });
    } else {
      existing.subs.push(sub);
      if (sub.createdAt > existing.lastSubmitAt) existing.lastSubmitAt = sub.createdAt;
    }
  }

  const rows = Array.from(byUser.entries())
    .map(([userId, entry]) => {
      const scores: Record<string, { score: number; maxScore: number; count: number }> = {};
      let total = 0;
      for (const p of contest.problems) {
        const computed = computeUserProblemScore(p.id, p.subtasks, entry.subs);
        scores[p.id] = {
          score: computed.totalScore,
          maxScore: computed.maxScore || p.maxScore,
          count: computed.submissionCount,
        };
        total += computed.totalScore;
      }
      return {
        userId,
        username: entry.username,
        total,
        scores,
        lastSubmitAt: entry.lastSubmitAt,
      };
    })
    .sort((a, b) =>
      b.total !== a.total
        ? b.total - a.total
        : a.lastSubmitAt.getTime() - b.lastSubmitAt.getTime()
    );

  const ranked: Array<(typeof rows)[number] & { rank: number }> = [];
  rows.forEach((row, idx) => {
    const rank = idx > 0 && rows[idx - 1].total === row.total ? ranked[idx - 1].rank : idx + 1;
    ranked.push({ ...row, rank });
  });

  const maxContestTotal = contest.problems.reduce(
    (sum, p) => sum + (p.subtasks.reduce((s, st) => s + st.points, 0) || p.maxScore),
    0
  );

  return (
    <div className="space-y-8">
      <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
        <Link href="/contests" className="hover:text-ink hover:underline">
          Contests
        </Link>
        <span className="mx-2">/</span>
        <Link href={`/contests/${contest.slug}`} className="hover:text-ink hover:underline">
          {contest.slug}
        </Link>
        <span className="mx-2">/</span>
        <span className="text-ink">Scoreboard</span>
      </div>

      <div className="border-b border-ink pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted mb-2">
            IOI Standings &middot; Max Per Subtask
          </p>
          <h1 className="font-serif text-4xl md:text-5xl leading-none text-ink">
            {contest.title}
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <Link href={`/contests/${contest.slug}`} className="editorial-btn-secondary">
            &larr; Problems
          </Link>
          <Link href={`/contests/${contest.slug}/score`} className="editorial-btn">
            My Score
          </Link>
        </div>
      </div>

      <div className="border border-ink bg-white overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-ink bg-surface font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              <th className="py-3 px-4 w-16 text-center">#</th>
              <th className="py-3 px-4">Contestant</th>
              {contest.problems.map((p) => (
                <th key={p.id} className="py-3 px-4 text-center min-w-[90px]">
                  <Link
                    href={`/contests/${contest.slug}/problems/${p.id}`}
                    className="text-ink hover:underline"
                    title={p.title}
                  >
                    {p.code}
                  </Link>
                </th>
              ))}
              <th className="py-3 px-4 text-right w-28">
                Total ({maxContestTotal})
              </th>
              <th className="py-3 px-4 text-right hidden md:table-cell w-28">
                Updated
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {ranked.length === 0 ? (
              <tr>
                <td
                  colSpan={4 + contest.problems.length}
                  className="py-12 px-4 text-center font-mono text-xs text-muted uppercase tracking-[0.08em]"
                >
                  No submissions recorded yet.
                </td>
              </tr>
            ) : (
              ranked.map((row) => {
                const isSelf = session?.id === row.userId;
                return (
                  <tr
                    key={row.userId}
                    className={isSelf ? "bg-surface/60" : "hover:bg-paper transition-colors"}
                  >
                    <td className="py-4 px-4 text-center font-mono text-sm tabular-nums text-ink">
                      {row.rank}
                    </td>
                    <td className="py-4 px-4 font-mono text-sm font-medium text-ink">
                      {row.username}
                      {isSelf && (
                        <span className="ml-2 text-[10px] uppercase px-1.5 py-0.5 border border-ink bg-paper">
                          YOU
                        </span>
                      )}
                    </td>
                    {contest.problems.map((p) => {
                      const cell = row.scores[p.id];
                      const full = cell && cell.maxScore > 0 && cell.score === cell.maxScore;
                      const partial = cell && cell.score > 0 && cell.score < cell.maxScore;
                      return (
                        <td
                          key={p.id}
                          className={`py-4 px-4 text-center font-mono text-sm tabular-nums border-l border-rule ${
                            full
                              ? "bg-accepted text-ink font-semibold"
                              : partial
                              ? "bg-partial text-partial-ink font-medium"
                              : "text-muted"
                          }`}
                        >
                          {cell && cell.count > 0 ? cell.score : "—"}
                        </td>
                      );
                    })}
                    <td className="py-4 px-4 text-right font-serif text-2xl tabular-nums text-ink border-l border-ink">
                      {row.total}
                    </td>
                    <td className="py-4 px-4 text-right hidden md:table-cell font-mono text-[11px] text-muted">
                      {formatRelativeTime(row.lastSubmitAt)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
