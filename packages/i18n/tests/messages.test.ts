import { describe, expect, it } from "vitest";
import { defaultLocale, getMessages, locales, normalizeLocale } from "../src";

function collectKeys(value: unknown, prefix = ""): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return prefix ? [prefix] : [];
  }

  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    collectKeys(child, prefix ? `${prefix}.${key}` : key)
  );
}

describe("i18n messages", () => {
  it("keeps the locale list stable", () => {
    expect(locales).toEqual(["zh-CN", "en"]);
    expect(defaultLocale).toBe("zh-CN");
    expect(normalizeLocale("ja")).toBe("zh-CN");
    expect(normalizeLocale("en")).toBe("en");
  });

  it("keeps zh-CN and en message shapes aligned", () => {
    const zhKeys = collectKeys(getMessages("zh-CN"));
    const enKeys = collectKeys(getMessages("en"));

    expect(zhKeys).toEqual(enKeys);
  });

  it("includes the expected site copy", () => {
    expect(getMessages("zh-CN").site.home.title).toContain("Headless CMS");
    expect(getMessages("en").site.home.switchLocaleLabel).toContain("Switch");
  });
});

