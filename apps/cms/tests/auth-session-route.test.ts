import { NextRequest } from "next/server";
import { POST as loginPOST } from "../src/app/api/auth/login/route";
import { POST as logoutPOST } from "../src/app/api/auth/logout/route";
import { middleware } from "../src/middleware";
import {
  getWorkspaceSessionFromRequest,
  workspaceSessionCookieName
} from "../src/lib/auth";

describe("auth session routes", () => {
  const previousSecret = process.env.AUTH_SECRET;

  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret";
  });

  afterEach(() => {
    if (previousSecret) {
      process.env.AUTH_SECRET = previousSecret;
    } else {
      delete process.env.AUTH_SECRET;
    }
  });

  it("creates a signed workspace session cookie for a valid membership", async () => {
    const response = await loginPOST(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: "admin@acme.test",
          workspaceSlug: "acme"
        })
      })
    );

    expect(response.status).toBe(200);

    const cookieHeader = response.headers.get("set-cookie");
    expect(cookieHeader).toContain(`${workspaceSessionCookieName}=`);

    const session = await getWorkspaceSessionFromRequest({
      headers: new Headers({
        cookie: cookieHeader ?? ""
      })
    });

    expect(session?.userId).toBeTruthy();
    expect(session?.workspace.slug).toBe("acme");
    expect(session?.membership.role).toBe("OWNER");
  });

  it("clears the session cookie on logout", async () => {
    const response = await logoutPOST(
      new Request("http://localhost/api/auth/logout", {
        method: "POST"
      })
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain(
      `${workspaceSessionCookieName}=;`
    );
  });

  it("redirects dashboard requests without a valid session", async () => {
    const request = new NextRequest("http://localhost/dashboard");
    const response = await middleware(request);

    expect(response?.status).toBe(307);
    expect(response?.headers.get("location")).toBe("http://localhost/login");
  });
});
