import { defaultLocale, normalizeLocale, type Locale } from "./locales";
import { readLocaleCookie } from "./cookies";

export function resolveLocaleFromCookieHeader(
  cookieHeader: string | null | undefined
): Locale {
  return readLocaleCookie(cookieHeader) ?? defaultLocale;
}

export function resolveLocaleFromHeaders(headers: Headers): Locale {
  return resolveLocaleFromCookieHeader(headers.get("cookie"));
}

export function resolveLocaleFromValue(value: string | null | undefined): Locale {
  return normalizeLocale(value);
}

