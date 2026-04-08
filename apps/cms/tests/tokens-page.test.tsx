import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("ApiTokensManager", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("lists existing tokens and creates a new token", async () => {
    const tokens: Array<{
      id: string;
      workspaceId: string;
      name: string;
      prefix: string;
      scopes: string[];
      isActive: boolean;
      createdAt: string;
      updatedAt: string;
      token?: string;
    }> = [
      {
        id: "token_1",
        workspaceId: "workspace_acme",
        name: "Reader",
        prefix: "abcd1234",
        scopes: ["read:*"],
        isActive: true,
        createdAt: "2026-04-08T00:00:00.000Z",
        updatedAt: "2026-04-08T00:00:00.000Z"
      }
    ];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input.toString();
      const method = init?.method ?? "GET";

      if (url === "/api/admin/tokens?workspaceId=workspace_acme" && method === "GET") {
        return jsonResponse({ data: tokens });
      }

      if (url === "/api/admin/tokens" && method === "POST") {
        tokens.unshift({
          id: "token_2",
          workspaceId: "workspace_acme",
          name: "Preview client",
          prefix: "efgh5678",
          scopes: ["read:pages"],
          isActive: true,
          createdAt: "2026-04-08T01:00:00.000Z",
          updatedAt: "2026-04-08T01:00:00.000Z",
          token: "wacms_efgh5678.secret"
        });

        return jsonResponse({ data: tokens[0] }, 201);
      }

      throw new Error(`Unexpected fetch call: ${method} ${url}`);
    });

    vi.stubGlobal("fetch", fetchMock);

    const { ApiTokensManager } = await import(
      "../src/components/integrations/api-tokens-manager"
    );

    render(<ApiTokensManager workspaceId="workspace_acme" />);

    expect(
      await screen.findByRole("heading", { name: "API Token", level: 1 })
    ).toBeInTheDocument();
    expect(await screen.findByText("Reader")).toBeInTheDocument();

    await act(async () => {
      fireEvent.change(screen.getByLabelText("Token 名称"), {
        target: { value: "Preview client" }
      });
      fireEvent.change(screen.getByLabelText("权限范围"), {
        target: { value: "read:pages" }
      });
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "创建 Token" }));
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/tokens",
        expect.objectContaining({ method: "POST" })
      );
    });

    expect(await screen.findByText("Preview client")).toBeInTheDocument();
    expect(screen.getByText("wacms_efgh5678.secret")).toBeInTheDocument();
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
