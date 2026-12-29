import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ensureAdmin } from "@/lib/admin-guard";

const updateContestSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().max(2000).optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  isPublic: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const body = await req.json();
  const parsed = updateContestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid contest update." }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) data.title = parsed.data.title;
  if (parsed.data.description !== undefined) data.description = parsed.data.description;
  if (parsed.data.isPublic !== undefined) data.isPublic = parsed.data.isPublic;
  if (parsed.data.startTime) data.startTime = new Date(parsed.data.startTime);
  if (parsed.data.endTime) data.endTime = new Date(parsed.data.endTime);

  const contest = await prisma.contest.update({ where: { id }, data });
  return NextResponse.json({ contest });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  await prisma.contest.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
