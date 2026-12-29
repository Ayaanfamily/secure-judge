"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { SessionUser } from "@/lib/types";

export function NavbarClient({ user }: { user: SessionUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const navLinkClass = (active: boolean) =>
    `font-sans text-[13px] tracking-[0.02em] py-1 border-b transition-colors ${
      active
        ? "border-ink text-ink font-medium"
        : "border-transparent text-muted hover:text-ink"
    }`;

  return (
    <header className="w-full border-b border-ink bg-paper sticky top-0 z-40">
      <div className="max-w-[1280px] mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8 min-w-0">
          <Link
            href="/contests"
            className="flex items-center gap-2.5 shrink-0 group"
          >
            <span className="inline-block w-2.5 h-2.5 bg-ink group-hover:bg-accepted transition-colors" />
            <span className="font-serif text-[22px] leading-none tracking-[-0.01em] text-ink font-medium">
              Secure Judge
            </span>
          </Link>

          <nav className="hidden sm:flex items-center gap-6">
            <Link
              href="/contests"
              className={navLinkClass(pathname.startsWith("/contests") || pathname === "/")}
            >
              Contests
            </Link>
            <Link
              href="/submissions"
              className={navLinkClass(pathname.startsWith("/submissions"))}
            >
              Submissions
            </Link>
            {user && (
              <Link
                href="/settings"
                className={navLinkClass(pathname.startsWith("/settings"))}
              >
                Settings
              </Link>
            )}
            {user?.role === "ADMIN" && (
              <Link
                href="/admin"
                className={navLinkClass(pathname.startsWith("/admin"))}
              >
                Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <>
              <div className="hidden md:flex items-center gap-2 border border-rule bg-surface px-2.5 py-1">
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink">
                  {user.username}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] px-1.5 py-0.5 border border-ink bg-paper text-ink">
                  {user.role}
                </span>
              </div>
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="editorial-btn-secondary px-3 py-1.5 text-[11px]"
              >
                {loggingOut ? "..." : "Log out"}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="editorial-btn-secondary px-3 py-1.5 text-[11px]"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="editorial-btn px-3 py-1.5 text-[11px]"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile nav strip */}
      <nav className="sm:hidden flex items-center gap-5 px-5 py-2 border-t border-rule bg-paper overflow-x-auto">
        <Link
          href="/contests"
          className={navLinkClass(pathname.startsWith("/contests") || pathname === "/")}
        >
          Contests
        </Link>
        <Link
          href="/submissions"
          className={navLinkClass(pathname.startsWith("/submissions"))}
        >
          Submissions
        </Link>
        {user && (
          <Link
            href="/settings"
            className={navLinkClass(pathname.startsWith("/settings"))}
          >
            Settings
          </Link>
        )}
        {user?.role === "ADMIN" && (
          <Link
            href="/admin"
            className={navLinkClass(pathname.startsWith("/admin"))}
          >
            Admin
          </Link>
        )}
      </nav>
    </header>
  );
}
