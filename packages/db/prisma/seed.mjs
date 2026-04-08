import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function localizedValue(zhCN, en) {
  return {
    "zh-CN": zhCN,
    en
  };
}

async function upsertRole(workspaceId, role) {
  return prisma.role.upsert({
    where: {
      workspaceId_key: {
        workspaceId,
        key: role.key
      }
    },
    update: {
      name: role.name
    },
    create: {
      id: role.id,
      workspaceId,
      key: role.key,
      name: role.name
    }
  });
}

async function main() {
  const workspaceId = "workspace_acme";
  const userId = "user_admin";

  await prisma.user.upsert({
    where: {
      email: "admin@acme.test"
    },
    update: {
      name: "Acme Admin"
    },
    create: {
      id: userId,
      email: "admin@acme.test",
      name: "Acme Admin"
    }
  });

  await prisma.workspace.upsert({
    where: {
      slug: "acme"
    },
    update: {
      name: "Acme Publishing"
    },
    create: {
      id: workspaceId,
      slug: "acme",
      name: "Acme Publishing"
    }
  });

  const ownerRole = await upsertRole(workspaceId, {
    id: "role_owner_acme",
    key: "OWNER",
    name: "Owner"
  });

  await prisma.membership.upsert({
    where: {
      userId_workspaceId: {
        userId,
        workspaceId
      }
    },
    update: {
      roleId: ownerRole.id
    },
    create: {
      id: "membership_owner_acme",
      userId,
      workspaceId,
      roleId: ownerRole.id
    }
  });

  const contentTypes = [
    {
      id: "ct_pages",
      name: "页面",
      slug: "pages",
      description: "网站页面",
      fields: [
        { id: "field_pages_title", name: "标题", slug: "title", type: "TEXT", required: true, localized: true },
        { id: "field_pages_excerpt", name: "摘要", slug: "excerpt", type: "TEXT", required: false, localized: true },
        { id: "field_pages_body", name: "正文", slug: "body", type: "RICH_TEXT", required: true, localized: true }
      ]
    },
    {
      id: "ct_posts",
      name: "文章",
      slug: "posts",
      description: "博客文章",
      fields: [
        { id: "field_posts_title", name: "标题", slug: "title", type: "TEXT", required: true, localized: true },
        { id: "field_posts_excerpt", name: "摘要", slug: "excerpt", type: "TEXT", required: false, localized: true },
        { id: "field_posts_body", name: "正文", slug: "body", type: "RICH_TEXT", required: true, localized: true }
      ]
    },
    {
      id: "ct_navigation",
      name: "导航",
      slug: "navigation",
      description: "导航菜单",
      fields: [
        { id: "field_nav_label", name: "标签", slug: "label", type: "TEXT", required: true, localized: true },
        { id: "field_nav_items", name: "菜单项", slug: "items", type: "JSON", required: true, localized: true }
      ]
    }
  ];

  for (const contentType of contentTypes) {
    await prisma.contentType.upsert({
      where: {
        workspaceId_slug: {
          workspaceId,
          slug: contentType.slug
        }
      },
      update: {
        name: contentType.name,
        description: contentType.description,
        isSystem: true
      },
      create: {
        id: contentType.id,
        workspaceId,
        name: contentType.name,
        slug: contentType.slug,
        description: contentType.description,
        isSystem: true,
        supportsDraftPublish: true
      }
    });

    const existingType = await prisma.contentType.findUniqueOrThrow({
      where: {
        workspaceId_slug: {
          workspaceId,
          slug: contentType.slug
        }
      }
    });

    for (const field of contentType.fields) {
      await prisma.contentField.upsert({
        where: {
          contentTypeId_slug: {
            contentTypeId: existingType.id,
            slug: field.slug
          }
        },
        update: {
          name: field.name,
          type: field.type,
          required: field.required,
          localized: field.localized ?? false
        },
        create: {
          id: field.id,
          workspaceId,
          contentTypeId: existingType.id,
          name: field.name,
          slug: field.slug,
          type: field.type,
          required: field.required,
          localized: field.localized ?? false
        }
      });
    }
  }

  async function seedPublishedEntry({
    entryId,
    contentTypeSlug,
    slug,
    title,
    values,
    revisionId,
    publicationId
  }) {
    const contentType = await prisma.contentType.findUniqueOrThrow({
      where: {
        workspaceId_slug: {
          workspaceId,
          slug: contentTypeSlug
        }
      }
    });

    await prisma.entry.upsert({
      where: {
        id: entryId
      },
      update: {
        title,
        slug,
        contentTypeId: contentType.id
      },
      create: {
        id: entryId,
        workspaceId,
        contentTypeId: contentType.id,
        slug,
        title
      }
    });

    await prisma.entryRevision.upsert({
      where: {
        id: revisionId
      },
      update: {
        state: "PUBLISHED",
        data: values
      },
      create: {
        id: revisionId,
        workspaceId,
        entryId,
        revisionNumber: 1,
        state: "PUBLISHED",
        data: values
      }
    });

    await prisma.entry.update({
      where: {
        id: entryId
      },
      data: {
        currentRevisionId: revisionId
      }
    });

    await prisma.entryFieldValue.deleteMany({
      where: {
        entryId
      }
    });

    for (const [fieldSlug, value] of Object.entries(values)) {
      if (value && typeof value === "object" && !Array.isArray(value)) {
        for (const [locale, localized] of Object.entries(value)) {
          await prisma.entryFieldValue.create({
            data: {
              workspaceId,
              entryId,
              fieldSlug,
              locale,
              value: localized
            }
          });
        }
        continue;
      }

      await prisma.entryFieldValue.create({
        data: {
          workspaceId,
          entryId,
          fieldSlug,
          value
        }
      });
    }

    await prisma.entryPublication.upsert({
      where: {
        id: publicationId
      },
      update: {
        revisionId,
        unpublishedAt: null
      },
      create: {
        id: publicationId,
        workspaceId,
        entryId,
        revisionId
      }
    });
  }

  await seedPublishedEntry({
    entryId: "page_home",
    contentTypeSlug: "pages",
    slug: "home",
    title: "示例网站",
    revisionId: "rev_home_1",
    publicationId: "pub_home_1",
    values: {
      title: localizedValue("示例网站", "Example Website"),
      excerpt: localizedValue(
        "一个用于展示已发布页面和导航的站点示例。",
        "A sample consumer site for published pages and navigation."
      ),
      body: localizedValue(
        "这是一个展示页面、博客、导航、预览流程和 SEO 内容的中文示例站点。",
        "This is a public frontend example that demonstrates pages, blog posts, navigation, and preview flows."
      )
    }
  });

  await seedPublishedEntry({
    entryId: "post_hello_world",
    contentTypeSlug: "posts",
    slug: "hello-world",
    title: "你好，世界",
    revisionId: "rev_post_hello_world_1",
    publicationId: "pub_post_hello_world_1",
    values: {
      title: localizedValue("你好，世界", "Hello world"),
      excerpt: localizedValue(
        "这是一篇由 west-ai-cms 交付层提供的示例文章。",
        "A placeholder post served by the west-ai-cms delivery layer."
      ),
      body: localizedValue(
        "你好，世界。这篇文章来自 Prisma 种子数据。",
        "Hello world. This post comes from the Prisma seed."
      )
    }
  });

  await seedPublishedEntry({
    entryId: "navigation_main",
    contentTypeSlug: "navigation",
    slug: "main",
    title: "主导航",
    revisionId: "rev_navigation_main_1",
    publicationId: "pub_navigation_main_1",
    values: {
      label: localizedValue("主导航", "Primary navigation"),
      items: localizedValue(
        [
          { href: "/", label: "首页" },
          { href: "/blog", label: "博客" }
        ],
        [
          { href: "/", label: "Home" },
          { href: "/blog", label: "Blog" }
        ]
      )
    }
  });

  await prisma.webhookEndpoint.upsert({
    where: {
      id: "webhook_content_published"
    },
    update: {
      workspaceId,
      name: "Content Published",
      eventName: "content.published",
      targetUrl: "https://example.com/webhooks/content-published",
      isActive: true
    },
    create: {
      id: "webhook_content_published",
      workspaceId,
      name: "Content Published",
      eventName: "content.published",
      targetUrl: "https://example.com/webhooks/content-published",
      isActive: true
    }
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
