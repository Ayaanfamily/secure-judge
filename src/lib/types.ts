export type Role = "CONTESTANT" | "ADMIN";
export type Language = "CPP" | "PYTHON";
export type SubmissionStatus =
  | "PENDING"
  | "JUDGING"
  | "AC"
  | "PARTIAL"
  | "WA"
  | "TLE"
  | "MLE"
  | "RE"
  | "CE"
  | "SYSTEM_ERROR";

export type ContestPhase = "UPCOMING" | "LIVE" | "UPSOLVING";

export interface TestCaseResult {
  caseId: string;
  order: number;
  isSample: boolean;
  status: SubmissionStatus;
  timeMs: number | null;
  memoryKb: number | null;
  message: string;
}

export interface SubtaskResult {
  subtaskId: string;
  number: number;
  title: string;
  points: number;
  earned: number;
  status: SubmissionStatus;
  timeMs: number | null;
  cases: TestCaseResult[];
}

export interface SessionUser {
  id: string;
  username: string;
  email: string;
  role: Role;
}
