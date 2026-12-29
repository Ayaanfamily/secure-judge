import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { computeUserProblemScore } from "@/lib/scoring";

export const dynamic = "force-dynamic";

export default async function ContestScorePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await getSession();
  if (!session) {
    redirect(`/login?next=/contests/${encodeURIComponent(slug)}/score`);
  }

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

  if (!contest || (!contest.isPublic && session.role !== "ADMIN")) {
    notFound();
  }

  const submissions = await prisma.submission.findMany({
    where: {
      userId: session.id,
      problemId: { in: contest.problems.map((p) => p.id) },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      userId: true,
      problemId: true,
      score: true,
      status: true,
      createdAt: true,
      subtaskResults: true,
    },
  });

  const breakdowns = contest.problems.map((p) => ({
    problem: p,
    computed: computeUserProblemScore(p.id, p.subtasks, submissions),
  }));

  const grandTotal = breakdowns.reduce((s, b) => s + b.computed.totalScore, 0);
  const grandMax = breakdowns.reduce(
    (s, b) => s + (b.computed.maxScore || b.problem.maxScore),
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
        <span className="text-ink">My Score</span>
      </div>

      <div className="border-b border-ink pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted mb-2">
            Personal IOI Breakdown &middot; {session.username}
          </p>
          <h1 className="font-serif text-4xl md:text-5xl leading-none text-ink">
            {contest.title}
          </h1>
        </div>
        <div className="border border-ink bg-white px-6 py-4 text-right">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
            Total Score
          </div>
          <div className="font-serif text-5xl leading-none tabular-nums text-ink mt-1">
            {grandTotal}
            <span className="font-mono text-sm text-muted ml-1">/{grandMax}</span>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        {breakdowns.map(({ problem, computed }) => {
          const maxPts = computed.maxScore || problem.maxScore;
          const full = maxPts > 0 && computed.totalScore === maxPts;
          return (
            <div key={problem.id} className="border border-ink bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-rule pb-4">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-xs uppercase tracking-[0.12em] px-2 py-0.5 border border-ink bg-surface">
                    {problem.code}
                  </span>
                  <Link
                    href={`/contests/${contest.slug}/problems/${problem.id}`}
                    className="font-serif text-2xl text-ink hover:underline underline-offset-4"
                  >
                    {problem.title}
                  </Link>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                    {computed.submissionCount} SUBMISSIONS
                  </span>
                  <span
                    className={`font-serif text-3xl tabular-nums px-3 py-0.5 border border-ink ${
                      full ? "bg-accepted text-ink" : "bg-paper text-ink"
                    }`}
                  >
                    {computed.totalScore}
                    <span className="font-mono text-xs ml-1">/{maxPts}</span>
                  </span>
                </div>
              </div>

              {problem.subtasks.length === 0 ? (
                <p className="font-mono text-xs text-muted uppercase">No subtasks defined.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {problem.subtasks.map((st) => {
                    const earned = computed.subtaskBest[st.id] ?? 0;
                    const isSubtaskFull = st.points > 0 && earned === st.points;
                    return (
                      <div
                        key={st.id}
                        className={`border border-ink p-4 ${
                          isSubtaskFull ? "bg-accepted text-ink" : "bg-paper text-ink"
                        }`}
                      >
                        <div className="font-mono text-[10px] uppercase tracking-[0.12em] opacity-80">
                          Subtask {st.number}
                        </div>
                        <div className="font-serif text-3xl tabular-nums leading-tight mt-1">
                          {earned}
                          <span className="font-mono text-xs ml-1">/{st.points}</span>
                        </div>
                        {st.title && (
                          <div className="font-mono text-[11px] mt-2 leading-snug opacity-90">
                            {st.title}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
