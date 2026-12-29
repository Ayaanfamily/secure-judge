import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { visibleContestsWhere } from "@/lib/contest-access";
import { formatDateTime } from "@/lib/contest-utils";
import { CountdownBadge } from "@/components/CountdownBadge";

export const dynamic = "force-dynamic";

export default async function ContestsPage() {
  const session = await getSession();
  const contests = await prisma.contest.findMany({
    where: visibleContestsWhere(session?.id, session?.role),
    orderBy: { startTime: "desc" },
    include: {
      problems: {
        orderBy: { order: "asc" },
        select: { id: true, code: true, title: true, maxScore: true },
      },
    },
  });

  return (
    <div className="space-y-8">
      <div className="border-b border-ink pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted mb-2">
            Archive &amp; Live Rounds
          </p>
          <h1 className="font-serif text-4xl md:text-5xl leading-none tracking-[-0.02em] text-ink">
            Contests
          </h1>
        </div>
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
          {contests.length} {contests.length === 1 ? "ROUND" : "ROUNDS"} AVAILABLE
        </p>
      </div>

      {contests.length === 0 ? (
        <div className="border border-ink bg-white p-12 text-center">
          <p className="font-serif text-2xl text-ink mb-2">No contests published yet.</p>
          <p className="font-mono text-xs text-muted uppercase tracking-[0.08em]">
            {session?.role === "ADMIN"
              ? "Create your first contest from the Admin Dashboard."
              : "Check back soon for upcoming rounds."}
          </p>
          {session?.role === "ADMIN" && (
            <Link href="/admin" className="editorial-btn mt-6">
              Open Admin Dashboard
            </Link>
          )}
        </div>
      ) : (
        <div className="border border-ink bg-white divide-y divide-ink">
          {contests.map((contest) => (
            <div
              key={contest.id}
              className="p-6 md:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6 hover:bg-paper transition-colors"
            >
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <CountdownBadge
                    startTime={contest.startTime.toISOString()}
                    endTime={contest.endTime.toISOString()}
                  />
                  {!contest.isPublic && (
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] px-2 py-0.5 border border-ink bg-surface text-muted">
                      Hidden
                    </span>
                  )}
                </div>

                <Link
                  href={`/contests/${contest.slug}`}
                  className="block font-serif text-3xl leading-snug text-ink hover:underline underline-offset-4"
                >
                  {contest.title}
                </Link>

                {contest.description && (
                  <p className="text-sm text-muted max-w-2xl leading-relaxed">
                    {contest.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-1 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                  <span>{formatDateTime(contest.startTime)} &rarr; {formatDateTime(contest.endTime)}</span>
                  <span>
                    {contest.problems.length} {contest.problems.length === 1 ? "PROBLEM" : "PROBLEMS"}
                  </span>
                  <span>SLUG: {contest.slug}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link
                  href={`/contests/${contest.slug}/scoreboard`}
                  className="editorial-btn-secondary"
                >
                  Scoreboard
                </Link>
                <Link
                  href={`/contests/${contest.slug}`}
                  className="editorial-btn"
                >
                  Enter &rarr;
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
