import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getContestPhase } from "@/lib/contest-utils";
import { computeUserProblemScore } from "@/lib/scoring";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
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

  if (!contest || (!contest.isPublic && session?.role !== "ADMIN")) {
    return NextResponse.json({ error: "Contest not found." }, { status: 404 });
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

  const problems = contest.problems.map((p) => {
    const computed = computeUserProblemScore(p.id, p.subtasks, userSubs);
    return {
      id: p.id,
      code: p.code,
      title: p.title,
      order: p.order,
      timeLimitMs: p.timeLimitMs,
      memoryLimitMb: p.memoryLimitMb,
      maxScore: computed.maxScore || p.maxScore,
      hasPdf: Boolean(p.pdfName),
      subtasks: p.subtasks,
      userScore: session ? computed.totalScore : null,
      userSubmissions: session ? computed.submissionCount : 0,
    };
  });

  return NextResponse.json({
    contest: {
      id: contest.id,
      slug: contest.slug,
      title: contest.title,
      description: contest.description,
      startTime: contest.startTime,
      endTime: contest.endTime,
      isPublic: contest.isPublic,
      phase: getContestPhase(contest.startTime, contest.endTime),
      problems,
    },
  });
}
