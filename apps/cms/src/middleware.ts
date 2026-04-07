import { NextResponse, type NextRequest } from "next/server";
import { getWorkspaceSessionFromRequest } from "./lib/auth";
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

  if (session) {
    return response;
  }

  if (request.nextUrl.pathname.startsWith("/api/admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/", "/login", "/dashboard", "/dashboard/:path*", "/models", "/models/:path*", "/content", "/content/:path*", "/api/admin", "/api/admin/:path*"]
};
