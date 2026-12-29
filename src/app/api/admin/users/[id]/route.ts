import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ensureAdmin } from "@/lib/admin-guard";

const updateUserSchema = z.object({
  role: z.enum(["CONTESTANT", "ADMIN"]),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const body = await req.json();
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid role." }, { status: 400 });
  }

  if (id === guard.user.id && parsed.data.role !== "ADMIN") {
    return NextResponse.json(
      { error: "You cannot demote your own active admin account." },
      { status: 400 }
    );
  }

  const user = await prisma.user.update({
    where: { id },
    data: { role: parsed.data.role },
    select: { id: true, username: true, email: true, role: true },
  });

  return NextResponse.json({ user });
}
