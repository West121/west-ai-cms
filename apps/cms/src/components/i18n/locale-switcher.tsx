"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { localeCookieName, type CmsLocale } from "../../i18n/routing";

const availableLocales: Array<{ locale: CmsLocale; labelKey: "zhCn" | "en" }> = [
  { locale: "zh-CN", labelKey: "zhCn" },
  { locale: "en", labelKey: "en" }
];

export function LocaleSwitcher() {
  const currentLocale = useLocale() as CmsLocale;
  const t = useTranslations("localeSwitcher");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function setLocale(nextLocale: CmsLocale) {
    if (nextLocale === currentLocale) {
      return;
    }

    document.cookie = `${localeCookieName}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <div
      style={{
        position: "fixed",
        top: "1rem",
        right: "1rem",
        zIndex: 50,
        display: "inline-flex",
        alignItems: "center",
        gap: "0.5rem",
        padding: "0.5rem",
        borderRadius: "999px",
        border: "1px solid #d9ceb8",
        background: "rgba(255, 250, 240, 0.96)",
        boxShadow: "0 10px 30px rgba(47, 34, 14, 0.08)"
      }}
    >
      <span style={{ paddingInline: "0.6rem", color: "#6e5940", fontSize: "0.85rem" }}>
        {t("label")}
      </span>
      {availableLocales.map((item) => {
        const active = item.locale === currentLocale;

        return (
          <button
            key={item.locale}
            type="button"
            onClick={() => setLocale(item.locale)}
            disabled={isPending}
            style={{
              border: 0,
              borderRadius: "999px",
              padding: "0.45rem 0.85rem",
              background: active ? "#1f3c34" : "transparent",
              color: active ? "#fff" : "#4f3b1a",
              cursor: active ? "default" : "pointer",
              font: "inherit"
            }}
          >
            {t(item.labelKey)}
          </button>
        );
      })}
    </div>
  );
}
