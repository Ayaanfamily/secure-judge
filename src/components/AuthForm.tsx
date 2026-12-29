"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/contests";

  const [identifier, setIdentifier] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login" ? { identifier, password } : { username, email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }

      const safeNext = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/contests";
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-8 md:py-16">
      <div className="border border-ink bg-white p-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted mb-2">
          {mode === "login" ? "Contestant Access" : "Create Account"}
        </p>
        <h1 className="font-serif text-4xl leading-tight tracking-[-0.015em] text-ink mb-6">
          {mode === "login" ? "Sign in" : "Register"}
        </h1>

        {error && (
          <div className="border border-failed-ink bg-failed text-failed-ink px-3 py-2 font-mono text-xs mb-5">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "login" ? (
            <div>
              <label htmlFor="identifier" className="editorial-label">
                Username or Email
              </label>
              <input
                id="identifier"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="handle or email@domain.com"
                className="editorial-input"
              />
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="username" className="editorial-label">
                  Handle
                </label>
                <input
                  id="username"
                  type="text"
                  required
                  minLength={3}
                  maxLength={24}
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. a_jain"
                  className="editorial-input"
                />
              </div>
              <div>
                <label htmlFor="email" className="editorial-label">
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="editorial-input"
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="password" className="editorial-label">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={mode === "register" ? 6 : 1}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="editorial-input"
            />
          </div>

          <button type="submit" disabled={loading} className="editorial-btn w-full py-2.5 mt-2">
            {loading
              ? "Please wait..."
              : mode === "login"
              ? "Sign in to judge"
              : "Create contestant account"}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-rule font-mono text-[11px] uppercase tracking-[0.08em] text-muted flex items-center justify-between">
          {mode === "login" ? (
            <>
              <span>No account yet?</span>
              <Link href="/register" className="text-ink underline underline-offset-4">
                Register &rarr;
              </Link>
            </>
          ) : (
            <>
              <span>Already registered?</span>
              <Link href="/login" className="text-ink underline underline-offset-4">
                Sign in &rarr;
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
