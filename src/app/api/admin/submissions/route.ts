import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureAdmin } from "@/lib/admin-guard";

export async function GET() {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  const submissions = await prisma.submission.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      language: true,
      status: true,
      score: true,
      maxScore: true,
      timeMs: true,
      isPublic: true,
      createdAt: true,
      user: { select: { id: true, username: true, email: true } },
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
