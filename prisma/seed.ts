import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

// Load .env when running outside Next.js (if DATABASE_URL is not already exported)
if (!process.env.DATABASE_URL) {
  const envPath = path.join(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m || process.env[m[1]] !== undefined) continue;
      let val = m[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[m[1]] = val;
    }
  }
}

const prisma = new PrismaClient();

async function buildProblemPdf(opts: {
  contestTitle: string;
  code: string;
  title: string;
  timeLimit: string;
  memoryLimit: string;
  body: string[];
  inputSpec: string;
  outputSpec: string;
  subtasks: string[];
  sampleIn: string;
  sampleOut: string;
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const serif = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const mono = await pdfDoc.embedFont(StandardFonts.Courier);

  const paper = rgb(0.98, 0.976, 0.961); // #FAF9F5
  const ink = rgb(0.067, 0.067, 0.067); // #111111
  const muted = rgb(0.36, 0.35, 0.32);

  page.drawRectangle({ x: 0, y: 0, width: 595.28, height: 841.89, color: paper });
  page.drawRectangle({
    x: 42,
    y: 42,
    width: 511.28,
    height: 757.89,
    borderColor: ink,
    borderWidth: 1,
  });

  let y = 762;
  page.drawText(opts.contestTitle.toUpperCase(), {
    x: 68,
    y,
    size: 9,
    font: mono,
    color: muted,
  });
  y -= 28;
  page.drawText(`Problem ${opts.code} — ${opts.title}`, {
    x: 68,
    y,
    size: 24,
    font: serifBold,
    color: ink,
  });
  y -= 18;
  page.drawText(`TIME LIMIT: ${opts.timeLimit}   |   MEMORY LIMIT: ${opts.memoryLimit}   |   MAX SCORE: 100`, {
    x: 68,
    y,
    size: 8.5,
    font: mono,
    color: muted,
  });
  y -= 14;
  page.drawLine({ start: { x: 68, y }, end: { x: 527, y }, thickness: 1, color: ink });
  y -= 28;

  const drawSection = (heading: string, lines: string[], useMono = false) => {
    page.drawText(heading.toUpperCase(), {
      x: 68,
      y,
      size: 9,
      font: mono,
      color: muted,
    });
    y -= 18;
    for (const line of lines) {
      page.drawText(line, {
        x: 68,
        y,
        size: useMono ? 9.5 : 11.5,
        font: useMono ? mono : serif,
        color: ink,
        maxWidth: 455,
      });
      y -= useMono ? 14 : 18;
    }
    y -= 12;
  };

  drawSection("Statement", opts.body);
  drawSection("Input", [opts.inputSpec]);
  drawSection("Output", [opts.outputSpec]);
  drawSection("Subtasks", opts.subtasks, true);

  // Sample box
  page.drawText("SAMPLE", { x: 68, y, size: 9, font: mono, color: muted });
  y -= 12;
  const boxH = 92;
  page.drawRectangle({
    x: 68,
    y: y - boxH,
    width: 224,
    height: boxH,
    borderColor: ink,
    borderWidth: 1,
    color: rgb(1, 1, 1),
  });
  page.drawRectangle({
    x: 302,
    y: y - boxH,
    width: 224,
    height: boxH,
    borderColor: ink,
    borderWidth: 1,
    color: rgb(1, 1, 1),
  });
  page.drawText("INPUT", { x: 78, y: y - 16, size: 7.5, font: mono, color: muted });
  page.drawText("OUTPUT", { x: 312, y: y - 16, size: 7.5, font: mono, color: muted });

  opts.sampleIn.split("\n").forEach((ln, idx) => {
    page.drawText(ln, { x: 78, y: y - 34 - idx * 14, size: 10, font: mono, color: ink });
  });
  opts.sampleOut.split("\n").forEach((ln, idx) => {
    page.drawText(ln, { x: 312, y: y - 34 - idx * 14, size: 10, font: mono, color: ink });
  });

  page.drawText("SECURE JUDGE — OFFICIAL PROBLEM STATEMENT", {
    x: 68,
    y: 62,
    size: 8,
    font: mono,
    color: muted,
  });

  return pdfDoc.save();
}

async function main() {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@jainayaan.com").toLowerCase();
  const adminUsername = process.env.SEED_ADMIN_USERNAME || "admin";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "admin12345";

  const adminHash = await bcrypt.hash(adminPassword, 10);
  const contestantHash = await bcrypt.hash("contestant123", 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      username: adminUsername,
      email: adminEmail,
      passwordHash: adminHash,
      role: "ADMIN",
    },
  });

  const maya = await prisma.user.upsert({
    where: { email: "contestant@jainayaan.com" },
    update: {},
    create: {
      username: "maya",
      email: "contestant@jainayaan.com",
      passwordHash: contestantHash,
      role: "CONTESTANT",
    },
  });

  const now = Date.now();
  const liveContest = await prisma.contest.upsert({
    where: { slug: "spring-ioi-mock" },
    update: {},
    create: {
      slug: "spring-ioi-mock",
      title: "Spring IOI Selection Mock",
      description:
        "Two algorithmic problems scored IOI-style by subtask. Your highest score per subtask across all submissions counts toward the final standing.",
      startTime: new Date(now - 60 * 60 * 1000),
      endTime: new Date(now + 5 * 60 * 60 * 1000),
      isPublic: true,
    },
  });

  const archiveContest = await prisma.contest.upsert({
    where: { slug: "winter-practice-round" },
    update: {},
    create: {
      slug: "winter-practice-round",
      title: "Winter Practice Round",
      description:
        "Past selection round open for upsolving and testing local or Judge0 CE evaluation.",
      startTime: new Date(now - 5 * 24 * 60 * 60 * 1000),
      endTime: new Date(now - 3 * 24 * 60 * 60 * 1000),
      isPublic: true,
    },
  });

  // Problem A (Live): Equilibrium Index Sum
  const pdfA = await buildProblemPdf({
    contestTitle: liveContest.title,
    code: "A",
    title: "Prefix Sum Equilibrium",
    timeLimit: "2.0 seconds",
    memoryLimit: "256 MB",
    body: [
      "You are given an integer sequence A of length N.",
      "Count the number of split positions i (1 <= i <= N - 1) such that",
      "the sum of elements A[1..i] equals the sum of elements A[i+1..N].",
      "Values in A may be positive, zero, or negative.",
    ],
    inputSpec: "First line contains N (2 <= N <= 200000). Second line contains N space-separated integers.",
    outputSpec: "Print a single integer: the number of equilibrium split positions.",
    subtasks: [
      "Subtask 1 (30 pts): 2 <= N <= 1000, |A[i]| <= 10^4",
      "Subtask 2 (70 pts): 2 <= N <= 200000, |A[i]| <= 10^9",
    ],
    sampleIn: "4\n1 2 0 3",
    sampleOut: "2",
  });

  let probA = await prisma.problem.findUnique({
    where: { contestId_code: { contestId: liveContest.id, code: "A" } },
    include: { subtasks: true },
  });

  if (!probA) {
    probA = await prisma.problem.create({
      data: {
        contestId: liveContest.id,
        code: "A",
        title: "Prefix Sum Equilibrium",
        order: 1,
        timeLimitMs: 2000,
        memoryLimitMb: 256,
        maxScore: 100,
        pdfName: "prefix-sum-equilibrium.pdf",
        pdfMime: "application/pdf",
        pdfBytes: pdfA,
        statementMd:
          "Count split indices i (1 <= i < N) where sum(A[1..i]) == sum(A[i+1..N]). Use 64-bit integers for Subtask 2.",
      },
      include: { subtasks: true },
    });

    const stA1 = await prisma.subtask.create({
      data: {
        problemId: probA.id,
        number: 1,
        title: "N ≤ 1,000, small values",
        points: 30,
        testCases: {
          create: [
            { order: 1, input: "4\n1 2 0 3\n", expectedOutput: "2\n", isSample: true },
            { order: 2, input: "5\n0 0 0 0 0\n", expectedOutput: "4\n", isSample: false },
          ],
        },
      },
    });

    const stA2 = await prisma.subtask.create({
      data: {
        problemId: probA.id,
        number: 2,
        title: "Full constraints (64-bit sums)",
        points: 70,
        testCases: {
          create: [
            {
              order: 1,
              input: "4\n1000000000 -1000000000 1000000000 -1000000000\n",
              expectedOutput: "1\n",
              isSample: false,
            },
            {
              order: 2,
              input: "6\n3000000000 2000000000 1000000000 4000000000 2000000000 0\n",
              expectedOutput: "1\n",
              isSample: false,
            },
          ],
        },
      },
    });

    // Seed sample public AC submission by admin
    await prisma.submission.create({
      data: {
        userId: admin.id,
        problemId: probA.id,
        language: "PYTHON",
        status: "AC",
        score: 100,
        maxScore: 100,
        timeMs: 31,
        isPublic: true,
        code: `import sys\n\ndef solve():\n    data = list(map(int, sys.stdin.read().split()))\n    if not data:\n        return\n    n = data[0]\n    arr = data[1:n + 1]\n    total = sum(arr)\n    if total % 2 != 0:\n        print(0)\n        return\n    target = total // 2\n    prefix = 0\n    ans = 0\n    for i in range(n - 1):\n        prefix += arr[i]\n        if prefix == target:\n            ans += 1\n    print(ans)\n\nif __name__ == "__main__":\n    solve()\n`,
        subtaskResults: [
          {
            subtaskId: stA1.id,
            number: 1,
            title: stA1.title,
            points: 30,
            earned: 30,
            status: "AC",
            timeMs: 28,
            cases: [
              { caseId: "seed-1", order: 1, isSample: true, status: "AC", timeMs: 26, memoryKb: null, message: "Accepted" },
              { caseId: "seed-2", order: 2, isSample: false, status: "AC", timeMs: 28, memoryKb: null, message: "Accepted" },
            ],
          },
          {
            subtaskId: stA2.id,
            number: 2,
            title: stA2.title,
            points: 70,
            earned: 70,
            status: "AC",
            timeMs: 31,
            cases: [
              { caseId: "seed-3", order: 1, isSample: false, status: "AC", timeMs: 30, memoryKb: null, message: "Accepted" },
              { caseId: "seed-4", order: 2, isSample: false, status: "AC", timeMs: 31, memoryKb: null, message: "Accepted" },
            ],
          },
        ],
      },
    });

    // Seed partial submission by maya (shows green #00C843 S1 + white WA S2)
    await prisma.submission.create({
      data: {
        userId: maya.id,
        problemId: probA.id,
        language: "CPP",
        status: "PARTIAL",
        score: 30,
        maxScore: 100,
        timeMs: 14,
        isPublic: true,
        code: `#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    vector<int> a(n);\n    int total = 0; // Bug: 32-bit overflow on Subtask 2\n    for (int i = 0; i < n; i++) {\n        cin >> a[i];\n        total += a[i];\n    }\n    int pref = 0, ans = 0;\n    for (int i = 0; i + 1 < n; i++) {\n        pref += a[i];\n        if (pref * 2 == total) ans++;\n    }\n    cout << ans << "\\n";\n    return 0;\n}\n`,
        subtaskResults: [
          {
            subtaskId: stA1.id,
            number: 1,
            title: stA1.title,
            points: 30,
            earned: 30,
            status: "AC",
            timeMs: 12,
            cases: [
              { caseId: "seed-m1", order: 1, isSample: true, status: "AC", timeMs: 11, memoryKb: null, message: "Accepted" },
              { caseId: "seed-m2", order: 2, isSample: false, status: "AC", timeMs: 12, memoryKb: null, message: "Accepted" },
            ],
          },
          {
            subtaskId: stA2.id,
            number: 2,
            title: stA2.title,
            points: 70,
            earned: 0,
            status: "WA",
            timeMs: 14,
            cases: [
              { caseId: "seed-m3", order: 1, isSample: false, status: "AC", timeMs: 13, memoryKb: null, message: "Accepted" },
              { caseId: "seed-m4", order: 2, isSample: false, status: "WA", timeMs: 14, memoryKb: null, message: "Output differed from expected answer." },
            ],
          },
        ],
      },
    });
  }

  // Problem B (Live): Range Sum Queries
  const pdfB = await buildProblemPdf({
    contestTitle: liveContest.title,
    code: "B",
    title: "Weighted Interval Sum",
    timeLimit: "2.0 seconds",
    memoryLimit: "256 MB",
    body: [
      "Given an array A of N integers and Q queries [L, R],",
      "compute the sum of A[L..R] (1-indexed) for each query.",
    ],
    inputSpec: "Line 1: N and Q. Line 2: N integers. Next Q lines: L R.",
    outputSpec: "Print Q lines containing the sum for each query.",
    subtasks: [
      "Subtask 1 (40 pts): N, Q <= 2000",
      "Subtask 2 (60 pts): N, Q <= 200000",
    ],
    sampleIn: "5 2\n2 4 6 8 10\n1 3\n2 5",
    sampleOut: "12\n28",
  });

  const existingB = await prisma.problem.findUnique({
    where: { contestId_code: { contestId: liveContest.id, code: "B" } },
  });
  if (!existingB) {
    await prisma.problem.create({
      data: {
        contestId: liveContest.id,
        code: "B",
        title: "Weighted Interval Sum",
        order: 2,
        timeLimitMs: 2000,
        memoryLimitMb: 256,
        maxScore: 100,
        pdfName: "weighted-interval-sum.pdf",
        pdfMime: "application/pdf",
        pdfBytes: pdfB,
        statementMd: "Answer Q inclusive range sum queries on a 1-indexed array A of length N.",
        subtasks: {
          create: [
            {
              number: 1,
              title: "Small N, Q",
              points: 40,
              testCases: {
                create: [
                  {
                    order: 1,
                    input: "5 2\n2 4 6 8 10\n1 3\n2 5\n",
                    expectedOutput: "12\n28\n",
                    isSample: true,
                  },
                ],
              },
            },
            {
              number: 2,
              title: "Full constraints",
              points: 60,
              testCases: {
                create: [
                  {
                    order: 1,
                    input: "4 3\n1000000000 1000000000 1000000000 1000000000\n1 4\n2 3\n4 4\n",
                    expectedOutput: "4000000000\n2000000000\n1000000000\n",
                    isSample: false,
                  },
                ],
              },
            },
          ],
        },
      },
    });
  }

  // Archive contest problem A
  const existingArcA = await prisma.problem.findUnique({
    where: { contestId_code: { contestId: archiveContest.id, code: "A" } },
  });
  if (!existingArcA) {
    const pdfArc = await buildProblemPdf({
      contestTitle: archiveContest.title,
      code: "A",
      title: "Maximum Pair Product",
      timeLimit: "1.5 seconds",
      memoryLimit: "256 MB",
      body: [
        "Given N non-negative integers, find the maximum possible product",
        "of two elements at distinct indices.",
      ],
      inputSpec: "First line: N (2 <= N <= 200000). Second line: N non-negative integers.",
      outputSpec: "Print a single integer: the maximum pairwise product.",
      subtasks: [
        "Subtask 1 (35 pts): N <= 500",
        "Subtask 2 (65 pts): N <= 200000",
      ],
      sampleIn: "5\n1 9 3 7 2",
      sampleOut: "63",
    });

    const arcProb = await prisma.problem.create({
      data: {
        contestId: archiveContest.id,
        code: "A",
        title: "Maximum Pair Product",
        order: 1,
        timeLimitMs: 1500,
        memoryLimitMb: 256,
        maxScore: 100,
        pdfName: "maximum-pair-product.pdf",
        pdfMime: "application/pdf",
        pdfBytes: pdfArc,
        statementMd: "Output the largest product of two elements at distinct indices.",
        subtasks: {
          create: [
            {
              number: 1,
              title: "Quadratic allowed",
              points: 35,
              testCases: {
                create: [
                  { order: 1, input: "5\n1 9 3 7 2\n", expectedOutput: "63\n", isSample: true },
                ],
              },
            },
            {
              number: 2,
              title: "Linear/sorting",
              points: 65,
              testCases: {
                create: [
                  { order: 1, input: "4\n100000 99999 5 2\n", expectedOutput: "9999900000\n", isSample: false },
                ],
              },
            },
          ],
        },
      },
      include: { subtasks: { orderBy: { number: "asc" } } },
    });

    await prisma.submission.create({
      data: {
        userId: maya.id,
        problemId: arcProb.id,
        language: "PYTHON",
        status: "AC",
        score: 100,
        maxScore: 100,
        timeMs: 24,
        isPublic: true,
        code: `import sys\nvals = list(map(int, sys.stdin.read().split()))\nnums = sorted(vals[1:vals[0]+1])\nprint(nums[-1] * nums[-2])\n`,
        subtaskResults: arcProb.subtasks.map((st) => ({
          subtaskId: st.id,
          number: st.number,
          title: st.title,
          points: st.points,
          earned: st.points,
          status: "AC",
          timeMs: 24,
          cases: [{ caseId: `arc-${st.number}`, order: 1, isSample: st.number === 1, status: "AC", timeMs: 24, memoryKb: null, message: "Accepted" }],
        })),
      },
    });
  }

  console.log("Seed complete!");
  console.log(`Admin login:      ${adminEmail} / ${adminPassword}`);
  console.log("Contestant login: contestant@jainayaan.com / contestant123");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
