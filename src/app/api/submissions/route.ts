import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { judgeSubmission } from "@/lib/judge";

export const maxDuration = 60;

const submitSchema = z.object({
  problemId: z.string().min(1),
  language: z.enum(["CPP", "PYTHON"]),
  code: z.string().min(1, "Source code cannot be empty.").max(100000, "Source code is too large."),
});

export async function GET(req: Request) {
  const session = await getSession();
  const { searchParams } = new URL(req.url);
  const scope = searchParams.get("scope") || "mine";
  const problemId = searchParams.get("problemId");

  const where: Record<string, unknown> = {};
  if (problemId) where.problemId = problemId;

  if (scope === "public") {
    where.isPublic = true;
  } else if (scope === "all" && session?.role === "ADMIN") {
    // admin sees all
  } else {
    if (!session) {
      return NextResponse.json({ error: "Sign in to view your submissions." }, { status: 401 });
    }
    where.userId = session.id;
  }

  const submissions = await prisma.submission.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      language: true,
      status: true,
      score: true,
      maxScore: true,
      timeMs: true,
      memoryKb: true,
      isPublic: true,
      createdAt: true,
      user: { select: { id: true, username: true } },
      problem: {
        select: {
          id: true,
          code: true,
          title: true,
          contest: { select: { slug: true, title: true } },
        },
      },
    },
  });

  return NextResponse.json({ submissions });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Please sign in to submit a solution." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid submission payload." },
        { status: 400 }
      );
    }

    const problem = await prisma.problem.findUnique({
      where: { id: parsed.data.problemId },
      include: {
        contest: { select: { isPublic: true, startTime: true } },
        subtasks: { select: { points: true } },
      },
    });

    if (!problem || (!problem.contest.isPublic && session.role !== "ADMIN")) {
      return NextResponse.json({ error: "Problem not found." }, { status: 404 });
    }

    if (session.role !== "ADMIN" && new Date() < problem.contest.startTime) {
      return NextResponse.json(
        { error: "This contest has not started yet." },
        { status: 403 }
      );
    }

    const maxScore =
      problem.subtasks.reduce((sum, st) => sum + st.points, 0) || problem.maxScore;

    const created = await prisma.submission.create({
      data: {
        userId: session.id,
        problemId: problem.id,
        language: parsed.data.language,
        code: parsed.data.code,
        status: "PENDING",
        score: 0,
        maxScore,
        isPublic: false,
      },
    });

    const judged = await judgeSubmission(created.id);

    return NextResponse.json({ submission: judged }, { status: 201 });
  } catch (err) {
    console.error("Submit error:", err);
    return NextResponse.json({ error: "Failed to process submission." }, { status: 500 });
  }
}
