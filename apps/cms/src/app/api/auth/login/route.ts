import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createWorkspaceSessionCookie,
  workspaceSessionMaxAgeSeconds,
  workspaceSessionCookieName
} from "../../../../lib/auth";
import { findWorkspaceSessionByLogin } from "../../../../lib/auth-store";

const loginInputSchema = z.object({
  email: z.string().email(),
  workspaceSlug: z.string().min(1)
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);

  const secret = process.env.AUTH_SECRET?.trim();

  if (!secret) {
    return NextResponse.json({ error: "AUTH_SECRET is required" }, { status: 500 });
  }

  const parsed = loginInputSchema.safeParse(body);

  const finalSession = parsed.success
    ? await findWorkspaceSessionByLogin(parsed.data)
    : null;

  if (!finalSession) {
    return NextResponse.json({ error: "Invalid workspace session" }, { status: 400 });
  }

  const cookieValue = await createWorkspaceSessionCookie(finalSession, secret);
  const response = NextResponse.json({ data: finalSession }, { status: 200 });

  response.cookies.set({
    name: workspaceSessionCookieName,
    value: cookieValue,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: workspaceSessionMaxAgeSeconds
  });

  return response;
}
