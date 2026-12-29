import { parseSubtaskResults } from "@/lib/contest-utils";

export interface ProblemSubtaskMeta {
  id: string;
  number: number;
  title: string;
  points: number;
}

export interface SubmissionScoreInput {
  userId: string;
  problemId: string;
  score: number;
  createdAt: Date;
  subtaskResults: unknown;
}

export interface ComputedProblemScore {
  problemId: string;
  totalScore: number;
  maxScore: number;
  subtaskBest: Record<string, number>;
  submissionCount: number;
}

/**
 * IOI-style scoring: for each subtask of a problem, keep the highest points
 * earned across all submissions by the user for that problem.
 */
export function computeUserProblemScore(
  problemId: string,
  subtasks: ProblemSubtaskMeta[],
  submissions: SubmissionScoreInput[]
): ComputedProblemScore {
  const maxScore = subtasks.reduce((sum, s) => sum + s.points, 0);
  const subtaskBest: Record<string, number> = {};
  for (const st of subtasks) {
    subtaskBest[st.id] = 0;
  }

  let bestFallback = 0;
  for (const sub of submissions) {
    if (sub.problemId !== problemId) continue;
    const results = parseSubtaskResults(sub.subtaskResults);
    if (results.length > 0) {
      for (const r of results) {
        if (r.subtaskId in subtaskBest) {
          subtaskBest[r.subtaskId] = Math.max(subtaskBest[r.subtaskId], r.earned || 0);
        }
      }
    } else {
      bestFallback = Math.max(bestFallback, sub.score);
    }
  }

  const fromSubtasks = Object.values(subtaskBest).reduce((sum, v) => sum + v, 0);
  const totalScore = Math.max(fromSubtasks, bestFallback);

  return {
    problemId,
    totalScore,
    maxScore,
    subtaskBest,
    submissionCount: submissions.filter((s) => s.problemId === problemId).length,
  };
}
