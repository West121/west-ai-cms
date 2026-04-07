export { createLocaleCookie, localeCookieName, readLocaleCookie, resolveLocaleFromCookieValue } from "./cookies";
export { defaultLocale, isLocale, locales, normalizeLocale, type Locale } from "./locales";
export { resolveLocaleFromCookieHeader, resolveLocaleFromHeaders, resolveLocaleFromValue } from "./server";
export type { Messages } from "./types";

export { default as enMessages } from "../messages/en";
export { default as zhCnMessages } from "../messages/zh-CN";

import { defaultLocale as fallbackLocale, normalizeLocale, type Locale } from "./locales";
import enMessages from "../messages/en";
import zhCnMessages from "../messages/zh-CN";
import type { Messages } from "./types";

const messagesByLocale: Record<Locale, Messages> = {
  "zh-CN": zhCnMessages,
  en: enMessages
};

export function getMessages(locale: string | null | undefined = fallbackLocale): Messages {
  return messagesByLocale[normalizeLocale(locale)];
}

