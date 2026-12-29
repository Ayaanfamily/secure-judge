import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureAdmin } from "@/lib/admin-guard";

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

export async function GET(req: Request) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(req.url);
  const contestId = searchParams.get("contestId");

  const problems = await prisma.problem.findMany({
    where: contestId ? { contestId } : undefined,
    orderBy: [{ contest: { startTime: "desc" } }, { order: "asc" }],
    select: {
      id: true,
      contestId: true,
      code: true,
      title: true,
      order: true,
      timeLimitMs: true,
      memoryLimitMb: true,
      pdfName: true,
      statementMd: true,
      maxScore: true,
      contest: { select: { id: true, slug: true, title: true } },
      subtasks: {
        orderBy: { number: "asc" },
        include: {
          testCases: { orderBy: { order: "asc" } },
        },
      },
      _count: { select: { submissions: true } },
    },
  });

  return NextResponse.json({ problems });
}

export async function POST(req: Request) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  try {
    const formData = await req.formData();
    const contestId = String(formData.get("contestId") || "").trim();
    const code = String(formData.get("code") || "").trim().toUpperCase();
    const title = String(formData.get("title") || "").trim();
    const statementMd = String(formData.get("statementMd") || "").trim();
    const order = Number(formData.get("order") || 1);
    const timeLimitMs = Number(formData.get("timeLimitMs") || 2000);
    const memoryLimitMb = Number(formData.get("memoryLimitMb") || 256);
    const maxScore = Number(formData.get("maxScore") || 100);
    const pdfFile = formData.get("pdf");

    if (!contestId || !code || !title) {
      return NextResponse.json(
        { error: "Contest, problem code, and title are required." },
        { status: 400 }
      );
    }

    let pdfName: string | null = null;
    let pdfMime: string | null = null;
    let pdfBytes: Uint8Array | null = null;

    if (pdfFile instanceof File && pdfFile.size > 0) {
      if (pdfFile.size > MAX_PDF_BYTES) {
        return NextResponse.json(
          { error: "PDF file must be 10 MB or smaller." },
          { status: 400 }
        );
      }
      const isPdf =
        pdfFile.type === "application/pdf" || pdfFile.name.toLowerCase().endsWith(".pdf");
      if (!isPdf) {
        return NextResponse.json({ error: "Only PDF files are accepted." }, { status: 400 });
      }
      pdfName = pdfFile.name.slice(0, 120);
      pdfMime = "application/pdf";
      const arr = await pdfFile.arrayBuffer();
      pdfBytes = new Uint8Array(arr);
    }

    const problem = await prisma.problem.create({
      data: {
        contestId,
        code,
        title,
        order: Number.isFinite(order) && order > 0 ? Math.floor(order) : 1,
        timeLimitMs: Number.isFinite(timeLimitMs) && timeLimitMs >= 200 ? Math.floor(timeLimitMs) : 2000,
        memoryLimitMb: Number.isFinite(memoryLimitMb) && memoryLimitMb >= 32 ? Math.floor(memoryLimitMb) : 256,
        maxScore: Number.isFinite(maxScore) && maxScore > 0 ? Math.floor(maxScore) : 100,
        statementMd,
        pdfName,
        pdfMime,
        pdfBytes,
      },
      select: {
        id: true,
        contestId: true,
        code: true,
        title: true,
        order: true,
        timeLimitMs: true,
        memoryLimitMb: true,
        pdfName: true,
        maxScore: true,
      },
    });

    return NextResponse.json({ problem }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create problem.";
    if (message.includes("Unique constraint")) {
      return NextResponse.json(
        { error: "A problem with that code already exists in this contest." },
        { status: 409 }
      );
    }
    console.error("Admin create problem error:", err);
    return NextResponse.json({ error: "Failed to create problem." }, { status: 500 });
  }
}
