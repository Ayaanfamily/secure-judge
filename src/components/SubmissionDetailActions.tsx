"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Copy, Globe, Lock, RefreshCw } from "lucide-react";

export function SubmissionDetailActions({
  submissionId,
  initialIsPublic,
  canTogglePublic,
  isAdmin,
  code,
}: {
  submissionId: string;
  initialIsPublic: boolean;
  canTogglePublic: boolean;
  isAdmin: boolean;
  code: string;
}) {
  const router = useRouter();
  const [isPublic, setIsPublic] = useState(initialIsPublic);
  const [toggling, setToggling] = useState(false);
  const [rejudging, setRejudging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const togglePublic = async () => {
    setToggling(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/submissions/${submissionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: !isPublic }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Failed to update visibility.");
        return;
      }
      setIsPublic(data.submission.isPublic);
      router.refresh();
    } finally {
      setToggling(false);
    }
  };

  const handleRejudge = async () => {
    setRejudging(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/submissions/${submissionId}/rejudge`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Rejudge failed.");
        return;
      }
      setFeedback("Rejudge complete.");
      router.refresh();
    } finally {
      setRejudging(false);
    }
  };

  const copyCode = async () => {
    await navigator.clipboard.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {canTogglePublic && (
        <button
          onClick={togglePublic}
          disabled={toggling}
          className={isPublic ? "editorial-btn-secondary" : "editorial-btn"}
        >
          {isPublic ? (
            <>
              <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
              Make Private
            </>
          ) : (
            <>
              <Globe className="w-3.5 h-3.5" strokeWidth={1.5} />
              Make Public
            </>
          )}
        </button>
      )}

      {isAdmin && (
        <button
          onClick={handleRejudge}
          disabled={rejudging}
          className="editorial-btn-secondary"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${rejudging ? "animate-spin" : ""}`}
            strokeWidth={1.5}
          />
          {rejudging ? "Rejudging..." : "Rejudge"}
        </button>
      )}

      <button onClick={copyCode} className="editorial-btn-secondary">
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
            Copied
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
            Copy Code
          </>
        )}
      </button>

      {feedback && (
        <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
          {feedback}
        </span>
      )}
    </div>
  );
}
