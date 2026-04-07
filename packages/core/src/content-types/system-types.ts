import type { ContentTypeDefinition } from "./types";

export const systemContentTypes: ContentTypeDefinition[] = [
  {
    workspaceId: "system",
    name: "Pages",
    slug: "pages",
    isSystem: true,
    supportsDraftPublish: true
  },
  {
    workspaceId: "system",
    name: "Posts",
    slug: "posts",
    isSystem: true,
    supportsDraftPublish: true
  },
  {
    workspaceId: "system",
    name: "Categories",
    slug: "categories",
    isSystem: true,
    supportsDraftPublish: true
  },
  {
    workspaceId: "system",
    name: "Tags",
    slug: "tags",
    isSystem: true,
    supportsDraftPublish: true
  },
  {
    workspaceId: "system",
    name: "Navigation Menus",
    slug: "navigation_menus",
    isSystem: true,
    supportsDraftPublish: true
  },
  {
    workspaceId: "system",
    name: "Media",
    slug: "media",
    isSystem: true,
    supportsDraftPublish: false
  }
];
