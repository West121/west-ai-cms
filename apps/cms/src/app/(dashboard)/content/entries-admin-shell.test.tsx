import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("EntriesAdminShell", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads entries and supports create, edit, and transitions", async () => {
    const entries: any[] = [
      {
        id: "entry_1",
        workspaceId: "workspace_acme",
        contentTypeId: "ctype_1",
        contentTypeSlug: "posts",
        slug: "hello-world",
        title: "你好，世界",
        values: {
          body: "第一篇文章"
        },
        createdAt: "2026-04-07T00:00:00.000Z",
        updatedAt: "2026-04-07T00:00:00.000Z",
        publishedAt: undefined,
        currentRevision: {
          id: "rev_1",
          revisionNumber: 1,
          state: "draft",
          data: {
            body: "第一篇文章"
          },
          createdAt: "2026-04-07T00:00:00.000Z",
          updatedAt: "2026-04-07T00:00:00.000Z"
        }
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
            required: true
          }
        ]
      }
    ];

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

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /你好，世界/ }));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("正文"), {
        target: { value: "更新后的正文" }
      });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "预览" }));
    });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/entries/entry_1/preview-link",
        expect.objectContaining({ method: "GET" })
      );
    });
    expect(screen.getByRole("button", { name: "提交审核" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "AI 草稿" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "质量检查" })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "提交审核" }));
    });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/entries",
        expect.objectContaining({
          method: "PATCH"
        })
      );
    });

    expect(await screen.findByRole("button", { name: "批准" })).toBeInTheDocument();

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
      fireEvent.click(screen.getByRole("button", { name: "创建条目" }));
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/entries",
      expect.objectContaining({ method: "POST" })
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/entries",
      expect.objectContaining({ method: "PATCH" })
    );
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
