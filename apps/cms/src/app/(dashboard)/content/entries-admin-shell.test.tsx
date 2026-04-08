import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("EntriesAdminShell", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads entries and supports create, edit, localization, and transitions", async () => {
    const entries: any[] = [
      {
        id: "entry_1",
        workspaceId: "workspace_acme",
        contentTypeId: "ctype_1",
        contentTypeSlug: "posts",
        slug: "hello-world",
        title: "你好，世界",
        values: {
          body: {
            "zh-CN": "第一篇文章",
            en: "First article"
          }
        },
        revisions: [
          {
            id: "rev_1",
            revisionNumber: 1,
            state: "draft",
            data: {
              body: {
                "zh-CN": "第一篇文章",
                en: "First article"
              }
            },
            createdAt: "2026-04-07T00:00:00.000Z",
            updatedAt: "2026-04-07T00:00:00.000Z"
          },
          {
            id: "rev_2",
            revisionNumber: 2,
            state: "published",
            data: {
              body: {
                "zh-CN": "已发布正文",
                en: "Published body"
              }
            },
            createdAt: "2026-04-07T01:00:00.000Z",
            updatedAt: "2026-04-07T01:00:00.000Z"
          }
        ],
        createdAt: "2026-04-07T00:00:00.000Z",
        updatedAt: "2026-04-07T00:00:00.000Z",
        publishedAt: undefined,
        currentRevision: {
          id: "rev_1",
          revisionNumber: 1,
          state: "draft",
          data: {
            body: {
              "zh-CN": "第一篇文章",
              en: "First article"
            }
          },
          createdAt: "2026-04-07T00:00:00.000Z",
          updatedAt: "2026-04-07T00:00:00.000Z"
        },
        publicationHistory: [
          {
            id: "pub_1",
            revisionId: "rev_2",
            publishedAt: "2026-04-07T01:00:00.000Z",
            unpublishedAt: "2026-04-07T02:00:00.000Z"
          },
          {
            id: "pub_2",
            revisionId: "rev_1",
            publishedAt: "2026-04-07T03:00:00.000Z"
          }
        ]
      }
    ];

    const contentTypes = [
      {
        id: "ctype_1",
        name: "文章",
        slug: "posts",
        fields: [
          {
            name: "正文",
            slug: "body",
            type: "rich_text",
            required: true,
            localized: true
          }
        ]
      }
    ];

    const aiRequests: Array<{ title?: string | null; body?: string | null }> = [];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input.toString();
      const method = init?.method ?? "GET";

      if (url === "/api/admin/entries?workspaceId=workspace_acme" && method === "GET") {
        return jsonResponse({ data: entries, meta: { count: entries.length } });
      }

      if (
        url === "/api/admin/content-types?workspaceId=workspace_acme" &&
        method === "GET"
      ) {
        return jsonResponse({ data: contentTypes, meta: { count: contentTypes.length } });
      }

      if (url === "/api/admin/entries/entry_1/preview-link" && method === "GET") {
        return jsonResponse({
          data: {
            previewUrl:
              "http://cms.local/api/preview/acme/entries/entry_1?token=preview-token"
          }
        });
      }

      if (url === "/api/admin/ai/generate-draft" && method === "POST") {
        const body = JSON.parse(String(init?.body));
        aiRequests.push({
          title: body.title,
          body: body.body
        });

        return jsonResponse({
          data: {
            title: "AI 生成标题",
            body: "AI 生成正文",
            summary: "AI 生成摘要"
          }
        });
      }

      if (url === "/api/admin/ai/check-entry" && method === "POST") {
        const body = JSON.parse(String(init?.body));
        aiRequests.push({
          title: body.title,
          body: body.body
        });

        return jsonResponse({
          data: {
            score: 88,
            issues: []
          }
        });
      }

      if (url === "/api/admin/entries" && method === "POST") {
        const body = JSON.parse(String(init?.body));
        const record = {
          id: "entry_2",
          workspaceId: "workspace_acme",
          contentTypeId: "ctype_2",
          contentTypeSlug: body.contentTypeSlug,
          slug: body.slug,
          title: body.title,
          values: body.values,
          createdAt: "2026-04-07T00:00:00.000Z",
          updatedAt: "2026-04-07T00:00:00.000Z",
          currentRevision: {
            id: "rev_2",
            revisionNumber: 1,
            state: "draft",
            data: body.values,
            createdAt: "2026-04-07T00:00:00.000Z",
            updatedAt: "2026-04-07T00:00:00.000Z"
          }
        };

        entries.unshift(record);
        return jsonResponse({ data: record }, 201);
      }

      if (url === "/api/admin/entries" && method === "PATCH") {
        const body = JSON.parse(String(init?.body));
        const current = entries[0];
        const nextState =
          body.action === "submit_review"
            ? "in_review"
            : body.action === "approve"
              ? "approved"
              : body.action === "publish"
                ? "published"
                : body.action === "rollback"
                  ? "draft"
                : current.currentRevision.state;

        const updated = {
          ...current,
          title: body.title ?? current.title,
          slug: body.slug ?? current.slug,
          values: body.values ?? current.values,
          updatedAt: "2026-04-07T01:00:00.000Z",
          publishedAt:
            body.action === "publish" ? "2026-04-07T01:00:00.000Z" : current.publishedAt,
          currentRevision: {
            ...current.currentRevision,
            state: nextState,
            data: body.values ?? current.currentRevision.data,
            updatedAt: "2026-04-07T01:00:00.000Z"
          }
        };

        entries[0] = updated;
        return jsonResponse({ data: updated });
      }

      throw new Error(`Unexpected fetch call: ${method} ${url}`);
    });

    vi.stubGlobal("fetch", fetchMock);

    const { EntriesAdminShell } = await import(
      "../../../components/content/entries-admin-shell"
    );

    render(<EntriesAdminShell workspaceId="workspace_acme" />);

    expect(await screen.findByRole("heading", { name: "内容条目" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /你好，世界/ })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "中文" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "English" })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /你好，世界/ }));
    });
    expect(screen.getByLabelText("正文")).toHaveValue("第一篇文章");
    expect(screen.getByText("修订历史")).toBeInTheDocument();
    expect(screen.getByText("发布时间线")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "回滚" })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "English" }));
    });
    expect(screen.getByLabelText("正文")).toHaveValue("First article");

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "AI 草稿" }));
    });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/ai/generate-draft",
        expect.objectContaining({
          method: "POST",
          body: expect.stringContaining("First article")
        })
      );
    });
    expect(screen.getByLabelText("正文")).toHaveValue("AI 生成正文");

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "质量检查" }));
    });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/ai/check-entry",
        expect.objectContaining({
          method: "POST",
          body: expect.stringContaining("AI 生成正文")
        })
      );
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "中文" }));
    });
    expect(screen.getByLabelText("正文")).toHaveValue("第一篇文章");

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "新建条目" }));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("内容类型 Slug"), {
        target: { value: "posts" }
      });
      fireEvent.change(screen.getByLabelText("条目标题"), {
        target: { value: "关于我们" }
      });
      fireEvent.change(screen.getByLabelText("条目 Slug"), {
        target: { value: "about" }
      });
      fireEvent.change(screen.getByLabelText("正文"), {
        target: { value: "关于页面" }
      });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "English" }));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("正文"), {
        target: { value: "About page" }
      });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "创建条目" }));
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/entries",
      expect.objectContaining({ method: "POST" })
    );

    const createdRequest = fetchMock.mock.calls.find(
      ([input, init]) => input === "/api/admin/entries" && init?.method === "POST"
    );
    expect(createdRequest).toBeDefined();

    const createdBody = JSON.parse(String(createdRequest?.[1]?.body)) as {
      values: Record<string, unknown>;
    };
    expect(createdBody.values.body).toEqual({
      "zh-CN": "关于页面",
      en: "About page"
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /你好，世界/ }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "回滚" }));
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/entries",
      expect.objectContaining({
        method: "PATCH",
        body: expect.stringContaining('"action":"rollback"')
      })
    );
    expect(await screen.findByText("最近一次工作流动作")).toBeInTheDocument();
    expect(aiRequests).toEqual([
      { title: "你好，世界", body: "First article" },
      { title: "AI 生成标题", body: "AI 生成正文" }
    ]);
  });

  it("supports scoped content sections for built-in content types", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input.toString();
      const method = init?.method ?? "GET";

      if (url === "/api/admin/entries?workspaceId=workspace_acme" && method === "GET") {
        return jsonResponse({
          data: [
            {
              id: "page_1",
              workspaceId: "workspace_acme",
              contentTypeId: "ctype_pages",
              contentTypeSlug: "pages",
              slug: "about",
              title: "关于我们",
              values: { body: "页面正文" },
              revisions: [
                {
                  id: "page_rev_1",
                  revisionNumber: 1,
                  state: "draft",
                  data: { body: "页面正文" },
                  createdAt: "2026-04-08T00:00:00.000Z",
                  updatedAt: "2026-04-08T00:00:00.000Z"
                }
              ],
              createdAt: "2026-04-08T00:00:00.000Z",
              updatedAt: "2026-04-08T00:00:00.000Z",
              currentRevision: {
                id: "page_rev_1",
                revisionNumber: 1,
                state: "draft",
                data: { body: "页面正文" },
                createdAt: "2026-04-08T00:00:00.000Z",
                updatedAt: "2026-04-08T00:00:00.000Z"
              },
              publicationHistory: []
            },
            {
              id: "post_1",
              workspaceId: "workspace_acme",
              contentTypeId: "ctype_posts",
              contentTypeSlug: "posts",
              slug: "hello",
              title: "文章",
              values: { body: "文章正文" },
              revisions: [
                {
                  id: "post_rev_1",
                  revisionNumber: 1,
                  state: "draft",
                  data: { body: "文章正文" },
                  createdAt: "2026-04-08T00:00:00.000Z",
                  updatedAt: "2026-04-08T00:00:00.000Z"
                }
              ],
              createdAt: "2026-04-08T00:00:00.000Z",
              updatedAt: "2026-04-08T00:00:00.000Z",
              currentRevision: {
                id: "post_rev_1",
                revisionNumber: 1,
                state: "draft",
                data: { body: "文章正文" },
                createdAt: "2026-04-08T00:00:00.000Z",
                updatedAt: "2026-04-08T00:00:00.000Z"
              },
              publicationHistory: []
            }
          ],
          meta: { count: 2 }
        });
      }

      if (url === "/api/admin/content-types?workspaceId=workspace_acme" && method === "GET") {
        return jsonResponse({
          data: [
            {
              id: "ctype_pages",
              name: "页面",
              slug: "pages",
              fields: []
            },
            {
              id: "ctype_posts",
              name: "文章",
              slug: "posts",
              fields: []
            }
          ]
        });
      }

      throw new Error(`Unexpected fetch call: ${method} ${url}`);
    });

    vi.stubGlobal("fetch", fetchMock);

    const { EntriesAdminShell } = await import(
      "../../../components/content/entries-admin-shell"
    );

    render(
      <EntriesAdminShell
        workspaceId="workspace_acme"
        scopedContentTypeSlug="pages"
        sectionKey="pages"
      />
    );

    expect(await screen.findByRole("heading", { name: "页面管理" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /关于我们/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /文章/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "新建页面" })).toBeInTheDocument();
    expect(screen.queryByLabelText("内容类型 Slug")).not.toBeInTheDocument();
  });
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json"
    }
  });
}
