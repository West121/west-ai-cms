import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("MediaLibraryManager and MediaPage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("loads the list, uploads a file, and refreshes the list", async () => {
    const assets: any[] = [
      {
        id: "media_1",
        workspaceId: "workspace_acme",
        filename: "cover.png",
        storageKey: "workspace_acme/cover.png",
        url: "http://localhost/media/workspace_acme/cover.png",
        mimeType: "image/png",
        size: 2048,
        title: "Cover image",
        altText: "Homepage cover",
        createdAt: "2026-04-07T00:00:00.000Z",
        updatedAt: "2026-04-07T00:00:00.000Z"
      }
    ];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input.toString();
      const method = init?.method ?? "GET";

      if (url === "/api/admin/media/upload?workspaceId=workspace_acme" && method === "GET") {
        return jsonResponse({ data: assets });
      }

      if (url === "/api/admin/media/upload" && method === "POST") {
        const body = init?.body as FormData;
        expect(body.get("workspaceId")).toBe("workspace_acme");
        expect(body.get("title")).toBe("New title");
        expect(body.get("altText")).toBe("New alt text");

        const file = body.get("file") as File;
        assets.unshift({
          id: "media_2",
          workspaceId: "workspace_acme",
          filename: file.name,
          storageKey: "workspace_acme/new-image.png",
          url: "http://localhost/media/workspace_acme/new-image.png",
          mimeType: file.type,
          size: file.size,
          title: "New title",
          altText: "New alt text",
          createdAt: "2026-04-08T00:00:00.000Z",
          updatedAt: "2026-04-08T00:00:00.000Z"
        });

        return jsonResponse({ data: assets[0] }, 201);
      }

      throw new Error(`Unexpected fetch call: ${method} ${url}`);
    });

    vi.stubGlobal("fetch", fetchMock);
    Object.defineProperty(window, "fetch", {
      configurable: true,
      value: fetchMock,
      writable: true
    });

    const { MediaLibraryManager } = await import(
      "../src/components/media/media-library-manager"
    );

    render(<MediaLibraryManager workspaceId="workspace_acme" />);

    expect(
      await screen.findByRole("heading", { name: "媒体库", level: 1 })
    ).toBeInTheDocument();
    expect(await screen.findByText("cover.png")).toBeInTheDocument();

    await act(async () => {
      fireEvent.change(screen.getByLabelText("选择文件"), {
        target: {
          files: [new File(["new-image"], "new-image.png", { type: "image/png" })]
        }
      });
    });

    await act(async () => {
      fireEvent.change(screen.getByLabelText("标题"), {
        target: { value: "New title" }
      });
      fireEvent.change(screen.getByLabelText("替代文本"), {
        target: { value: "New alt text" }
      });
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "上传" }));
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/media/upload",
        expect.objectContaining({
          method: "POST"
        })
      );
    });

    expect(await screen.findByText("new-image.png")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("媒体文件已上传。");
  });

  it("shows an error state when the list load fails", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ error: "server failed" }, 500));
    vi.stubGlobal("fetch", fetchMock);
    Object.defineProperty(window, "fetch", {
      configurable: true,
      value: fetchMock,
      writable: true
    });

    const { MediaLibraryManager } = await import(
      "../src/components/media/media-library-manager"
    );

    render(<MediaLibraryManager workspaceId="workspace_acme" />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to load media assets (500)"
    );
  });

  it("renders the page with the resolved workspace", async () => {
    vi.doMock("../src/lib/current-workspace", () => ({
      resolveCurrentWorkspaceId: vi.fn(async () => "workspace_acme")
    }));
    vi.doMock("../src/components/media/media-library-manager", () => ({
      MediaLibraryManager: () => <div data-testid="media-library-manager" />
    }));

    const { default: MediaPage } = await import("../src/app/(dashboard)/media/page");

    const element = await MediaPage();
    render(element);

    expect(
      await screen.findByTestId("media-library-manager")
    ).toBeInTheDocument();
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
