import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { ProblemWorkspace } from "@/components/ProblemWorkspace";
import type { Language, SubmissionStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ProblemDetailPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const session = await getSession();

  const problem = await prisma.problem.findUnique({
    where: { id },
    select: {
      id: true,
      code: true,
      title: true,
      timeLimitMs: true,
      memoryLimitMb: true,
      maxScore: true,
      pdfName: true,
      statementMd: true,
      contest: {
        select: { id: true, slug: true, title: true, isPublic: true },
      },
      subtasks: {
        orderBy: { number: "asc" },
        select: {
          id: true,
          number: true,
          title: true,
          points: true,
          testCases: {
            where: { isSample: true },
            orderBy: { order: "asc" },
            select: { id: true, order: true, input: true, expectedOutput: true },
          },
        },
      },
    },
  });

  if (
    !problem ||
    problem.contest.slug !== slug ||
    (!problem.contest.isPublic && session?.role !== "ADMIN")
  ) {
    notFound();
  }

  const samples = problem.subtasks
    .flatMap((st) => st.testCases)
    .sort((a, b) => a.order - b.order)
    .slice(0, 4);

  const recentSubs = session
    ? await prisma.submission.findMany({
        where: { userId: session.id, problemId: problem.id },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          language: true,
          status: true,
          score: true,
          maxScore: true,
          timeMs: true,
          createdAt: true,
        },
      })
    : [];

  const maxScore =
    problem.subtasks.reduce((sum, st) => sum + st.points, 0) || problem.maxScore;

  return (
    <div className="space-y-6">
      <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
        <Link href="/contests" className="hover:text-ink hover:underline">
          Contests
        </Link>
        <span className="mx-2">/</span>
        <Link href={`/contests/${problem.contest.slug}`} className="hover:text-ink hover:underline">
          {problem.contest.slug}
        </Link>
        <span className="mx-2">/</span>
        <span className="text-ink">{problem.code}</span>
      </div>

      <ProblemWorkspace
        problemId={problem.id}
        problemCode={problem.code}
        problemTitle={problem.title}
        hasPdf={Boolean(problem.pdfName)}
        statementMd={problem.statementMd || ""}
        timeLimitMs={problem.timeLimitMs}
        memoryLimitMb={problem.memoryLimitMb}
        maxScore={maxScore}
        subtasks={problem.subtasks.map((s) => ({
          id: s.id,
          number: s.number,
          title: s.title,
          points: s.points,
        }))}
        samples={samples}
        isAuthenticated={Boolean(session)}
        initialSubmissions={recentSubs.map((s) => ({
          id: s.id,
          language: s.language as Language,
          status: s.status as SubmissionStatus,
          score: s.score,
          maxScore: s.maxScore,
          timeMs: s.timeMs,
          createdAt: s.createdAt.toISOString(),
        }))}
        contestSlug={problem.contest.slug}
      />
    </div>
  );
}
