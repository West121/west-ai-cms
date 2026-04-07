import { NextResponse } from "next/server";
import { workspaceSessionCookieName } from "../../../../lib/auth";

export async function POST(_request: Request) {
  const response = new NextResponse(null, { status: 200 });

  response.cookies.set({
    name: workspaceSessionCookieName,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0
  });

  return response;
}
