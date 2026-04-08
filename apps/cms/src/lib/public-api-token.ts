import { NextResponse } from "next/server";
import { authenticateApiToken } from "@west-ai-cms/core/cms/service";
import { getCmsRepository } from "./cms-backend";

export async function requireOptionalPublicApiToken(
  request: Request,
  requiredScope: string
) {
  const authorization = request.headers.get("authorization");

  if (!authorization) {
    return { ok: true as const, token: null };
  }

  const [scheme, credentials] = authorization.split(" ");

  if (scheme !== "Bearer" || !credentials) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Invalid API token" }, { status: 401 })
    };
  }

  const token = await authenticateApiToken(getCmsRepository(), {
    token: credentials,
    requiredScope
  });

  if (!token) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Invalid API token" }, { status: 401 })
    };
  }

  return {
    ok: true as const,
    token
  };
}
