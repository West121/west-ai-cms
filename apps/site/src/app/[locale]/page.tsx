import {
  defaultLocale,
  normalizeLocale,
  type Locale
} from "@west-ai-cms/i18n";
import { Link } from "../../i18n/navigation";
import { getTranslations } from "next-intl/server";
import {
  getNavigation,
  getPage,
  getPreviewEntryHref
} from "../../lib/cms-client";

type HomePageProps = Readonly<{
  params: Promise<{
    locale: string;
  }>;
}>;

function getOppositeLocale(locale: Locale): Locale {
  return locale === "en" ? "zh-CN" : "en";
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const t = await getTranslations("site");
  const [page, navigation] = await Promise.all([
    getPage("acme", "home", locale),
    getNavigation("acme", "main", locale)
  ]);
  const previewHref = page ? await getPreviewEntryHref("acme", page.id) : null;
  const switchLocale = getOppositeLocale(locale);

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "4rem 2rem",
        background:
          "radial-gradient(circle at top left, #fff4ce 0%, #faf8f1 45%, #efe6d5 100%)"
      }}
    >
      <section style={{ maxWidth: "64rem", margin: "0 auto" }}>
        <p
          style={{
            margin: 0,
            fontSize: "0.875rem",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "#8b3a1e"
          }}
        >
          {t("home.kicker")}
        </p>
        <div
          style={{
            display: "flex",
            gap: "1rem",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap"
          }}
        >
          <div style={{ flex: "1 1 30rem" }}>
            <h1 style={{ fontSize: "3.75rem", lineHeight: 0.95, margin: "1rem 0" }}>
              {page?.title ?? t("home.title")}
            </h1>
            <p style={{ maxWidth: "42rem", fontSize: "1.125rem", lineHeight: 1.7 }}>
              {page?.excerpt ?? t("home.description")}
            </p>
          </div>
          <div style={{ display: "grid", gap: "0.75rem", justifyItems: "end" }}>
            {previewHref ? (
              <a href={previewHref} style={{ color: "#8b3a1e" }}>
                {t("home.previewLabel")}
              </a>
            ) : null}
            <Link
              href="/"
              locale={switchLocale}
              style={{
                padding: "0.7rem 1rem",
                borderRadius: "999px",
                border: "1px solid #d8ccb6",
                color: "#171717",
                textDecoration: "none",
                background: "#fff"
              }}
            >
              {t("home.switchLocaleLabel")}
            </Link>
          </div>
        </div>
        <nav
          aria-label={navigation?.label ?? t("navigation.home")}
          style={{ display: "flex", gap: "1rem", marginTop: "2rem", flexWrap: "wrap" }}
        >
          {navigation?.items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              style={{
                padding: "0.9rem 1.2rem",
                borderRadius: "999px",
                background: "#171717",
                color: "#ffffff",
                textDecoration: "none"
              }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </section>
    </main>
  );
}
