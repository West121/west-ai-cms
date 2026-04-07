export const locales = ["zh-CN", "en"] as const;

export type CmsLocale = (typeof locales)[number];

export const defaultLocale: CmsLocale = "zh-CN";

export const localeCookieName = "west-ai-cms-locale";

export function isCmsLocale(value: string | null | undefined): value is CmsLocale {
  return value === "zh-CN" || value === "en";
}

export function resolveCmsLocale(value: string | null | undefined): CmsLocale {
  return isCmsLocale(value) ? value : defaultLocale;
}
