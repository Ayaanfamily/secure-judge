import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ensureAdmin } from "@/lib/admin-guard";

const createTestCaseSchema = z.object({
  input: z.string().max(200000),
  expectedOutput: z.string().max(200000),
  isSample: z.boolean().optional().default(false),
  order: z.number().int().min(1).optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  const { id: subtaskId } = await params;
  const body = await req.json();
  const parsed = createTestCaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid test case." },
      { status: 400 }
    );
  }

  let order = parsed.data.order;
  if (!order) {
    const last = await prisma.testCase.findFirst({
      where: { subtaskId },
      orderBy: { order: "desc" },
      select: { order: true },
    });
    order = (last?.order ?? 0) + 1;
  }

  const testCase = await prisma.testCase.create({
    data: {
      subtaskId,
      order,
      input: parsed.data.input,
      expectedOutput: parsed.data.expectedOutput,
      isSample: parsed.data.isSample,
    },
  });

  return NextResponse.json({ testCase }, { status: 201 });
}
