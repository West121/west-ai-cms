import { defaultLocale, normalizeLocale, type Locale } from "./locales";

export const localeCookieName = "west-ai-cms-locale";

function readCookieValue(cookieHeader: string, name: string): string | null {
  const cookie = cookieHeader
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${name}=`));

  if (!cookie) {
    return null;
  }

  return decodeURIComponent(cookie.slice(name.length + 1));
}

export function readLocaleCookie(cookieHeader: string | null | undefined): Locale | null {
  if (!cookieHeader) {
    return null;
  }

  const cookieValue = readCookieValue(cookieHeader, localeCookieName);
  if (!cookieValue) {
    return null;
  }

  return normalizeLocale(cookieValue);
}

export function resolveLocaleFromCookieValue(
  cookieHeader: string | null | undefined
): Locale {
  return readLocaleCookie(cookieHeader) ?? defaultLocale;
}

export function createLocaleCookie(
  locale: Locale,
  options?: { maxAgeSeconds?: number }
): string {
  const maxAge = options?.maxAgeSeconds ?? 60 * 60 * 24 * 365;

  return [
    `${localeCookieName}=${encodeURIComponent(locale)}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "SameSite=Lax"
  ].join("; ");
}

