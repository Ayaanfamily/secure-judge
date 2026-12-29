import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getContestPhase } from "@/lib/contest-utils";

export async function GET() {
  const session = await getSession();
  const isAdmin = session?.role === "ADMIN";

  const contests = await prisma.contest.findMany({
    where: isAdmin ? undefined : { isPublic: true },
    orderBy: [{ startTime: "desc" }],
    include: {
      problems: {
        orderBy: { order: "asc" },
        select: { id: true, code: true, title: true, maxScore: true },
      },
    },
  });

  const payload = contests.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    description: c.description,
    startTime: c.startTime,
    endTime: c.endTime,
    isPublic: c.isPublic,
    phase: getContestPhase(c.startTime, c.endTime),
    problemCount: c.problems.length,
    problems: c.problems,
  }));

  return NextResponse.json({ contests: payload });
}
