import { Link } from "../../../i18n/navigation";
import { getTranslations } from "next-intl/server";
import {
  getNavigation,
  getPosts,
  getPreviewEntryHref
} from "../../../lib/cms-client";
import { normalizeLocale, type Locale } from "@west-ai-cms/i18n";

type BlogPageProps = Readonly<{
  params: Promise<{
    locale: string;
  }>;
}>;

function getOppositeLocale(locale: Locale): Locale {
  return locale === "en" ? "zh-CN" : "en";
}

export default async function BlogPage({ params }: BlogPageProps) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const t = await getTranslations("site");
  const [posts, navigation] = await Promise.all([
    getPosts("acme", locale),
    getNavigation("acme", "main", locale)
  ]);
  const postsWithPreview = await Promise.all(
    posts.map(async (post) => ({
      ...post,
      previewHref: await getPreviewEntryHref("acme", post.id)
    }))
  );
  const switchLocale = getOppositeLocale(locale);

  return (
    <main style={{ maxWidth: "56rem", margin: "0 auto", padding: "4rem 2rem" }}>
      <p
        style={{
          margin: 0,
          fontSize: "0.875rem",
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "#8b3a1e"
        }}
      >
        {t("blog.kicker")}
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
          <h1 style={{ marginBottom: "1rem" }}>{t("blog.title")}</h1>
          <p style={{ maxWidth: "42rem", lineHeight: 1.7, marginTop: 0 }}>
            {t("blog.description")}
          </p>
        </div>
        <Link
          href="/blog"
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
      <div style={{ display: "grid", gap: "1.5rem" }}>
        {postsWithPreview.map((post) => (
          <article
            key={post.slug}
            style={{
              padding: "1.5rem",
              background: "#fffefb",
              border: "1px solid #eadfcf",
              borderRadius: "1.25rem"
            }}
          >
            <h2>
              <Link href={`/blog/${post.slug}`}>{post.title}</Link>
            </h2>
            <p style={{ marginBottom: 0 }}>{post.excerpt}</p>
            {post.previewHref ? (
              <p style={{ marginBottom: 0 }}>
                <a href={post.previewHref} style={{ color: "#8b3a1e" }}>
                  {t("blog.previewLabel")}
                </a>
              </p>
            ) : null}
          </article>
        ))}
      </div>
    </main>
  );
}
