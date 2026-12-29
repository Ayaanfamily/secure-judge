import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ensureAdmin } from "@/lib/admin-guard";

const createSubtaskSchema = z.object({
  number: z.number().int().min(1).max(50).optional(),
  title: z.string().trim().max(120).optional().default(""),
  points: z.number().int().min(1).max(1000),
});

async function recalcProblemMaxScore(problemId: string) {
  const agg = await prisma.subtask.aggregate({
    where: { problemId },
    _sum: { points: true },
  });
  await prisma.problem.update({
    where: { id: problemId },
    data: { maxScore: agg._sum.points ?? 0 },
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  const { id: problemId } = await params;
  const body = await req.json();
  const parsed = createSubtaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid subtask." },
      { status: 400 }
    );
  }

  let number = parsed.data.number;
  if (!number) {
    const last = await prisma.subtask.findFirst({
      where: { problemId },
      orderBy: { number: "desc" },
      select: { number: true },
    });
    number = (last?.number ?? 0) + 1;
  }

  const subtask = await prisma.subtask.create({
    data: {
      problemId,
      number,
      title: parsed.data.title,
      points: parsed.data.points,
    },
    include: { testCases: true },
  });

  await recalcProblemMaxScore(problemId);
  return NextResponse.json({ subtask }, { status: 201 });
}
