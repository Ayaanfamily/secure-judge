import type { Language } from "@/lib/types";
import { normalizeOutput } from "@/lib/contest-utils";
import type { RunCaseResult } from "@/lib/runner";

interface Judge0Response {
  token?: string;
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | null;
  memory?: number | null;
  status?: { id: number; description: string };
}

function getJudge0BaseUrl(): string {
  const raw = (process.env.JUDGE0_URL || process.env.JUDGE0_API_URL || "").trim();
  if (!raw) {
    throw new Error('JUDGE0_URL is required when RUNNER_MODE="judge0".');
  }
  return raw.replace(/\/+$/, "");
}

function getJudge0Headers(): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  const authToken = process.env.JUDGE0_AUTH_TOKEN?.trim();
  const rapidKey = process.env.JUDGE0_RAPIDAPI_KEY?.trim();
  const rapidHost = process.env.JUDGE0_RAPIDAPI_HOST?.trim();

  if (authToken) {
    headers["X-Auth-Token"] = authToken;
  }
  if (rapidKey) {
    headers["X-RapidAPI-Key"] = rapidKey;
    headers["X-RapidAPI-Host"] = rapidHost || "judge0-ce.p.rapidapi.com";
  }

  return headers;
}

function getJudge0LanguageId(language: Language): number {
  if (language === "CPP") {
    return Number(process.env.JUDGE0_CPP_ID || "54");
  }
  return Number(process.env.JUDGE0_PYTHON_ID || "71");
}

function toBase64(text: string): string {
  return Buffer.from(text, "utf8").toString("base64");
}

function fromBase64(value: string | null | undefined): string {
  if (!value) return "";
  try {
    return Buffer.from(value.replace(/\s+/g, ""), "base64").toString("utf8");
  } catch {
    return String(value);
  }
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  maxRetries = 3
): Promise<Response> {
  let attempt = 0;
  while (true) {
    const res = await fetch(url, { ...init, cache: "no-store" });
    if (res.status !== 429) {
      return res;
    }

    if (attempt >= maxRetries) {
      const retryBody = await res.text().catch(() => "");
      throw new Error(
        `Judge API rate limit (HTTP 429) persisted after ${maxRetries} retries.${
          retryBody ? ` Provider message: ${retryBody.slice(0, 200)}` : ""
        }`
      );
    }

    const retryAfterHeader = res.headers.get("retry-after");
    const parsedRetryAfter = retryAfterHeader ? Number(retryAfterHeader) : NaN;
    const backoffMs = Number.isFinite(parsedRetryAfter) && parsedRetryAfter > 0
      ? Math.min(5000, Math.round(parsedRetryAfter * 1000))
      : Math.min(4000, 600 * Math.pow(2, attempt));

    attempt += 1;
    await sleep(backoffMs);
  }
}

export async function runJudge0TestCase(
  language: Language,
  code: string,
  stdin: string,
  expectedOutput: string,
  timeLimitMs: number,
  memoryLimitMb: number
): Promise<{ result: RunCaseResult; compileError?: string }> {
  const baseUrl = getJudge0BaseUrl();
  const headers = getJudge0Headers();

  // Clamp limits safely for Judge0 CE / OnlineCompiler.io tiers
  const cpuTimeSec = Math.max(0.5, Math.min(5, timeLimitMs / 1000));
  const wallTimeSec = Math.max(cpuTimeSec + 1, Math.min(15, cpuTimeSec * 2.5));
  const memoryKbLimit = Math.max(32768, Math.min(512000, memoryLimitMb * 1024));

  const payload = {
    source_code: toBase64(code),
    language_id: getJudge0LanguageId(language),
    stdin: toBase64(stdin),
    cpu_time_limit: cpuTimeSec,
    wall_time_limit: wallTimeSec,
    memory_limit: memoryKbLimit,
  };

  const createRes = await fetchWithRetry(`${baseUrl}/submissions?base64_encoded=true&wait=true`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => "");
    throw new Error(
      `Judge0 submission request failed (HTTP ${createRes.status}): ${errText.slice(0, 300)}`
    );
  }

  let data = (await createRes.json()) as Judge0Response;

  // Poll if Judge0 returned In Queue (1) or Processing (2) with a token
  let pollAttempt = 0;
  const maxPolls = 20;
  while (
    data.token &&
    data.status &&
    (data.status.id === 1 || data.status.id === 2) &&
    pollAttempt < maxPolls
  ) {
    await sleep(Math.min(2000, 600 + pollAttempt * 150));
    const pollRes = await fetchWithRetry(
      `${baseUrl}/submissions/${encodeURIComponent(data.token)}?base64_encoded=true`,
      { method: "GET", headers }
    );
    if (!pollRes.ok) {
      const errText = await pollRes.text().catch(() => "");
      throw new Error(
        `Judge0 polling failed (HTTP ${pollRes.status}): ${errText.slice(0, 200)}`
      );
    }
    data = (await pollRes.json()) as Judge0Response;
    pollAttempt += 1;
  }

  const statusId = data.status?.id ?? 13;
  const timeMs =
    data.time !== null && data.time !== undefined && data.time !== ""
      ? Math.round(parseFloat(String(data.time)) * 1000)
      : null;
  const memoryKb = typeof data.memory === "number" ? Math.round(data.memory) : null;

  if (statusId === 1 || statusId === 2) {
    return {
      result: {
        status: "SYSTEM_ERROR",
        stdout: "",
        stderr: "",
        timeMs,
        memoryKb,
        message: "Judge timed out waiting for execution result.",
      },
    };
  }

  if (statusId === 6) {
    const compileError =
      fromBase64(data.compile_output) || data.status?.description || "Compilation Error";
    return {
      compileError: compileError.slice(0, 8000),
      result: {
        status: "CE",
        stdout: "",
        stderr: "",
        timeMs,
        memoryKb,
        message: "Compilation Error",
      },
    };
  }

  if (statusId === 5) {
    return {
      result: {
        status: "TLE",
        stdout: "",
        stderr: "",
        timeMs,
        memoryKb,
        message: `Exceeded ${timeLimitMs} ms limit.`,
      },
    };
  }

  if (statusId >= 7 && statusId <= 12) {
    const stderrText = fromBase64(data.stderr);
    return {
      result: {
        status: "RE",
        stdout: "",
        stderr: stderrText.slice(0, 1000),
        timeMs,
        memoryKb,
        message: data.status?.description || "Runtime Error",
      },
    };
  }

  if (statusId !== 3 && statusId !== 4) {
    const msg =
      fromBase64(data.message) ||
      fromBase64(data.stderr) ||
      data.status?.description ||
      "Judge system error";
    return {
      result: {
        status: "SYSTEM_ERROR",
        stdout: "",
        stderr: msg.slice(0, 1000),
        timeMs,
        memoryKb,
        message: data.status?.description || "Judge system error",
      },
    };
  }

  const actual = normalizeOutput(fromBase64(data.stdout));
  const expected = normalizeOutput(expectedOutput);

  if (actual === expected) {
    return {
      result: {
        status: "AC",
        stdout: actual,
        stderr: "",
        timeMs,
        memoryKb,
        message: "Accepted",
      },
    };
  }

  return {
    result: {
      status: "WA",
      stdout: "",
      stderr: "",
      timeMs,
      memoryKb,
      message: "Output differed from expected answer.",
    },
  };
}
