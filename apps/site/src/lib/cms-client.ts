import { defaultLocale, type Locale } from "@west-ai-cms/i18n";
import { fetchPublishedPosts } from "@west-ai-cms/sdk/client";

type PublishedPage = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  publishedAt: string;
};

type PublishedNavigation = {
  key: string;
  label: string;
  items: Array<{
    href: string;
    label: string;
  }>;
};

type PublishedPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string;
};

const fallbackPageByWorkspace: Record<
  string,
  Record<Locale, Record<string, PublishedPage>>
> = {
  acme: {
    "zh-CN": {
      home: {
        id: "page_home",
        slug: "home",
        title: "示例网站",
        excerpt: "一个用于展示已发布页面和导航的站点示例。",
        body: "这是一个展示页面、博客、导航与预览流程的公开前台示例。",
        publishedAt: "2026-04-07T00:00:00.000Z"
      }
    },
    en: {
      home: {
        id: "page_home",
        slug: "home",
        title: "Example Website",
        excerpt: "A sample consumer site for published pages and navigation.",
        body:
          "This is a public frontend example that demonstrates pages, blog posts, navigation, and preview flows.",
        publishedAt: "2026-04-07T00:00:00.000Z"
      }
    }
  }
};

const fallbackNavigationByWorkspace: Record<
  string,
  Record<Locale, PublishedNavigation>
> = {
  acme: {
    "zh-CN": {
      key: "main",
      label: "主导航",
      items: [
        {
          href: "/",
          label: "首页"
        },
        {
          href: "/blog",
          label: "博客"
        }
      ]
    },
    en: {
      key: "main",
      label: "Primary navigation",
      items: [
        {
          href: "/",
          label: "Home"
        },
        {
          href: "/blog",
          label: "Blog"
        }
      ]
    }
  }
};

const fallbackPostsByWorkspace: Record<string, Record<Locale, PublishedPost[]>> = {
  acme: {
    "zh-CN": [
      {
        id: "post_hello_world",
        slug: "hello-world",
        title: "你好，世界",
        excerpt: "这是一个由 west-ai-cms 交付层提供的占位文章。",
        publishedAt: "2026-04-07T00:00:00.000Z"
      }
    ],
    en: [
      {
        id: "post_hello_world",
        slug: "hello-world",
        title: "Hello world",
        excerpt: "A placeholder post served by the west-ai-cms delivery layer.",
        publishedAt: "2026-04-07T00:00:00.000Z"
      }
    ]
  }
};

function isDemoModeEnabled() {
  return process.env.CMS_DEMO_MODE === "true";
}

function getCmsBaseUrl() {
  return process.env.CMS_APP_URL;
}

function resolveLocale(locale: string | null | undefined): Locale {
  return locale === "en" ? "en" : defaultLocale;
}

function getLocalizedFallbackPage(
  workspace: string,
  slug: string,
  locale: Locale
): PublishedPage | null {
  return fallbackPageByWorkspace[workspace]?.[locale]?.[slug] ?? null;
}

function getLocalizedFallbackNavigation(
  workspace: string,
  locale: Locale
): PublishedNavigation | null {
  return fallbackNavigationByWorkspace[workspace]?.[locale] ?? null;
}

function getLocalizedFallbackPosts(workspace: string, locale: Locale): PublishedPost[] {
  return fallbackPostsByWorkspace[workspace]?.[locale] ?? [];
}

async function fetchJson<T>(path: string, fallback: T) {
  const baseUrl = getCmsBaseUrl();

  if (!baseUrl || isDemoModeEnabled()) {
    return fallback;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    headers: {
      "content-type": "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch cms content from ${path}`);
  }

  const payload = (await response.json()) as { data: T };
  return payload.data;
}

export async function getPosts(workspace: string, locale: string | null | undefined = defaultLocale) {
  const normalizedLocale = resolveLocale(locale);
  const baseUrl = getCmsBaseUrl();

  if (!baseUrl || isDemoModeEnabled()) {
    return getLocalizedFallbackPosts(workspace, normalizedLocale);
  }

  return fetchPublishedPosts(workspace, {
    baseUrl,
    locale: normalizedLocale
  });
}

export async function getPage(
  workspace: string,
  slug: string,
  locale: string | null | undefined = defaultLocale
) {
  const normalizedLocale = resolveLocale(locale);
  const path = new URL(
    `/api/public/${workspace}/pages/${slug}`,
    "http://localhost"
  );
  path.searchParams.set("locale", normalizedLocale);

  return fetchJson(
    `${path.pathname}${path.search}`,
    getLocalizedFallbackPage(workspace, slug, normalizedLocale)
  );
}

export async function getNavigation(
  workspace: string,
  key: string,
  locale: string | null | undefined = defaultLocale
) {
  const normalizedLocale = resolveLocale(locale);
  const path = new URL(
    `/api/public/${workspace}/navigation/${key}`,
    "http://localhost"
  );
  path.searchParams.set("locale", normalizedLocale);

  return fetchJson(
    `${path.pathname}${path.search}`,
    getLocalizedFallbackNavigation(workspace, normalizedLocale)
  );
}

export async function getPost(
  workspace: string,
  slug: string,
  locale: string | null | undefined = defaultLocale
) {
  const posts = await getPosts(workspace, locale);
  return posts.find((post) => post.slug === slug) ?? null;
}

export async function getPreviewEntryHref(workspace: string, entryId: string) {
  const baseUrl = getCmsBaseUrl();

  if (!baseUrl) {
    return null;
  }

  try {
    const response = await fetch(
      `${baseUrl}/api/public/${encodeURIComponent(workspace)}/entries/${encodeURIComponent(entryId)}/preview-link`,
      {
        headers: {
          "content-type": "application/json"
        }
      }
    );

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      data?: { previewUrl?: string };
    };

    return payload.data?.previewUrl ?? null;
  } catch {
    return null;
  }
}
