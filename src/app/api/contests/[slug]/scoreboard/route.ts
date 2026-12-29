import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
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
    return NextResponse.json({ error: "Contest not found." }, { status: 404 });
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
      user: { select: { id: true, username: true, role: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  const byUser = new Map<
    string,
    { username: string; subs: typeof submissions; lastSubmitAt: Date }
  >();

  for (const sub of submissions) {
    const entry = byUser.get(sub.userId);
    if (!entry) {
      byUser.set(sub.userId, {
        username: sub.user.username,
        subs: [sub],
        lastSubmitAt: sub.createdAt,
      });
    } else {
      entry.subs.push(sub);
      if (sub.createdAt > entry.lastSubmitAt) {
        entry.lastSubmitAt = sub.createdAt;
      }
    }
  }

  const rows = Array.from(byUser.entries()).map(([userId, data]) => {
    const scores: Record<string, { score: number; maxScore: number; count: number }> = {};
    let total = 0;

    for (const p of contest.problems) {
      const computed = computeUserProblemScore(p.id, p.subtasks, data.subs);
      scores[p.id] = {
        score: computed.totalScore,
        maxScore: computed.maxScore || p.maxScore,
        count: computed.submissionCount,
      };
      total += computed.totalScore;
    }

    return {
      userId,
      username: data.username,
      total,
      scores,
      lastSubmitAt: data.lastSubmitAt,
    };
  });

  rows.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    return a.lastSubmitAt.getTime() - b.lastSubmitAt.getTime();
  });

  const ranked: Array<(typeof rows)[number] & { rank: number }> = [];
  rows.forEach((row, idx) => {
    const rank = idx > 0 && rows[idx - 1].total === row.total ? ranked[idx - 1].rank : idx + 1;
    ranked.push({ ...row, rank });
  });

  return NextResponse.json({
    contest: {
      id: contest.id,
      slug: contest.slug,
      title: contest.title,
      problems: contest.problems.map((p) => ({
        id: p.id,
        code: p.code,
        title: p.title,
        maxScore: p.subtasks.reduce((s, st) => s + st.points, 0) || p.maxScore,
      })),
    },
    rows: ranked,
  });
}
