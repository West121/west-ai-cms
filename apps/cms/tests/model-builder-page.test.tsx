import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ContentModelsManager } from "../src/components/models/content-models-manager";

const contentTypesResponse = {
  data: [
    {
      id: "post",
      name: "文章",
      slug: "post",
      fields: [
        {
          name: "标题",
          slug: "title",
          type: "text",
          required: true,
          localized: true,
          aiEnabled: true
        }
      ]
    }
  ]
};

describe("Models page", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => contentTypesResponse
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            data: {
              id: "article",
              name: "文章",
              slug: "article",
              fields: [
                { name: "标题", slug: "headline", type: "text", required: true },
                { name: "阅读时长", slug: "readingTime", type: "number", required: false }
              ]
            }
          })
        })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("lists content types and creates a model with editable fields", async () => {
    render(<ContentModelsManager workspaceId="workspace_acme" />);

    expect(await screen.findByText("文章")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("模型名称"), {
      target: { value: "文章" }
    });
    fireEvent.change(screen.getByLabelText("模型 Slug"), {
      target: { value: "article" }
    });

    fireEvent.change(screen.getByLabelText("字段名称 1"), {
      target: { value: "标题" }
    });
    fireEvent.change(screen.getByLabelText("字段 Slug 1"), {
      target: { value: "headline" }
    });
    fireEvent.change(screen.getByLabelText("字段类型 1"), {
      target: { value: "text" }
    });
    fireEvent.click(screen.getByLabelText("字段 1 必填"));
    fireEvent.click(screen.getByLabelText("本地化 1"));
    fireEvent.click(screen.getByLabelText("启用 AI 1"));

    fireEvent.click(screen.getByRole("button", { name: "新增字段" }));
    fireEvent.change(screen.getByLabelText("字段名称 2"), {
      target: { value: "阅读时长" }
    });
    fireEvent.change(screen.getByLabelText("字段 Slug 2"), {
      target: { value: "readingTime" }
    });
    fireEvent.change(screen.getByLabelText("字段类型 2"), {
      target: { value: "number" }
    });
    fireEvent.click(screen.getByRole("button", { name: "删除字段 2" }));

    fireEvent.click(screen.getByRole("button", { name: "创建内容模型" }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/admin/content-types?workspaceId=workspace_acme",
        expect.objectContaining({ method: "GET" })
      );
    });

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/admin/content-types",
        expect.objectContaining({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
                workspaceId: "workspace_acme",
                name: "文章",
                slug: "article",
                fields: [
                  {
                    name: "标题",
                    slug: "headline",
                    type: "text",
                    required: true,
                    localized: true,
                    aiEnabled: true
                  }
                ]
              })
        })
      );
    });

    expect(await screen.findByText("article")).toBeInTheDocument();
    expect(screen.getByText(/标题 \(headline\)/i)).toBeInTheDocument();
    expect(screen.getByText(/阅读时长 \(readingTime\)/i)).toBeInTheDocument();
    expect(screen.getByTestId("field-localized-post-title")).toHaveTextContent("本地化");
    expect(screen.getByTestId("field-ai-post-title")).toHaveTextContent("启用 AI");
  });
});
