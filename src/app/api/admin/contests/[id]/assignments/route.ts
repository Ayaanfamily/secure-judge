import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ensureAdmin } from "@/lib/admin-guard";

const assignSchema = z.object({ userIds: z.array(z.string().min(1)).min(1) });
const unassignSchema = z.object({ userId: z.string().min(1) });

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;
  const { id: contestId } = await params;
  const [assignments, contestants] = await Promise.all([
    prisma.contestAssignment.findMany({
      where: { contestId },
      include: { user: { select: { id: true, username: true, email: true, role: true } } },
      orderBy: { assignedAt: "desc" },
    }),
    prisma.user.findMany({
      where: { role: "CONTESTANT" },
      select: { id: true, username: true, email: true },
      orderBy: { username: "asc" },
    }),
  ]);
  return NextResponse.json({ assignments, contestants });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;
  const { id: contestId } = await params;
  const parsed = assignSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid userIds." }, { status: 400 });
  await prisma.contestAssignment.createMany({
    data: parsed.data.userIds.map((userId) => ({ contestId, userId })),
    skipDuplicates: true,
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;
  const { id: contestId } = await params;
  const parsed = unassignSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid userId." }, { status: 400 });
  await prisma.contestAssignment.deleteMany({ where: { contestId, userId: parsed.data.userId } });
  return NextResponse.json({ ok: true });
}
