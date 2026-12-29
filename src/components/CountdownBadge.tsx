"use client";

import { useEffect, useState } from "react";
import { formatDuration, getContestPhase } from "@/lib/contest-utils";

export function CountdownBadge({
  startTime,
  endTime,
  variant = "inline",
}: {
  startTime: string;
  endTime: string;
  variant?: "inline" | "panel";
}) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const current = now ?? new Date(startTime);
  const phase = getContestPhase(startTime, endTime, current);
  const startMs = new Date(startTime).getTime();
  const endMs = new Date(endTime).getTime();

  const remainingText = !now
    ? "--:--:--"
    : phase === "UPCOMING"
    ? formatDuration(startMs - now.getTime())
    : phase === "LIVE"
    ? formatDuration(endMs - now.getTime())
    : "ENDED";

  if (variant === "panel") {
    return (
      <div className="border border-ink bg-white px-5 py-4 min-w-[210px]">
        <div className="flex items-center justify-between gap-3 mb-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
            Status
          </span>
          <span
            className={`font-mono text-[10px] uppercase tracking-[0.12em] px-1.5 py-0.5 border border-ink ${
              phase === "LIVE"
                ? "bg-accepted text-ink font-semibold"
                : phase === "UPCOMING"
                ? "bg-partial text-partial-ink font-medium"
                : "bg-surface text-ink"
            }`}
          >
            {phase}
          </span>
        </div>
        <div className="font-mono text-2xl tabular-nums tracking-[0.02em] text-ink">
          {phase === "UPSOLVING" ? "UPSOLVING" : remainingText}
        </div>
        <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted mt-1">
          {phase === "LIVE"
            ? "Remaining in contest"
            : phase === "UPCOMING"
            ? "Until contest begins"
            : "Practice submissions open"}
        </div>
      </div>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.1em]">
      <span
        className={`px-2 py-0.5 border border-ink ${
          phase === "LIVE"
            ? "bg-accepted text-ink font-semibold"
            : phase === "UPCOMING"
            ? "bg-partial text-partial-ink"
            : "bg-surface text-ink"
        }`}
      >
        {phase}
      </span>
      {phase !== "UPSOLVING" && (
        <span className="text-muted tabular-nums">{remainingText}</span>
      )}
    </span>
  );
}
