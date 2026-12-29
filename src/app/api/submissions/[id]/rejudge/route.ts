import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { judgeSubmission } from "@/lib/judge";

export const maxDuration = 60;

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;
  try {
    const updated = await judgeSubmission(id);
    return NextResponse.json({ submission: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Rejudge failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
