export type PublishedPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string;
};

const fallbackPosts: PublishedPost[] = [
  {
    id: "post_hello_world",
    slug: "hello-world",
    title: "Hello world",
    excerpt: "A placeholder post served by the west-ai-cms delivery layer.",
    publishedAt: "2026-04-07T00:00:00.000Z"
  }
];

function isDemoModeEnabled() {
  return process.env.CMS_DEMO_MODE === "true";
}

export async function fetchPublishedPosts(
  workspace: string,
  options?: {
    baseUrl?: string;
    locale?: string;
    fetcher?: typeof fetch;
  }
) {
  const fetcher = options?.fetcher ?? fetch;
  const baseUrl = options?.baseUrl;
  const locale = options?.locale;

  if (!baseUrl) {
    if (!isDemoModeEnabled()) {
      throw new Error("CMS_APP_URL is required unless CMS_DEMO_MODE=true.");
    }

    return fallbackPosts;
  }

  const url = new URL(`${baseUrl}/api/public/${workspace}/posts`);

  if (locale) {
    url.searchParams.set("locale", locale);
  }

  const response = await fetcher(url, {
    headers: {
      "content-type": "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch posts for workspace ${workspace}`);
  }

  const payload = (await response.json()) as { data: PublishedPost[] };
  return payload.data;
}
