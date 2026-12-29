import { execFile, spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { Language, SubmissionStatus } from "@/lib/types";
import { normalizeOutput } from "@/lib/contest-utils";
import { runJudge0TestCase } from "@/lib/runners/judge0";

const execFileAsync = promisify(execFile);

export type RunnerMode = "local" | "judge0";

export function getRunnerMode(): RunnerMode {
  const mode = (process.env.RUNNER_MODE ?? "local").trim().toLowerCase();
  return mode === "judge0" ? "judge0" : "local";
}

export interface RunCaseResult {
  status: SubmissionStatus;
  stdout: string;
  stderr: string;
  timeMs: number | null;
  memoryKb: number | null;
  message: string;
}

export interface CompiledContext {
  mode: RunnerMode;
  language: Language;
  code: string;
  workDir?: string;
  binaryPath?: string;
  scriptPath?: string;
  compileError?: string;
  cleanup: () => Promise<void>;
}

export async function prepareRunnerContext(language: Language, code: string): Promise<CompiledContext> {
  const mode = getRunnerMode();

  if (mode === "judge0") {
    return {
      mode: "judge0",
      language,
      code,
      cleanup: async () => {},
    };
  }

  // Local Mac / dev runner using g++ and python3
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "secure-judge-"));
  const cleanup = async () => {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  };

  if (language === "CPP") {
    const sourcePath = path.join(workDir, "main.cpp");
    const binaryPath = path.join(workDir, "main");
    await fs.writeFile(sourcePath, code, "utf8");

    try {
      await execFileAsync(
        process.env.LOCAL_GPP_PATH || "g++",
        ["-O2", "-std=c++17", "-pipe", sourcePath, "-o", binaryPath],
        { timeout: 15000, maxBuffer: 1024 * 1024 }
      );
      return { mode: "local", language, code, workDir, binaryPath, cleanup };
    } catch (err: unknown) {
      const execErr = err as { stderr?: string; stdout?: string; message?: string };
      const compileError = (execErr.stderr || execErr.stdout || execErr.message || "Compilation failed").slice(0, 8000);
      return { mode: "local", language, code, workDir, compileError, cleanup };
    }
  }

  const scriptPath = path.join(workDir, "main.py");
  await fs.writeFile(scriptPath, code, "utf8");

  // Quick syntax check for Python so CE is reported cleanly
  try {
    await execFileAsync(
      process.env.LOCAL_PYTHON_PATH || "python3",
      ["-m", "py_compile", scriptPath],
      { timeout: 5000, maxBuffer: 512 * 1024 }
    );
  } catch (err: unknown) {
    const execErr = err as { stderr?: string; message?: string };
    return {
      mode: "local",
      language,
      code,
      workDir,
      compileError: (execErr.stderr || execErr.message || "Syntax error").slice(0, 8000),
      cleanup,
    };
  }

  return { mode: "local", language, code, workDir, scriptPath, cleanup };
}

async function runLocalTestCase(
  ctx: CompiledContext,
  stdin: string,
  expectedOutput: string,
  timeLimitMs: number
): Promise<RunCaseResult> {
  const command =
    ctx.language === "CPP" ? ctx.binaryPath! : process.env.LOCAL_PYTHON_PATH || "python3";
  const args = ctx.language === "CPP" ? [] : [ctx.scriptPath!];

  return new Promise<RunCaseResult>((resolve) => {
    const started = process.hrtime.bigint();
    let stdout = "";
    let stderr = "";
    let killedForTimeout = false;
    let settled = false;
    const maxOutputBytes = 4 * 1024 * 1024;

    const child = spawn(command, args, {
      cwd: ctx.workDir,
      stdio: ["pipe", "pipe", "pipe"],
      env: {
        NODE_ENV: process.env.NODE_ENV || "production",
        PATH: process.env.PATH || "/usr/bin:/bin:/opt/homebrew/bin",
      },
    });

    const timer = setTimeout(() => {
      killedForTimeout = true;
      child.kill("SIGKILL");
    }, Math.max(250, timeLimitMs + 100));

    child.stdout.on("data", (chunk: Buffer) => {
      if (stdout.length < maxOutputBytes) {
        stdout += chunk.toString("utf8");
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length < 64 * 1024) {
        stderr += chunk.toString("utf8");
      }
    });

    child.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        status: "SYSTEM_ERROR",
        stdout: "",
        stderr: err.message,
        timeMs: null,
        memoryKb: null,
        message: "Runner failed to start process.",
      });
    });

    child.on("close", (exitCode, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const elapsedMs = Math.round(Number(process.hrtime.bigint() - started) / 1_000_000);

      if (killedForTimeout || elapsedMs > timeLimitMs) {
        resolve({
          status: "TLE",
          stdout: "",
          stderr: "",
          timeMs: Math.max(elapsedMs, timeLimitMs),
          memoryKb: null,
          message: `Exceeded ${timeLimitMs} ms limit.`,
        });
        return;
      }

      if (signal || exitCode !== 0) {
        resolve({
          status: "RE",
          stdout: "",
          stderr: stderr.slice(0, 1000),
          timeMs: elapsedMs,
          memoryKb: null,
          message: signal ? `Terminated by signal ${signal}.` : `Exited with code ${exitCode}.`,
        });
        return;
      }

      const actual = normalizeOutput(stdout);
      const expected = normalizeOutput(expectedOutput);
      if (actual === expected) {
        resolve({
          status: "AC",
          stdout,
          stderr: "",
          timeMs: elapsedMs,
          memoryKb: null,
          message: "Accepted",
        });
      } else {
        resolve({
          status: "WA",
          stdout,
          stderr: "",
          timeMs: elapsedMs,
          memoryKb: null,
          message: "Output differed from expected answer.",
        });
      }
    });

    try {
      child.stdin.write(stdin);
      child.stdin.end();
    } catch {
      // Process may exit early on RE before stdin finishes
    }
  });
}

export async function runSingleTestCase(
  ctx: CompiledContext,
  stdin: string,
  expectedOutput: string,
  timeLimitMs: number,
  memoryLimitMb: number
): Promise<{ result: RunCaseResult; compileError?: string }> {
  if (ctx.mode === "judge0") {
    return runJudge0TestCase(
      ctx.language,
      ctx.code,
      stdin,
      expectedOutput,
      timeLimitMs,
      memoryLimitMb
    );
  }
  const result = await runLocalTestCase(ctx, stdin, expectedOutput, timeLimitMs);
  return { result };
}
