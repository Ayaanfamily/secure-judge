import type { SubmissionStatus } from "@/lib/types";
import { statusLabel } from "@/lib/contest-utils";

export function StatusBadge({
  status,
  compact = false,
}: {
  status: SubmissionStatus;
  compact?: boolean;
}) {
  let classes = "border border-ink bg-surface text-ink";

  if (status === "AC") {
    classes = "border border-ink bg-accepted text-ink font-semibold";
  } else if (status === "PARTIAL") {
    classes = "border border-ink bg-partial text-partial-ink font-semibold";
  } else if (status === "WA" || status === "RE" || status === "TLE" || status === "MLE" || status === "CE") {
    classes = "border border-failed-ink bg-failed text-failed-ink font-medium";
  } else if (status === "PENDING" || status === "JUDGING") {
    classes = "border border-ink bg-paper text-ink";
  }

  return (
    <span
      className={`inline-flex items-center font-mono text-[10px] uppercase tracking-[0.1em] px-2 py-0.5 leading-tight whitespace-nowrap ${classes}`}
    >
      {compact ? (status === "SYSTEM_ERROR" ? "ERR" : status) : statusLabel(status)}
    </span>
  );
}
