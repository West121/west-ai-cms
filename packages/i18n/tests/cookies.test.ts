import { describe, expect, it } from "vitest";
import {
  createLocaleCookie,
  localeCookieName,
  readLocaleCookie,
  resolveLocaleFromCookieValue
} from "../src";

describe("locale cookies", () => {
  it("serializes and parses locale values", () => {
    const cookie = createLocaleCookie("en");

    expect(cookie).toContain(`${localeCookieName}=en`);
    expect(cookie).toContain("Path=/");
    expect(readLocaleCookie(cookie)).toBe("en");
  });

  it("falls back to the default locale for missing or invalid values", () => {
    expect(readLocaleCookie(null)).toBeNull();
    expect(resolveLocaleFromCookieValue(null)).toBe("zh-CN");
    expect(resolveLocaleFromCookieValue("foo=bar; west-ai-cms-locale=ja")).toBe("zh-CN");
  });
});
