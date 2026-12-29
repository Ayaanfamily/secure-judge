import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureAdmin } from "@/lib/admin-guard";

const MAX_PDF_BYTES = 10 * 1024 * 1024;

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const contentType = req.headers.get("content-type") || "";

  try {
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const data: Record<string, unknown> = {};

      const title = formData.get("title");
      const code = formData.get("code");
      const statementMd = formData.get("statementMd");
      const timeLimitMs = formData.get("timeLimitMs");
      const memoryLimitMb = formData.get("memoryLimitMb");
      const pdfFile = formData.get("pdf");

      if (typeof title === "string" && title.trim()) data.title = title.trim();
      if (typeof code === "string" && code.trim()) data.code = code.trim().toUpperCase();
      if (typeof statementMd === "string") data.statementMd = statementMd;
      if (timeLimitMs !== null && String(timeLimitMs).trim()) {
        data.timeLimitMs = Math.max(200, Math.floor(Number(timeLimitMs)));
      }
      if (memoryLimitMb !== null && String(memoryLimitMb).trim()) {
        data.memoryLimitMb = Math.max(32, Math.floor(Number(memoryLimitMb)));
      }

      if (pdfFile instanceof File && pdfFile.size > 0) {
        if (pdfFile.size > MAX_PDF_BYTES) {
          return NextResponse.json({ error: "PDF file must be 10 MB or smaller." }, { status: 400 });
        }
        const arr = await pdfFile.arrayBuffer();
        data.pdfName = pdfFile.name.slice(0, 120);
        data.pdfMime = "application/pdf";
        data.pdfBytes = new Uint8Array(arr);
      }

      const problem = await prisma.problem.update({
        where: { id },
        data,
        select: {
          id: true,
          code: true,
          title: true,
          timeLimitMs: true,
          memoryLimitMb: true,
          pdfName: true,
          maxScore: true,
        },
      });
      return NextResponse.json({ problem });
    }

    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (typeof body.title === "string" && body.title.trim()) data.title = body.title.trim();
    if (typeof body.code === "string" && body.code.trim()) data.code = body.code.trim().toUpperCase();
    if (typeof body.statementMd === "string") data.statementMd = body.statementMd;
    if (typeof body.timeLimitMs === "number") data.timeLimitMs = Math.max(200, Math.floor(body.timeLimitMs));
    if (typeof body.memoryLimitMb === "number") data.memoryLimitMb = Math.max(32, Math.floor(body.memoryLimitMb));

    const problem = await prisma.problem.update({
      where: { id },
      data,
      select: {
        id: true,
        code: true,
        title: true,
        timeLimitMs: true,
        memoryLimitMb: true,
        pdfName: true,
        maxScore: true,
      },
    });
    return NextResponse.json({ problem });
  } catch (err) {
    console.error("Update problem error:", err);
    return NextResponse.json({ error: "Failed to update problem." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await ensureAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  await prisma.problem.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
