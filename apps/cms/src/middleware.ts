import { NextResponse, type NextRequest } from "next/server";
import {
  getWorkspaceSessionFromRequest,
  workspaceSessionCookieName
} from "./lib/auth";
import { defaultLocale, localeCookieName, resolveCmsLocale } from "./i18n/routing";

function isProtectedPath(pathname: string): boolean {
  return (
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname === "/models" ||
    pathname.startsWith("/models/") ||
    pathname === "/content" ||
    pathname.startsWith("/content/") ||
    pathname === "/api/admin" ||
    pathname.startsWith("/api/admin/")
  );
}

export async function middleware(request: NextRequest) {
  const response = NextResponse.next();
  const requestedLocale = resolveCmsLocale(
    request.cookies.get(localeCookieName)?.value ?? defaultLocale
  );

  if (request.cookies.get(localeCookieName)?.value !== requestedLocale) {
    response.cookies.set({
      name: localeCookieName,
      value: requestedLocale,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365
    });
  }

  if (!isProtectedPath(request.nextUrl.pathname)) {
    return response;
  }

  const session = await getWorkspaceSessionFromRequest(request);
  const hasSessionCookie = request.cookies.get(workspaceSessionCookieName) !== undefined;

  if (session) {
    return response;
  }

  const unauthorizedResponse = request.nextUrl.pathname.startsWith("/api/admin")
    ? NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    : NextResponse.redirect(new URL("/login", request.url));

  if (hasSessionCookie) {
    unauthorizedResponse.cookies.set({
      name: workspaceSessionCookieName,
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0
    });
  }

  if (request.nextUrl.pathname.startsWith("/api/admin")) {
    return unauthorizedResponse;
  }

  return unauthorizedResponse;
}

export const config = {
  matcher: ["/", "/login", "/dashboard", "/dashboard/:path*", "/models", "/models/:path*", "/content", "/content/:path*", "/api/admin", "/api/admin/:path*"]
};
