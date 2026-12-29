import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ensureAdmin } from "@/lib/admin-guard";
import { slugify } from "@/lib/contest-utils";

const createContestSchema = z.object({
  title: z.string().trim().min(2).max(120),
  slug: z.string().trim().optional(),
  description: z.string().max(2000).optional().default(""),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
  isPublic: z.boolean().optional().default(true),
});

export async function GET() {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  const contests = await prisma.contest.findMany({
    orderBy: { startTime: "desc" },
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
          _count: { select: { subtasks: true, submissions: true } },
        },
      },
    },
  });

  return NextResponse.json({ contests });
}

export async function POST(req: Request) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const parsed = createContestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid contest data." },
        { status: 400 }
      );
    }

    const startTime = new Date(parsed.data.startTime);
    const endTime = new Date(parsed.data.endTime);
    if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime())) {
      return NextResponse.json({ error: "Invalid start or end time." }, { status: 400 });
    }
    if (endTime <= startTime) {
      return NextResponse.json({ error: "End time must be after start time." }, { status: 400 });
    }

    const baseSlug = slugify(parsed.data.slug || parsed.data.title) || `contest-${Date.now()}`;
    const existing = await prisma.contest.findUnique({ where: { slug: baseSlug } });
    if (existing) {
      return NextResponse.json(
        { error: `A contest with slug "${baseSlug}" already exists.` },
        { status: 409 }
      );
    }

    const contest = await prisma.contest.create({
      data: {
        title: parsed.data.title,
        slug: baseSlug,
        description: parsed.data.description,
        startTime,
        endTime,
        isPublic: parsed.data.isPublic,
      },
    });

    return NextResponse.json({ contest }, { status: 201 });
  } catch (err) {
    console.error("Admin create contest error:", err);
    return NextResponse.json({ error: "Failed to create contest." }, { status: 500 });
  }
}
