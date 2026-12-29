import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSession();

  const problem = await prisma.problem.findUnique({
    where: { id },
    select: {
      id: true,
      code: true,
      title: true,
      pdfName: true,
      pdfMime: true,
      pdfBytes: true,
      contest: { select: { isPublic: true } },
    },
  });

  if (!problem || (!problem.contest.isPublic && session?.role !== "ADMIN")) {
    return NextResponse.json({ error: "PDF not found." }, { status: 404 });
  }

  if (!problem.pdfBytes || problem.pdfBytes.length === 0) {
    return NextResponse.json({ error: "No PDF uploaded for this problem." }, { status: 404 });
  }

  const filename = (problem.pdfName || `${problem.code}-statement.pdf`).replace(/[^a-zA-Z0-9._-]/g, "_");
  const bytes = Buffer.from(problem.pdfBytes);

  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": problem.pdfMime || "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "private, max-age=300",
    },
  });
}
