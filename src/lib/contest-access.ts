import { prisma } from "@/lib/prisma";

export function visibleContestsWhere(userId?: string, role?: string) {
  if (role === "ADMIN") return {};
  if (!userId) return { isPublic: true };
  return { OR: [{ isPublic: true }, { assignments: { some: { userId } } }] };
}

export async function canAccessContest(contestId: string, userId?: string, role?: string) {
  if (role === "ADMIN") return true;
  const contest = await prisma.contest.findUnique({
    where: { id: contestId },
    select: {
      isPublic: true,
      assignments: userId ? { where: { userId }, select: { id: true } } : false,
    },
  });
  if (!contest) return false;
  return contest.isPublic || Boolean(userId && Array.isArray(contest.assignments) && contest.assignments.length > 0);
}
