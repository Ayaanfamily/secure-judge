import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie, signSessionToken } from "@/lib/auth";

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(24, "Username must be at most 24 characters.")
    .regex(/^[a-zA-Z0-9_-]+$/, "Username may only contain letters, numbers, underscores, and hyphens."),
  email: z.string().trim().email("Enter a valid email address.").max(120),
  password: z.string().min(6, "Password must be at least 6 characters.").max(100),
});

export async function POST(req: Request) {
  if ((process.env.ALLOW_REGISTRATION ?? "true").trim().toLowerCase() === "false") {
    return NextResponse.json(
      { error: "Public registration is currently disabled." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration data." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const username = parsed.data.username;

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { username }],
      },
      select: { id: true, email: true, username: true },
    });

    if (existing) {
      const msg =
        existing.email === email
          ? "An account with this email already exists."
          : "That username is already taken.";
      return NextResponse.json({ error: msg }, { status: 409 });
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        username,
        email,
        passwordHash,
        role: "CONTESTANT",
      },
      select: { id: true, username: true, email: true, role: true },
    });

    const token = await signSessionToken({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
    });
    await setSessionCookie(token);

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
