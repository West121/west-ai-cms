import "@testing-library/jest-dom/vitest";
import React from "react";
import { vi } from "vitest";
import { getMessages } from "@west-ai-cms/i18n";

process.env.CMS_DEMO_MODE ??= "true";

const messages = getMessages("zh-CN");

function getByPath(value: unknown, path: string) {
  return path.split(".").reduce<unknown>((current, key) => {
    if (!current || typeof current !== "object") {
      return undefined;
    }

    return (current as Record<string, unknown>)[key];
  }, value);
}

function createTranslator(namespace?: string) {
  return (key: string, values?: Record<string, string | number>) => {
    const message = getByPath(messages, namespace ? `${namespace}.${key}` : key);

    if (typeof message !== "string") {
      return namespace ? `${namespace}.${key}` : key;
    }

    return message.replace(/\{(\w+)\}/g, (_, token: string) =>
      values?.[token] !== undefined ? String(values[token]) : `{${token}}`
    );
  };
}

vi.mock("next-intl", () => ({
  NextIntlClientProvider: ({ children }: { children: React.ReactNode }) => children,
  useTranslations: (namespace?: string) => createTranslator(namespace),
  useLocale: () => "zh-CN"
}));

vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace?: string) => createTranslator(namespace),
  getLocale: async () => "zh-CN",
  getMessages: async () => messages
}));

vi.mock("next-intl/navigation", () => ({
  createNavigation: () => ({
    Link: ({
      href,
      locale,
      children,
      ...props
    }: {
      href: string;
      locale?: string;
      children: React.ReactNode;
    }) =>
      React.createElement(
        "a",
        {
          href:
            locale && locale !== "zh-CN"
              ? `/${locale}${href === "/" ? "" : href}`
              : href,
          ...props
        },
        children
      ),
    redirect: vi.fn(),
    usePathname: () => "/",
    useRouter: () => ({
      push: vi.fn(),
      replace: vi.fn(),
      refresh: vi.fn()
    })
  })
}));
