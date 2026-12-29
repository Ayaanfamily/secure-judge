import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const patchSchema = z.object({
  isPublic: z.boolean(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSession();

  const submission = await prisma.submission.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, username: true, role: true } },
      problem: {
        select: {
          id: true,
          code: true,
          title: true,
          timeLimitMs: true,
          memoryLimitMb: true,
          maxScore: true,
          contest: { select: { id: true, slug: true, title: true } },
        },
      },
    },
  });

  if (!submission) {
    return NextResponse.json({ error: "Submission not found." }, { status: 404 });
  }

  const canView =
    submission.isPublic ||
    session?.role === "ADMIN" ||
    (session && session.id === submission.userId);

  if (!canView) {
    return NextResponse.json({ error: "This submission is private." }, { status: 403 });
  }

  return NextResponse.json({ submission });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const existing = await prisma.submission.findUnique({
    where: { id },
    select: { id: true, userId: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Submission not found." }, { status: 404 });
  }

  if (existing.userId !== session.id && session.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const updated = await prisma.submission.update({
    where: { id },
    data: { isPublic: parsed.data.isPublic },
    select: { id: true, isPublic: true },
  });

  return NextResponse.json({ submission: updated });
}
