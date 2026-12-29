import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, lo: number, hi: number): number {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function uniqueInts(rng: () => number, count: number, maxVal: number): number[] {
  const set = new Set<number>();
  while (set.size < count) set.add(randInt(rng, 1, maxVal));
  return [...set];
}

// =========================================================================
// P1: Problem Setter (NOI 2024 Finals) — Reference Solver
// =========================================================================
function solveProblemSetter(
  contests: Array<[number, number]>,
  problems: Array<[number, number]>
): string {
  const sortedC = [...contests].sort((a, b) => a[0] - b[0]);
  const sortedP = [...problems].sort((a, b) => a[0] - b[0]);
  let ci = 0;
  let bestS = -Infinity;
  let ans = 0n;
  for (const [q, d] of sortedP) {
    while (ci < sortedC.length && sortedC[ci][0] <= q) {
      if (sortedC[ci][1] > bestS) bestS = sortedC[ci][1];
      ci++;
    }
    if (bestS > -Infinity) {
      const gain = BigInt(bestS) - BigInt(d);
      if (gain > 0n) ans += gain;
    }
  }
  return ans.toString();
}

function fmtP1(contests: Array<[number, number]>, problems: Array<[number, number]>) {
  const lines = [`${contests.length} ${problems.length}`];
  for (const [m, s] of contests) lines.push(`${m} ${s}`);
  for (const [q, d] of problems) lines.push(`${q} ${d}`);
  return {
    input: lines.join("\n") + "\n",
    expectedOutput: solveProblemSetter(contests, problems) + "\n",
  };
}

// =========================================================================
// P2: Monsters (NOI 2025 Finals) — Exact Reference Solver
// =========================================================================
function solveMonsters(monsters: Array<[number, number]>, mines: number[]): string {
  const ms = [...monsters].sort((a, b) => a[0] - b[0]);
  const xs = [...mines].sort((a, b) => a - b);
  const n = ms.length;
  const k = xs.length;

  if (k <= 12) {
    let best = 0n;
    for (const [, h] of ms) best += BigInt(h);
    for (let mask = 1; mask < 1 << k; mask++) {
      let cost = 0n;
      const chosen: number[] = [];
      for (let j = 0; j < k; j++) {
        if ((mask >> j) & 1) {
          chosen.push(xs[j]);
          cost += 1n;
        }
      }
      if (cost >= best) continue;
      let p = 0;
      for (let i = 0; i < n; i++) {
        const a = ms[i][0];
        let c = BigInt(ms[i][1]);
        while (p + 1 < chosen.length && Math.abs(chosen[p + 1] - a) <= Math.abs(chosen[p] - a)) {
          p++;
        }
        const d = BigInt(Math.abs(chosen[p] - a));
        if (d < c) c = d;
        cost += c;
        if (cost >= best) break;
      }
      if (cost < best) best = cost;
    }
    return best.toString();
  }

  const INF = BigInt(1e18);
  const dp = new Array<bigint>(k).fill(INF);
  for (let j = 0; j < k; j++) {
    let cost = 1n;
    for (let i = 0; i < n; i++) {
      const [a, h] = ms[i];
      if (a > xs[j]) break;
      const d = BigInt(xs[j] - a);
      cost += d < BigInt(h) ? d : BigInt(h);
    }
    dp[j] = cost;
    for (let prev = 0; prev < j; prev++) {
      let mid = 0n;
      for (let i = 0; i < n; i++) {
        const [a, h] = ms[i];
        if (a <= xs[prev]) continue;
        if (a > xs[j]) break;
        const md = Math.min(a - xs[prev], xs[j] - a);
        mid += BigInt(md < h ? md : h);
      }
      const cand = dp[prev] + mid + 1n;
      if (cand < dp[j]) dp[j] = cand;
    }
  }
  let ans = 0n;
  for (const [, h] of ms) ans += BigInt(h);
  for (let j = 0; j < k; j++) {
    let tail = 0n;
    for (let i = n - 1; i >= 0; i--) {
      const [a, h] = ms[i];
      if (a <= xs[j]) break;
      const d = BigInt(a - xs[j]);
      tail += d < BigInt(h) ? d : BigInt(h);
    }
    if (dp[j] + tail < ans) ans = dp[j] + tail;
  }
  return ans.toString();
}

function fmtP2(monsters: Array<[number, number]>, mines: number[]) {
  const lines = [`${monsters.length} ${mines.length}`];
  for (const [a, h] of monsters) lines.push(`${a} ${h}`);
  lines.push(mines.join(" "));
  return {
    input: lines.join("\n") + "\n",
    expectedOutput: solveMonsters(monsters, mines) + "\n",
  };
}

// =========================================================================
// P3: Flooding (NOI 2025 Finals) — Exact Reference Solver
// =========================================================================
function solveFlooding(grid: string[]): string {
  const h = grid.length;
  const w = grid[0].length;
  const dr = [-1, 1, 0, 0];
  const dc = [0, 0, -1, 1];
  const totalCells = h * w;
  const bCount = new Int32Array(totalCells);
  const bStamp = new Int32Array(totalCells);
  const flooded = new Int32Array(totalCells);
  const queue = new Int32Array(totalCells);
  let cur = 0;
  let ans = 0n;

  for (let sr = 0; sr < h; sr++) {
    for (let sc = 0; sc < w; sc++) {
      if (grid[sr][sc] !== "0") continue;
      cur++;
      let qh = 0;
      let qt = 0;
      const start = sr * w + sc;
      flooded[start] = cur;
      queue[qt++] = start;
      while (qh < qt) {
        const u = queue[qh++];
        const r = Math.floor(u / w);
        const c = u - r * w;
        for (let d = 0; d < 4; d++) {
          const nr = r + dr[d];
          const nc = c + dc[d];
          if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
          const v = nr * w + nc;
          if (flooded[v] === cur) continue;
          if (grid[nr][nc] === "0") {
            flooded[v] = cur;
            queue[qt++] = v;
          } else {
            if (bStamp[v] !== cur) {
              bStamp[v] = cur;
              bCount[v] = 1;
            } else {
              bCount[v]++;
              if (bCount[v] === 2) {
                flooded[v] = cur;
                queue[qt++] = v;
              }
            }
          }
        }
      }
      ans += BigInt(qt);
    }
  }
  return ans.toString();
}

function fmtP3(grid: string[]) {
  return {
    input: `${grid.length} ${grid[0].length}\n${grid.join("\n")}\n`,
    expectedOutput: solveFlooding(grid) + "\n",
  };
}

// =========================================================================
// LaTeX PDF Templates (exact INOI-style expanded subtasks)
// =========================================================================
const texP1 = String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[margin=0.8in]{geometry}
\usepackage{amsmath,amssymb,booktabs,enumitem}
\title{\textbf{Problem P1: Problem Setter}\\\large SG NOI $\times$ INOI Mock \#1}
\date{}
\begin{document}
\maketitle
\section*{Problem Statement}
You have $C$ contests and $P$ problems.
\begin{itemize}[leftmargin=1.5em]
  \item Contest $i$ ($1 \le i \le C$) requires a minimum problem quality of $m_i$ and gives a satisfaction gain of $s_i$.
  \item Problem $j$ ($1 \le j \le P$) has quality $q_j$ and incurs a preparation loss of $d_j$.
\end{itemize}
You may submit each problem to \textbf{at most one} contest $i$ such that $m_i \le q_j$. Each contest may accept \textbf{any number} of problems (including zero). Submitting problem $j$ to contest $i$ changes your total satisfaction by $s_i - d_j$.
Find the \textbf{maximum total satisfaction} achievable (you may choose to submit nothing, achieving $0$).

\section*{Input Format}
\begin{itemize}[leftmargin=1.5em]
  \item First line: two integers $C$ and $P$.
  \item Next $C$ lines: two integers $m_i$ and $s_i$.
  \item Next $P$ lines: two integers $q_j$ and $d_j$.
\end{itemize}

\section*{Output Format}
Print a single integer --- the maximum total satisfaction.

\section*{Subtasks (100 points)}
\begin{center}
\begin{tabular}{@{}rcl@{}}
\toprule
\textbf{Subtask} & \textbf{Points} & \textbf{Additional Constraints} \\ \midrule
1 & 6  & $d_j = 0$ for all $j$ \\
2 & 8  & $C, P \le 10$ \\
3 & 12 & $C, P \le 1000$ \\
4 & 12 & All $m_i$ are equal \\
5 & 14 & All $s_i$ are equal \\
6 & 16 & $C, P \le 4000$ \\
7 & 12 & $s_i \le 100$ for all $i$ \\
8 & 20 & No additional constraints (scaled for judge I/O) \\ \bottomrule
\end{tabular}
\end{center}
\end{document}
`;

const texP2 = String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[margin=0.8in]{geometry}
\usepackage{amsmath,amssymb,booktabs,enumitem}
\title{\textbf{Problem P2: Monsters}\\\large SG NOI $\times$ INOI Mock \#1}
\date{}
\begin{document}
\maketitle
\section*{Problem Statement}
Penguinland is an infinite number line with $n$ monsters. The $i$-th monster is initially at position $a_i$ with health $h_i$. All $a_i$ are distinct.

Brian has planted $k$ mines at distinct positions $x_1, x_2, \dots, x_k$. Detonating a mine destroys all monsters standing on that position, and costs $1$ dollar per detonation. Each mine can be detonated any number of times.

Brian can also perform two operations, each costing $1$ dollar:
\begin{itemize}[leftmargin=1.5em]
  \item Move a monster left or right by $1$ unit along the number line.
  \item Increase or decrease a monster's health by $1$.
\end{itemize}
A monster is defeated if its health reaches $0$ or it is destroyed by a mine. Find the \textbf{minimum cost (in dollars)} needed to defeat all monsters.

\section*{Input Format}
\begin{itemize}[leftmargin=1.5em]
  \item First line: two integers $n$ and $k$.
  \item Next $n$ lines: two integers $a_i$ and $h_i$.
  \item Last line: $k$ space-separated integers $x_1, x_2, \dots, x_k$.
\end{itemize}

\section*{Output Format}
Print a single integer --- the minimum cost to defeat all monsters.

\section*{Subtasks (100 points)}
\begin{center}
\begin{tabular}{@{}rcl@{}}
\toprule
\textbf{Subtask} & \textbf{Points} & \textbf{Additional Constraints} \\ \midrule
1 & 6  & $k = 1$ \\
2 & 6  & $k = 2$ \\
3 & 8  & $n, k \le 18$ \\
4 & 10 & $h_i = 10^9$ for all $i$ \\
5 & 14 & $h_i = 1$ for all $i$ \\
6 & 16 & $n, k \le 120$ \\
7 & 18 & $n, k \le 200$ \\
8 & 22 & No additional constraints (scaled for judge I/O) \\ \bottomrule
\end{tabular}
\end{center}
\end{document}
`;

const texP3 = String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[margin=0.8in]{geometry}
\usepackage{amsmath,amssymb,booktabs,enumitem}
\title{\textbf{Problem P3: Flooding}\\\large SG NOI $\times$ INOI Mock \#1}
\date{}
\begin{document}
\maketitle
\section*{Problem Statement}
Pavementland is an $h \times w$ grid of cells. Each cell is either empty (\texttt{0}) or contains a building (\texttt{1}). At least one cell is empty.

Initially, one empty cell $(r, c)$ becomes flooded. Then water spreads according to the following rules:
\begin{itemize}[leftmargin=1.5em]
  \item If an \textbf{empty} cell is adjacent (shares an edge) to \textbf{at least 1} flooded cell, it becomes flooded.
  \item If a \textbf{building} cell is adjacent to \textbf{at least 2} flooded cells, the building collapses and becomes flooded.
\end{itemize}
Let $f(r, c)$ be the number of cells that become flooded if $(r, c)$ is initially flooded. Determine the \textbf{sum of $f(r, c)$ over all empty cells $(r, c)$}.

\section*{Input Format}
\begin{itemize}[leftmargin=1.5em]
  \item First line: two integers $h$ and $w$.
  \item Next $h$ lines: a binary string of length $w$ (\texttt{0} = empty, \texttt{1} = building).
\end{itemize}

\section*{Output Format}
Print a single integer --- the sum of $f(r, c)$ over all empty cells.

\section*{Subtasks (100 points)}
\begin{center}
\begin{tabular}{@{}rcl@{}}
\toprule
\textbf{Subtask} & \textbf{Points} & \textbf{Additional Constraints} \\ \midrule
1 & 6  & $h = 1$ \\
2 & 8  & $h, w \le 10$ \\
3 & 12 & $h, w \le 20$ \\
4 & 14 & $h, w \le 30$ \\
5 & 16 & No two buildings are adjacent \\
6 & 20 & $h, w \le 40$ \\
7 & 24 & No additional constraints (scaled for judge I/O) \\ \bottomrule
\end{tabular}
\end{center}
\end{document}
`;

async function main() {
  const now = new Date();
  const end = new Date(now.getTime() + 5 * 60 * 60 * 1000);

  const contest = await prisma.contest.upsert({
    where: { slug: "sgnoi-inoi-mock-1" },
    update: {},
    create: {
      slug: "sgnoi-inoi-mock-1",
      title: "SG NOI × INOI Mock #1",
      description:
        "3-problem INOI-calibrated mock contest built from Singapore NOI problems with expanded flat-scoring subtasks and heavy test suites.",
      startTime: now,
      endTime: end,
      isPublic: true,
    },
  });

  // Clean slate: delete ALL existing problems (cascades to subtasks & testcases)
  const deleted = await prisma.problem.deleteMany({ where: { contestId: contest.id } });
  console.log(`Cleared ${deleted.count} existing problem(s) in ${contest.slug}.`);

  const rng = mulberry32(20261229);

  // ---------------- Seed P1: Problem Setter (45 testcases) ----------------
  const p1 = await prisma.problem.create({
    data: {
      contestId: contest.id,
      code: "P1",
      title: "Problem Setter",
      order: 1,
      timeLimitMs: 2000,
      memoryLimitMb: 256,
      maxScore: 100,
      statementMd: "Problem Setter (NOI 2024 Finals — INOI-Calibrated). See attached PDF for full statement and subtasks.",
    },
  });

  const randP1 = (
    c: number,
    p: number,
    opts?: { maxM?: number; maxS?: number; maxD?: number; fixedM?: number; fixedS?: number; zeroD?: boolean }
  ) => {
    const maxM = opts?.maxM ?? 1_000_000_000;
    const maxS = opts?.maxS ?? 1_000_000_000;
    const maxD = opts?.maxD ?? 1_000_000_000;
    const cs: Array<[number, number]> = Array.from({ length: c }, () => [
      opts?.fixedM ?? randInt(rng, 1, maxM),
      opts?.fixedS ?? randInt(rng, 1, maxS),
    ]);
    const ps: Array<[number, number]> = Array.from({ length: p }, () => [
      randInt(rng, 1, maxM),
      opts?.zeroD ? 0 : randInt(rng, 0, maxD),
    ]);
    return fmtP1(cs, ps);
  };

  const p1Subtasks = [
    {
      number: 1, title: "d[j] = 0 for all j", points: 6,
      cases: [
        { ...fmtP1([[2, 10], [5, 25], [8, 15]], [[1, 0], [4, 0], [6, 0], [9, 0]]), isSample: true },
        fmtP1([[1, 1]], [[1, 0]]),
        fmtP1([[10, 100]], [[5, 0], [9, 0]]),
        randP1(100, 100, { zeroD: true, maxM: 500, maxS: 1000 }),
        randP1(500, 500, { zeroD: true, maxM: 10000, maxS: 1_000_000_000 }),
      ],
    },
    {
      number: 2, title: "C, P <= 10", points: 8,
      cases: [
        fmtP1([[10, 5]], [[5, 1], [9, 0]]),
        fmtP1([[1, 100], [1, 50]], [[1, 10], [1, 101]]),
        randP1(10, 10, { maxM: 20, maxS: 100, maxD: 100 }),
        randP1(10, 10, { maxM: 5, maxS: 1_000_000_000, maxD: 1_000_000_000 }),
        randP1(10, 10, { maxM: 1000, maxS: 1000, maxD: 500 }),
        randP1(7, 10, { maxM: 10, maxS: 50, maxD: 25 }),
      ],
    },
    {
      number: 3, title: "C, P <= 1000", points: 12,
      cases: [
        randP1(500, 500, { maxM: 1000, maxS: 100000, maxD: 100000 }),
        randP1(1000, 1000, { maxM: 100000, maxS: 100000, maxD: 100000 }),
        randP1(800, 1000, { maxM: 50, maxS: 1_000_000_000, maxD: 1_000_000_000 }),
        randP1(1000, 800, { maxM: 1_000_000_000, maxS: 100000, maxD: 50000 }),
        randP1(1000, 1000, { maxM: 10, maxS: 1000, maxD: 1000 }),
        randP1(999, 999, { maxM: 1_000_000, maxS: 1000000, maxD: 900000 }),
      ],
    },
    {
      number: 4, title: "All m[i] are equal", points: 12,
      cases: [
        randP1(500, 500, { fixedM: 1, maxM: 10, maxS: 10000, maxD: 10000 }),
        randP1(1000, 1000, { fixedM: 500, maxM: 1000, maxS: 1000000, maxD: 1000000 }),
        randP1(1500, 1500, { fixedM: 999, maxM: 1000, maxS: 1_000_000_000, maxD: 1_000_000_000 }),
        randP1(2000, 2000, { fixedM: 500_000, maxM: 1_000_000, maxS: 1_000_000_000, maxD: 500_000 }),
        randP1(1000, 2000, { fixedM: 10, maxM: 10, maxS: 100, maxD: 100 }),
      ],
    },
    {
      number: 5, title: "All s[i] are equal", points: 14,
      cases: [
        randP1(500, 500, { fixedS: 100, maxM: 1000, maxS: 100, maxD: 200 }),
        randP1(1500, 1500, { fixedS: 50000, maxM: 100000, maxS: 50000, maxD: 100000 }),
        randP1(2000, 2000, { fixedS: 1_000_000_000, maxM: 1_000_000_000, maxS: 1_000_000_000, maxD: 1_000_000_000 }),
        randP1(1500, 2000, { fixedS: 1, maxM: 5000, maxS: 1, maxD: 2 }),
        randP1(2000, 1500, { fixedS: 777, maxM: 10000, maxS: 777, maxD: 500 }),
      ],
    },
    {
      number: 6, title: "C, P <= 4000", points: 16,
      cases: [
        randP1(3000, 3000, { maxM: 1_000_000_000, maxS: 1_000_000_000, maxD: 1_000_000_000 }),
        randP1(4000, 4000, { maxM: 1_000_000_000, maxS: 1_000_000_000, maxD: 1_000_000_000 }),
        randP1(4000, 4000, { maxM: 100, maxS: 1_000_000_000, maxD: 500_000_000 }),
        randP1(4000, 3500, { maxM: 1_000_000, maxS: 1_000_000, maxD: 1_000_000 }),
        randP1(3500, 4000, { maxM: 5000, maxS: 10000, maxD: 9000 }),
      ],
    },
    {
      number: 7, title: "s[i] <= 100 for all i", points: 12,
      cases: [
        randP1(1000, 1000, { maxM: 10000, maxS: 100, maxD: 120 }),
        randP1(2500, 2500, { maxM: 1_000_000, maxS: 100, maxD: 150 }),
        randP1(3000, 3000, { maxM: 1_000_000_000, maxS: 100, maxD: 100 }),
        randP1(3000, 3000, { maxM: 1000, maxS: 100, maxD: 50 }),
        randP1(2000, 3000, { maxM: 500, maxS: 1, maxD: 2 }),
      ],
    },
    {
      number: 8, title: "Full constraints (stress)", points: 20,
      cases: [
        randP1(5000, 5000, { maxM: 1_000_000_000, maxS: 1_000_000_000, maxD: 1_000_000_000 }),
        randP1(5000, 5000, { maxM: 1_000_000_000, maxS: 1_000_000_000, maxD: 0 }),
        randP1(5000, 5000, { maxM: 5000, maxS: 1_000_000_000, maxD: 1_000_000_000 }),
        randP1(4500, 5000, { maxM: 1_000_000_000, maxS: 1000000000, maxD: 500000000 }),
        randP1(5000, 4500, { maxM: 1_000_000_000, maxS: 1000, maxD: 1000 }),
        fmtP1(
          Array.from({ length: 4000 }, (_, i) => [i + 1, i + 1]),
          Array.from({ length: 4000 }, (_, i) => [i + 1, 0])
        ),
        fmtP1(
          Array.from({ length: 4000 }, (_, i) => [i + 1, 4000 - i]),
          Array.from({ length: 4000 }, (_, i) => [i + 1, 1000])
        ),
      ],
    },
  ];

  // ---------------- Seed P2: Monsters (42 testcases) ----------------
  const p2 = await prisma.problem.create({
    data: {
      contestId: contest.id,
      code: "P2",
      title: "Monsters",
      order: 2,
      timeLimitMs: 2000,
      memoryLimitMb: 256,
      maxScore: 100,
      statementMd: "Monsters (NOI 2025 Finals — INOI-Calibrated). See attached PDF for full statement and subtasks.",
    },
  });

  const randP2 = (n: number, k: number, maxPos: number, fixedH?: number, maxH = 1000) => {
    const pos = uniqueInts(rng, n, maxPos);
    const mines = uniqueInts(rng, k, maxPos);
    const ms: Array<[number, number]> = pos.map((a) => [a, fixedH ?? randInt(rng, 1, maxH)]);
    return fmtP2(ms, mines);
  };

  const p2Subtasks = [
    {
      number: 1, title: "k = 1", points: 6,
      cases: [
        { ...fmtP2([[2, 2], [4, 5], [5, 4]], [5]), isSample: true },
        fmtP2([[10, 1]], [10]),
        randP2(30, 1, 200, undefined, 100),
        randP2(100, 1, 1000, undefined, 500),
        randP2(200, 1, 1_000_000, undefined, 1_000_000),
      ],
    },
    {
      number: 2, title: "k = 2", points: 6,
      cases: [
        { ...fmtP2([[7, 7], [6, 3], [10, 4], [4, 4], [9, 1]], [7, 10]), isSample: true },
        randP2(20, 2, 100, undefined, 50),
        randP2(80, 2, 500, undefined, 200),
        randP2(150, 2, 10000, undefined, 5000),
        randP2(200, 2, 1_000_000, undefined, 1_000_000),
      ],
    },
    {
      number: 3, title: "n, k <= 18", points: 8,
      cases: [
        { ...fmtP2([[19, 10], [3, 5], [1, 2], [6, 3], [17, 2], [20, 3], [8, 2], [12, 3], [14, 2], [15, 1]], [40, 13, 6, 14, 37]), isSample: true },
        randP2(10, 6, 50, undefined, 30),
        randP2(15, 8, 100, undefined, 50),
        randP2(18, 10, 100, undefined, 50),
        randP2(18, 12, 200, undefined, 100),
        randP2(18, 12, 1000, undefined, 500),
      ],
    },
    {
      number: 4, title: "h[i] = 10^9 for all i", points: 10,
      cases: [
        randP2(25, 8, 300, 1_000_000_000),
        randP2(50, 10, 1000, 1_000_000_000),
        randP2(80, 11, 5000, 1_000_000_000),
        randP2(120, 12, 10000, 1_000_000_000),
        randP2(150, 12, 1_000_000, 1_000_000_000),
      ],
    },
    {
      number: 5, title: "h[i] = 1 for all i", points: 14,
      cases: [
        randP2(30, 8, 200, 1),
        randP2(60, 10, 500, 1),
        randP2(100, 12, 1000, 1),
        randP2(150, 12, 1000, 1),
        randP2(200, 12, 500, 1),
      ],
    },
    {
      number: 6, title: "n, k <= 120", points: 16,
      cases: [
        randP2(80, 10, 1000, undefined, 500),
        randP2(100, 11, 2000, undefined, 1000),
        randP2(120, 12, 2000, undefined, 500),
        randP2(120, 12, 10000, undefined, 5000),
        randP2(120, 12, 50000, undefined, 10000),
      ],
    },
    {
      number: 7, title: "n, k <= 200", points: 18,
      cases: [
        randP2(150, 11, 3000, undefined, 1000),
        randP2(180, 12, 5000, undefined, 2000),
        randP2(200, 12, 5000, undefined, 1000),
        randP2(200, 12, 50000, undefined, 10000),
        randP2(200, 12, 1_000_000, undefined, 1_000_000),
      ],
    },
    {
      number: 8, title: "Full constraints (stress)", points: 22,
      cases: [
        randP2(250, 12, 10000, undefined, 2000),
        randP2(300, 12, 10000, undefined, 2000),
        randP2(300, 12, 1_000_000, undefined, 500_000),
        randP2(300, 12, 1_000_000_000, undefined, 1_000_000_000),
        randP2(300, 12, 500, undefined, 10),
        randP2(280, 12, 5000, undefined, 100000),
      ],
    },
  ];

  // ---------------- Seed P3: Flooding (38 testcases) ----------------
  const p3 = await prisma.problem.create({
    data: {
      contestId: contest.id,
      code: "P3",
      title: "Flooding",
      order: 3,
      timeLimitMs: 2000,
      memoryLimitMb: 256,
      maxScore: 100,
      statementMd: "Flooding (NOI 2025 Finals — INOI-Calibrated). See attached PDF for full statement and subtasks.",
    },
  });

  const makeGrid = (h: number, w: number, probOne: number): string[] => {
    const rows: string[] = [];
    let hasZero = false;
    for (let r = 0; r < h; r++) {
      let row = "";
      for (let c = 0; c < w; c++) {
        const ch = rng() < probOne ? "1" : "0";
        if (ch === "0") hasZero = true;
        row += ch;
      }
      rows.push(row);
    }
    if (!hasZero) rows[0] = "0" + rows[0].slice(1);
    return rows;
  };

  const makeSparseGrid = (h: number, w: number, prob = 0.65): string[] => {
    const rows: string[] = [];
    for (let r = 0; r < h; r++) {
      let row = "";
      for (let c = 0; c < w; c++) {
        row += (r + c) % 2 === 1 && rng() < prob ? "1" : "0";
      }
      rows.push(row);
    }
    return rows;
  };

  const p3Subtasks = [
    {
      number: 1, title: "h = 1", points: 6,
      cases: [
        { ...fmtP3(["1101011100"]), isSample: true },
        fmtP3(["0"]),
        fmtP3(["0000000000"]),
        fmtP3(makeGrid(1, 30, 0.5)),
        fmtP3(makeGrid(1, 80, 0.6)),
        fmtP3(makeGrid(1, 150, 0.45)),
      ],
    },
    {
      number: 2, title: "h, w <= 10", points: 8,
      cases: [
        { ...fmtP3(["000", "011", "010"]), isSample: true },
        { ...fmtP3(["00101", "01011", "11010", "01101", "11000"]), isSample: true },
        fmtP3(makeGrid(6, 6, 0.5)),
        fmtP3(makeGrid(8, 8, 0.65)),
        fmtP3(makeGrid(10, 10, 0.55)),
        fmtP3(makeGrid(10, 10, 0.3)),
      ],
    },
    {
      number: 3, title: "h, w <= 20", points: 12,
      cases: [
        fmtP3(makeGrid(15, 15, 0.5)),
        fmtP3(makeGrid(18, 20, 0.6)),
        fmtP3(makeGrid(20, 20, 0.55)),
        fmtP3(makeGrid(20, 20, 0.7)),
        fmtP3(makeGrid(20, 20, 0.4)),
      ],
    },
    {
      number: 4, title: "h, w <= 30", points: 14,
      cases: [
        fmtP3(makeGrid(25, 25, 0.55)),
        fmtP3(makeGrid(28, 30, 0.6)),
        fmtP3(makeGrid(30, 30, 0.58)),
        fmtP3(makeGrid(30, 30, 0.7)),
        fmtP3(makeGrid(30, 30, 0.45)),
      ],
    },
    {
      number: 5, title: "No two buildings are adjacent", points: 16,
      cases: [
        fmtP3(makeSparseGrid(10, 10, 0.8)),
        fmtP3(makeSparseGrid(15, 15, 0.7)),
        fmtP3(makeSparseGrid(20, 20, 0.65)),
        fmtP3(makeSparseGrid(25, 25, 0.7)),
        fmtP3(makeSparseGrid(30, 30, 0.6)),
      ],
    },
    {
      number: 6, title: "h, w <= 40", points: 20,
      cases: [
        fmtP3(makeGrid(35, 35, 0.55)),
        fmtP3(makeGrid(38, 40, 0.6)),
        fmtP3(makeGrid(40, 40, 0.58)),
        fmtP3(makeGrid(40, 40, 0.68)),
        fmtP3(makeGrid(40, 40, 0.5)),
      ],
    },
    {
      number: 7, title: "Full constraints (stress)", points: 24,
      cases: [
        fmtP3(makeGrid(45, 45, 0.6)),
        fmtP3(makeGrid(50, 50, 0.58)),
        fmtP3(makeGrid(50, 50, 0.65)),
        fmtP3(makeGrid(50, 50, 0.72)),
        fmtP3(makeGrid(50, 50, 0.5)),
        fmtP3(makeGrid(50, 50, 0.9)),
      ],
    },
  ];

  const insertSubtasks = async (problemId: string, label: string, list: typeof p1Subtasks) => {
    let totalCases = 0;
    for (const st of list) {
      const subtask = await prisma.subtask.create({
        data: { problemId, number: st.number, title: st.title, points: st.points },
      });
      for (let i = 0; i < st.cases.length; i++) {
        await prisma.testCase.create({
          data: {
            subtaskId: subtask.id,
            order: i + 1,
            input: st.cases[i].input,
            expectedOutput: st.cases[i].expectedOutput,
            isSample: Boolean((st.cases[i] as { isSample?: boolean }).isSample),
          },
        });
        totalCases++;
      }
    }
    console.log(`Seeded ${label}: ${list.length} subtasks, ${totalCases} testcases.`);
  };

  await insertSubtasks(p1.id, "P1 (Problem Setter)", p1Subtasks);
  await insertSubtasks(p2.id, "P2 (Monsters)", p2Subtasks);
  await insertSubtasks(p3.id, "P3 (Flooding)", p3Subtasks);

  // ---------------- Write LaTeX .tex files (+ compile & attach if pdflatex exists) ----------------
  const outDir = path.join(os.homedir(), "Downloads", "fudge-mock-pdfs");
  fs.mkdirSync(outDir, { recursive: true });

  const texSpecs = [
    { code: "P1", id: p1.id, base: "P1_problemsetter", content: texP1 },
    { code: "P2", id: p2.id, base: "P2_monsters", content: texP2 },
    { code: "P3", id: p3.id, base: "P3_flooding", content: texP3 },
  ];

  let hasPdflatex = false;
  try {
    execSync("command -v pdflatex", { stdio: "ignore" });
    hasPdflatex = true;
  } catch {
    hasPdflatex = false;
  }

  for (const spec of texSpecs) {
    const texPath = path.join(outDir, `${spec.base}.tex`);
    fs.writeFileSync(texPath, spec.content, "utf8");
    console.log(`Wrote ${texPath}`);
    if (hasPdflatex) {
      execSync(`pdflatex -interaction=nonstopmode -output-directory="${outDir}" "${texPath}"`, {
        stdio: "ignore",
      });
      const pdfPath = path.join(outDir, `${spec.base}.pdf`);
      if (fs.existsSync(pdfPath)) {
        const bytes = fs.readFileSync(pdfPath);
        await prisma.problem.update({
          where: { id: spec.id },
          data: { pdfName: `${spec.base}.pdf`, pdfMime: "application/pdf", pdfBytes: bytes },
        });
        console.log(`Compiled & attached ${spec.base}.pdf -> ${spec.code} (${bytes.length} bytes)`);
      }
    }
  }

  if (!hasPdflatex) {
    console.log(
      `\npdflatex not found on your Mac. Your 3 clean .tex files are saved in:\n  ${outDir}\nUpload them to Overleaf (overleaf.com), download the PDFs, and attach them in Admin -> Problems & PDF.`
    );
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
