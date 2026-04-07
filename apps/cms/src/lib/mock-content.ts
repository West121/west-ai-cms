export const publishedPostsByWorkspace: Record<
  string,
  Array<{
    id: string;
    slug: string;
    title: string;
    excerpt: string;
    publishedAt: string;
  }>
> = {
  acme: [
    {
      id: "post_hello_world",
      slug: "hello-world",
      title: "你好，世界",
      excerpt: "这是一篇由 west-ai-cms 交付层提供的示例文章。",
      publishedAt: "2026-04-07T00:00:00.000Z"
    }
  ]
};

export const publishedPagesByWorkspace: Record<
  string,
  Record<
    string,
    {
      id: string;
      slug: string;
      title: string;
      excerpt: string;
      body: string;
      publishedAt: string;
    }
  >
> = {
  acme: {
    home: {
      id: "page_home",
      slug: "home",
      title: "示例网站",
      excerpt: "一个用于展示已发布页面和导航的站点示例。",
      body: "这是一个展示页面、博客、导航、预览流程和 SEO 内容的中文示例站点。",
      publishedAt: "2026-04-07T00:00:00.000Z"
    }
  }
};

export const publishedNavigationByWorkspace: Record<
  string,
  Record<
    string,
    {
      key: string;
      label: string;
      items: Array<{
        href: string;
        label: string;
      }>;
    }
  >
> = {
  acme: {
    main: {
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
    }
  }
};

export const previewEntriesByWorkspace: Record<
  string,
  Array<{
    id: string;
    slug: string;
    title: string;
    body: string;
    status: "draft" | "published";
    type: "page" | "post";
  }>
> = {
  acme: [
    {
      id: "preview_page_home",
      slug: "home",
      title: "示例网站",
      body: "首页的预览内容。",
      status: "draft",
      type: "page"
    }
  ]
};
