import "@testing-library/jest-dom/vitest";
import React from "react";
import { vi } from "vitest";
import { messagesByLocale } from "./src/i18n/messages";

process.env.CMS_DEMO_MODE ??= "true";

const messages = messagesByLocale["zh-CN"];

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

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn()
  }),
  redirect: vi.fn()
}));
