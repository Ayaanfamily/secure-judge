import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureAdmin } from "@/lib/admin-guard";
import { getRunnerMode } from "@/lib/runner";

export async function GET() {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  const [users, contests, problems, submissions, accepted] = await Promise.all([
    prisma.user.count(),
    prisma.contest.count(),
    prisma.problem.count(),
    prisma.submission.count(),
    prisma.submission.count({ where: { status: "AC" } }),
  ]);

  return NextResponse.json({
    stats: {
      users,
      contests,
      problems,
      submissions,
      accepted,
      runnerMode: getRunnerMode(),
    },
  });
}
