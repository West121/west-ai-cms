import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("SearchCenter and SearchPage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("submits a query and renders mixed search results", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input.toString();

      expect(url).toBe("/api/admin/search?workspaceId=workspace_acme&q=search");
      expect(init?.method ?? "GET").toBe("GET");

      return jsonResponse({
        data: [
          {
            id: "entry_1",
            type: "entry",
            title: "Searchable entry",
            description: "posts / searchable-entry",
            updatedAt: "2026-04-08T00:00:00.000Z"
          },
          {
            id: "media_1",
            type: "media",
            title: "Search banner",
            description: "search-banner.png",
            updatedAt: "2026-04-08T00:00:00.000Z"
          }
        ]
      });
    });

    vi.stubGlobal("fetch", fetchMock);
    Object.defineProperty(window, "fetch", {
      configurable: true,
      value: fetchMock,
      writable: true
    });

    const { SearchCenter } = await import(
      "../src/components/search/search-center"
    );

    render(<SearchCenter workspaceId="workspace_acme" />);

    expect(
      await screen.findByRole("heading", { name: "统一搜索入口", level: 1 })
    ).toBeInTheDocument();

    await act(async () => {
      fireEvent.change(screen.getByLabelText("搜索关键词"), {
        target: { value: "search" }
      });
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "搜索" }));
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    expect(await screen.findByText("Searchable entry")).toBeInTheDocument();
    expect(screen.getByText("Search banner")).toBeInTheDocument();
    expect(screen.getByText("entry")).toBeInTheDocument();
    expect(screen.getByText("media")).toBeInTheDocument();
  });

  it("renders the page with the resolved workspace", async () => {
    vi.doMock("../src/lib/current-workspace", () => ({
      resolveCurrentWorkspaceId: vi.fn(async () => "workspace_acme")
    }));
    vi.doMock("../src/components/search/search-center", () => ({
      SearchCenter: () => <div data-testid="search-center" />
    }));

    const { default: SearchPage } = await import("../src/app/(dashboard)/search/page");

    const element = await SearchPage();
    render(element);

    expect(await screen.findByTestId("search-center")).toBeInTheDocument();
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
