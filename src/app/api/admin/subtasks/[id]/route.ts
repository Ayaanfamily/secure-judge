import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ensureAdmin } from "@/lib/admin-guard";

const updateSubtaskSchema = z.object({
  title: z.string().trim().max(120).optional(),
  points: z.number().int().min(1).max(1000).optional(),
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

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const body = await req.json();
  const parsed = updateSubtaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid subtask update." }, { status: 400 });
  }

  const subtask = await prisma.subtask.update({
    where: { id },
    data: parsed.data,
  });

  await recalcProblemMaxScore(subtask.problemId);
  return NextResponse.json({ subtask });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const existing = await prisma.subtask.delete({
    where: { id },
    select: { problemId: true },
  });
  await recalcProblemMaxScore(existing.problemId);
  return NextResponse.json({ ok: true });
}
