import { cookies } from "next/headers";
import { getWorkspaceSessionFromRequest } from "./auth";

function isDemoModeEnabled() {
  return process.env.CMS_DEMO_MODE === "true";
}

function getDemoWorkspaceId() {
  return process.env.CMS_DEMO_WORKSPACE_ID?.trim() || "workspace_acme";
}

export async function resolveCurrentWorkspaceId() {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");

  if (cookieHeader) {
    const session = await getWorkspaceSessionFromRequest(
      new Request("http://localhost", {
        headers: {
          cookie: cookieHeader
        }
      })
    );

    if (session?.workspace.id) {
      return session.workspace.id;
    }
  }

  return isDemoModeEnabled() ? getDemoWorkspaceId() : null;
}
