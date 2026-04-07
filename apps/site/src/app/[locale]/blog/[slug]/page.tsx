import { Link } from "../../../../i18n/navigation";
import { getTranslations } from "next-intl/server";
import {
  getNavigation,
  getPost,
  getPreviewEntryHref
} from "../../../../lib/cms-client";
import { normalizeLocale, type Locale } from "@west-ai-cms/i18n";

type BlogPostPageProps = Readonly<{
  params: Promise<{
    locale: string;
    slug: string;
  }>;
}>;

function getOppositeLocale(locale: Locale): Locale {
  return locale === "en" ? "zh-CN" : "en";
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { locale: rawLocale, slug } = await params;
  const locale = normalizeLocale(rawLocale);
  const t = await getTranslations("site");
  const [post, navigation] = await Promise.all([
    getPost("acme", slug, locale),
    getNavigation("acme", "main", locale)
  ]);
  const previewHref = post ? await getPreviewEntryHref("acme", post.id) : null;
  const switchLocale = getOppositeLocale(locale);

  if (!post) {
    return (
      <main style={{ maxWidth: "48rem", margin: "0 auto", padding: "4rem 2rem" }}>
        <p
          style={{
            margin: 0,
            color: "#8b3a1e",
            fontSize: "0.875rem",
            textTransform: "uppercase",
            letterSpacing: "0.08em"
          }}
        >
          {t("blog.kicker")}
        </p>
        <h1 style={{ marginBottom: "1rem" }}>{t("blog.notFoundTitle")}</h1>
        <p style={{ lineHeight: 1.7, margin: 0 }}>{t("blog.notFoundDescription")}</p>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: "48rem", margin: "0 auto", padding: "4rem 2rem" }}>
      <p
        style={{
          margin: 0,
          color: "#8b3a1e",
          fontSize: "0.875rem",
          textTransform: "uppercase",
          letterSpacing: "0.08em"
        }}
      >
        {navigation?.label ?? t("blog.kicker")}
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
        <div style={{ flex: "1 1 28rem" }}>
          <h1 style={{ marginBottom: "1rem" }}>{post.title}</h1>
          <p style={{ color: "#8b3a1e", marginTop: 0 }}>
            {t("blog.publishedLabel")}{" "}
            {new Date(post.publishedAt).toLocaleDateString(locale, {
              month: "long",
              day: "numeric",
              year: "numeric"
            })}
          </p>
        </div>
        <Link
          href={`/blog/${slug}`}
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
      <nav
        aria-label={navigation?.label ?? t("navigation.blog")}
        style={{ display: "flex", gap: "1rem", margin: "1rem 0 2rem", flexWrap: "wrap" }}
      >
        {navigation?.items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            style={{
              padding: "0.8rem 1.1rem",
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
      <p style={{ lineHeight: 1.7, margin: 0 }}>{post.excerpt}</p>
      {previewHref ? (
        <p style={{ marginTop: "1.5rem" }}>
          <a href={previewHref} style={{ color: "#8b3a1e" }}>
            {t("blog.previewLabel")}
          </a>
        </p>
      ) : null}
      <p style={{ lineHeight: 1.7, marginTop: "1.5rem" }}>
        {t("blog.articleNote")}
      </p>
    </main>
  );
}
