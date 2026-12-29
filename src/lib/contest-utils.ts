import type { ContestPhase, SubtaskResult, SubmissionStatus } from "@/lib/types";

export function getContestPhase(startTime: Date | string, endTime: Date | string, now: Date = new Date()): ContestPhase {
  const start = new Date(startTime).getTime();
  const end = new Date(endTime).getTime();
  const current = now.getTime();
  if (current < start) return "UPCOMING";
  if (current <= end) return "LIVE";
  return "UPSOLVING";
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (days > 0) {
    return `${days}d ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function formatDateTime(value: Date | string): string {
  const d = new Date(value);
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function formatRelativeTime(value: Date | string): string {
  const diffSec = Math.floor((Date.now() - new Date(value).getTime()) / 1000);
  if (diffSec < 60) return `${Math.max(0, diffSec)}s ago`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  return `${days}d ago`;
}

export function parseSubtaskResults(raw: unknown): SubtaskResult[] {
  if (!Array.isArray(raw)) return [];
  return raw as SubtaskResult[];
}

export function normalizeOutput(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .trimEnd();
}

export function statusLabel(status: SubmissionStatus): string {
  switch (status) {
    case "AC":
      return "ACCEPTED";
    case "PARTIAL":
      return "PARTIAL";
    case "WA":
      return "WRONG ANSWER";
    case "TLE":
      return "TIME LIMIT";
    case "MLE":
      return "MEMORY LIMIT";
    case "RE":
      return "RUNTIME ERROR";
    case "CE":
      return "COMPILE ERROR";
    case "JUDGING":
      return "JUDGING";
    case "PENDING":
      return "PENDING";
    default:
      return "SYSTEM ERROR";
  }
}

export function statusShort(status: SubmissionStatus): string {
  return status === "SYSTEM_ERROR" ? "ERR" : status;
}

export function languageLabel(lang: string): string {
  if (lang === "CPP") return "C++17 (GCC)";
  if (lang === "PYTHON") return "Python 3";
  return lang;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}
