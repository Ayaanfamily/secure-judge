import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime, languageLabel } from "@/lib/contest-utils";
import type { SubmissionStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function SubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string }>;
}) {
  const session = await getSession();
  const { scope: rawScope } = await searchParams;
  const scope =
    rawScope === "public"
      ? "public"
      : rawScope === "all" && session?.role === "ADMIN"
      ? "all"
      : session
      ? "mine"
      : "public";

  const where =
    scope === "public"
      ? { isPublic: true }
      : scope === "all"
      ? undefined
      : { userId: session!.id };

  const submissions = await prisma.submission.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      language: true,
      status: true,
      score: true,
      maxScore: true,
      timeMs: true,
      isPublic: true,
      createdAt: true,
      user: { select: { username: true } },
      problem: {
        select: {
          id: true,
          code: true,
          title: true,
          contest: { select: { slug: true, title: true } },
        },
      },
    },
  });

  const tabClass = (active: boolean) =>
    `px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] border border-ink transition-colors ${
      active ? "bg-ink text-paper" : "bg-paper text-ink hover:bg-surface"
    }`;

  return (
    <div className="space-y-8">
      <div className="border-b border-ink pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted mb-2">
            Verdicts &amp; Source Archive
          </p>
          <h1 className="font-serif text-4xl md:text-5xl leading-none text-ink">
            Submissions
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {session && (
            <Link href="/submissions?scope=mine" className={tabClass(scope === "mine")}>
              Mine
            </Link>
          )}
          <Link href="/submissions?scope=public" className={tabClass(scope === "public")}>
            Public
          </Link>
          {session?.role === "ADMIN" && (
            <Link href="/submissions?scope=all" className={tabClass(scope === "all")}>
              All (Admin)
            </Link>
          )}
        </div>
      </div>

      <div className="border border-ink bg-white overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-ink bg-surface font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              <th className="py-3 px-4">ID</th>
              <th className="py-3 px-4">Author</th>
              <th className="py-3 px-4">Problem</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Score</th>
              <th className="py-3 px-4 hidden md:table-cell">Language</th>
              <th className="py-3 px-4 hidden sm:table-cell text-right">Time</th>
              <th className="py-3 px-4 hidden lg:table-cell text-right">Submitted</th>
              <th className="py-3 px-4 text-right">Visibility</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {submissions.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="py-12 px-4 text-center font-mono text-xs text-muted uppercase tracking-[0.08em]"
                >
                  No submissions found in this view.
                </td>
              </tr>
            ) : (
              submissions.map((sub) => (
                <tr key={sub.id} className="hover:bg-paper transition-colors">
                  <td className="py-3.5 px-4 font-mono text-xs">
                    <Link
                      href={`/submissions/${sub.id}`}
                      className="text-ink underline underline-offset-4"
                    >
                      #{sub.id.slice(-7)}
                    </Link>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-ink">
                    {sub.user.username}
                  </td>
                  <td className="py-3.5 px-4">
                    <Link
                      href={`/contests/${sub.problem.contest.slug}/problems/${sub.problem.id}`}
                      className="font-serif text-lg text-ink hover:underline underline-offset-4"
                    >
                      <span className="font-mono text-xs mr-1.5 text-muted">
                        {sub.problem.code}
                      </span>
                      {sub.problem.title}
                    </Link>
                  </td>
                  <td className="py-3.5 px-4">
                    <Link href={`/submissions/${sub.id}`}>
                      <StatusBadge status={sub.status as SubmissionStatus} compact />
                    </Link>
                  </td>
                  <td className="py-3.5 px-4 text-right font-serif text-xl tabular-nums text-ink">
                    {sub.score}
                    <span className="font-mono text-[10px] text-muted ml-0.5">
                      /{sub.maxScore}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 hidden md:table-cell font-mono text-[11px] text-muted">
                    {languageLabel(sub.language)}
                  </td>
                  <td className="py-3.5 px-4 hidden sm:table-cell text-right font-mono text-xs text-muted tabular-nums">
                    {sub.timeMs !== null ? `${sub.timeMs} ms` : "—"}
                  </td>
                  <td className="py-3.5 px-4 hidden lg:table-cell text-right font-mono text-[11px] text-muted">
                    {formatDateTime(sub.createdAt)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-[10px] uppercase tracking-[0.1em]">
                    <span
                      className={`px-2 py-0.5 border ${
                        sub.isPublic
                          ? "border-ink bg-surface text-ink"
                          : "border-rule text-muted"
                      }`}
                    >
                      {sub.isPublic ? "PUBLIC" : "PRIVATE"}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
