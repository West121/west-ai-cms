import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("audit center page", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("loads recent audit events and applies filters", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = input.toString();

      if (url === "/api/admin/audit?workspaceId=workspace_acme") {
        return jsonResponse({
          data: [
            {
              id: "audit_1",
              workspaceId: "workspace_acme",
              actorId: "user_admin",
              action: "entry.publish",
              targetType: "entry",
              targetId: "entry_1",
              metadata: { revisionId: "rev_1" },
              createdAt: "2026-04-08T00:00:00.000Z"
            },
            {
              id: "audit_2",
              workspaceId: "workspace_acme",
              actorId: "user_editor",
              action: "entry.archive",
              targetType: "entry",
              targetId: "entry_2",
              metadata: {},
              createdAt: "2026-04-07T00:00:00.000Z"
            }
          ],
          meta: { count: 2 }
        });
      }

      if (
        url ===
        "/api/admin/audit?workspaceId=workspace_acme&action=entry.publish&targetType=entry&actorId=user_admin"
      ) {
        return jsonResponse({
          data: [
            {
              id: "audit_1",
              workspaceId: "workspace_acme",
              actorId: "user_admin",
              action: "entry.publish",
              targetType: "entry",
              targetId: "entry_1",
              metadata: { revisionId: "rev_1" },
              createdAt: "2026-04-08T00:00:00.000Z"
            }
          ],
          meta: { count: 1 }
        });
      }

      throw new Error(`Unexpected fetch call: ${url}`);
    });

    vi.stubGlobal("fetch", fetchMock);
    Object.defineProperty(window, "fetch", {
      configurable: true,
      value: fetchMock,
      writable: true
    });

    const { AuditCenter } = await import("../src/components/audit/audit-center");

    render(<AuditCenter workspaceId="workspace_acme" />);

    expect(
      await screen.findByRole("heading", { name: "审计中心", level: 1 })
    ).toBeInTheDocument();
    expect(await screen.findByText("entry.publish")).toBeInTheDocument();
    expect(await screen.findByText("user_editor")).toBeInTheDocument();

    await act(async () => {
      fireEvent.change(screen.getByLabelText("动作"), {
        target: { value: "entry.publish" }
      });
      fireEvent.change(screen.getByLabelText("目标类型"), {
        target: { value: "entry" }
      });
      fireEvent.change(screen.getByLabelText("执行人"), {
        target: { value: "user_admin" }
      });
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "应用筛选" }));
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/audit?workspaceId=workspace_acme&action=entry.publish&targetType=entry&actorId=user_admin",
        expect.objectContaining({
          method: "GET",
          cache: "no-store"
        })
      );
    });

    expect(await screen.findByText("entry / entry_1")).toBeInTheDocument();
    expect(screen.getByText("1 条记录")).toBeInTheDocument();
  });

  it("renders the page with the resolved workspace", async () => {
    vi.doMock("../src/lib/current-workspace", () => ({
      resolveCurrentWorkspaceId: vi.fn(async () => "workspace_acme")
    }));
    vi.doMock("../src/components/audit/audit-center", () => ({
      AuditCenter: ({ workspaceId }: { workspaceId: string }) => (
        <div data-testid="audit-center">{workspaceId}</div>
      )
    }));

    const { default: AuditPage } = await import("../src/app/(dashboard)/audit/page");
    const element = await AuditPage();
    render(element);

    expect(await screen.findByTestId("audit-center")).toHaveTextContent("workspace_acme");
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
