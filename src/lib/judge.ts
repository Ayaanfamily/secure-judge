import { prisma } from "@/lib/prisma";
import { prepareRunnerContext, runSingleTestCase } from "@/lib/runner";
import type { Language, SubtaskResult, SubmissionStatus, TestCaseResult } from "@/lib/types";
import type { Prisma } from "@prisma/client";

function pickWorstStatus(statuses: SubmissionStatus[]): SubmissionStatus {
  const priority: SubmissionStatus[] = ["SYSTEM_ERROR", "CE", "TLE", "MLE", "RE", "WA", "AC"];
  for (const candidate of priority) {
    if (statuses.includes(candidate)) return candidate;
  }
  return statuses[0] ?? "WA";
}

export async function judgeSubmission(submissionId: string) {
  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: {
      problem: {
        include: {
          subtasks: {
            orderBy: { number: "asc" },
            include: {
              testCases: {
                orderBy: { order: "asc" },
              },
            },
          },
        },
      },
    },
  });

  if (!submission) {
    throw new Error("Submission not found.");
  }

  const totalPoints = submission.problem.subtasks.reduce((sum, st) => sum + st.points, 0) || submission.problem.maxScore;

  await prisma.submission.update({
    where: { id: submission.id },
    data: {
      status: "JUDGING",
      score: 0,
      maxScore: totalPoints,
      compileLog: null,
      timeMs: null,
      memoryKb: null,
    },
  });

  if (submission.problem.subtasks.length === 0) {
    return prisma.submission.update({
      where: { id: submission.id },
      data: {
        status: "SYSTEM_ERROR",
        score: 0,
        maxScore: totalPoints,
        compileLog: "No subtasks configured for this problem yet.",
        subtaskResults: [],
      },
    });
  }

  const ctx = await prepareRunnerContext(submission.language as Language, submission.code);

  try {
    if (ctx.compileError) {
      const ceResults: SubtaskResult[] = submission.problem.subtasks.map((st) => ({
        subtaskId: st.id,
        number: st.number,
        title: st.title,
        points: st.points,
        earned: 0,
        status: "CE",
        timeMs: null,
        cases: [],
      }));

      return await prisma.submission.update({
        where: { id: submission.id },
        data: {
          status: "CE",
          score: 0,
          maxScore: totalPoints,
          compileLog: ctx.compileError,
          subtaskResults: ceResults as unknown as Prisma.InputJsonValue,
        },
      });
    }

    const subtaskResults: SubtaskResult[] = [];
    let totalScore = 0;
    let maxTimeMs: number | null = null;
    let maxMemoryKb: number | null = null;

    for (const subtask of submission.problem.subtasks) {
      const caseResults: TestCaseResult[] = [];
      let subtaskPassed = subtask.testCases.length > 0;
      let subtaskMaxTime: number | null = null;
      let compileErrorTriggered: string | null = null;

      for (const tc of subtask.testCases) {
        const { result, compileError } = await runSingleTestCase(
          ctx,
          tc.input,
          tc.expectedOutput,
          submission.problem.timeLimitMs,
          submission.problem.memoryLimitMb
        );

        if (compileError) {
          compileErrorTriggered = compileError;
          break;
        }

        if (result.timeMs !== null) {
          subtaskMaxTime = subtaskMaxTime === null ? result.timeMs : Math.max(subtaskMaxTime, result.timeMs);
          maxTimeMs = maxTimeMs === null ? result.timeMs : Math.max(maxTimeMs, result.timeMs);
        }
        if (result.memoryKb !== null) {
          maxMemoryKb = maxMemoryKb === null ? result.memoryKb : Math.max(maxMemoryKb, result.memoryKb);
        }

        if (result.status !== "AC") {
          subtaskPassed = false;
        }

        caseResults.push({
          caseId: tc.id,
          order: tc.order,
          isSample: tc.isSample,
          status: result.status,
          timeMs: result.timeMs,
          memoryKb: result.memoryKb,
          message: result.message,
        });
      }

      if (compileErrorTriggered) {
        const ceResults: SubtaskResult[] = submission.problem.subtasks.map((st) => ({
          subtaskId: st.id,
          number: st.number,
          title: st.title,
          points: st.points,
          earned: 0,
          status: "CE",
          timeMs: null,
          cases: [],
        }));

        return await prisma.submission.update({
          where: { id: submission.id },
          data: {
            status: "CE",
            score: 0,
            maxScore: totalPoints,
            compileLog: compileErrorTriggered,
            subtaskResults: ceResults as unknown as Prisma.InputJsonValue,
          },
        });
      }

      const subtaskStatus: SubmissionStatus =
        subtask.testCases.length === 0
          ? "SYSTEM_ERROR"
          : subtaskPassed
          ? "AC"
          : pickWorstStatus(caseResults.map((c) => c.status));

      const earned = subtaskPassed ? subtask.points : 0;
      totalScore += earned;

      subtaskResults.push({
        subtaskId: subtask.id,
        number: subtask.number,
        title: subtask.title,
        points: subtask.points,
        earned,
        status: subtaskStatus,
        timeMs: subtaskMaxTime,
        cases: caseResults,
      });
    }

    let overallStatus: SubmissionStatus;
    if (totalPoints > 0 && totalScore === totalPoints) {
      overallStatus = "AC";
    } else if (totalScore > 0) {
      overallStatus = "PARTIAL";
    } else {
      overallStatus = pickWorstStatus(subtaskResults.map((s) => s.status));
    }

    return await prisma.submission.update({
      where: { id: submission.id },
      data: {
        status: overallStatus,
        score: totalScore,
        maxScore: totalPoints,
        timeMs: maxTimeMs,
        memoryKb: maxMemoryKb,
        compileLog: null,
        subtaskResults: subtaskResults as unknown as Prisma.InputJsonValue,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unexpected judging error";
    return await prisma.submission.update({
      where: { id: submission.id },
      data: {
        status: "SYSTEM_ERROR",
        compileLog: message.slice(0, 4000),
      },
    });
  } finally {
    await ctx.cleanup();
  }
}
