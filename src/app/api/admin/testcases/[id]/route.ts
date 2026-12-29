import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureAdmin } from "@/lib/admin-guard";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  await prisma.testCase.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
