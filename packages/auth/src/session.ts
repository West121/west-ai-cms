export const workspaceRoleKeys = [
  "OWNER",
  "ADMIN",
  "EDITOR",
  "AUTHOR",
  "VIEWER"
] as const;

export type WorkspaceRoleKey = (typeof workspaceRoleKeys)[number];

export const workspaceSessionCookieName = "west-ai-cms.session";
export const workspaceSessionMaxAgeSeconds = 60 * 60 * 24 * 7;

export type WorkspaceSummary = {
  id: string;
  slug: string;
  name: string;
};

export type WorkspaceMembership = {
  userId: string;
  workspaceId: string;
  role: WorkspaceRoleKey;
};

export type WorkspaceSession = {
  userId: string;
  workspace: WorkspaceSummary;
  membership: WorkspaceMembership;
};

type SignedWorkspaceSession = {
  version: 1;
  issuedAt: number;
  expiresAt: number;
  session: WorkspaceSession;
};

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function isWorkspaceRoleKey(value: string): value is WorkspaceRoleKey {
  return workspaceRoleKeys.includes(value as WorkspaceRoleKey);
}

export function createWorkspaceSession(input: WorkspaceSession): WorkspaceSession {
  return {
    userId: input.userId,
    workspace: {
      id: input.workspace.id,
      slug: input.workspace.slug,
      name: input.workspace.name
    },
    membership: {
      userId: input.membership.userId,
      workspaceId: input.membership.workspaceId,
      role: input.membership.role
    }
  };
}

export function isWorkspaceSummary(value: unknown): value is WorkspaceSummary {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as WorkspaceSummary).id === "string" &&
    typeof (value as WorkspaceSummary).slug === "string" &&
    typeof (value as WorkspaceSummary).name === "string"
  );
}

export function isWorkspaceMembership(value: unknown): value is WorkspaceMembership {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as WorkspaceMembership).userId === "string" &&
    typeof (value as WorkspaceMembership).workspaceId === "string" &&
    typeof (value as WorkspaceMembership).role === "string" &&
    isWorkspaceRoleKey((value as WorkspaceMembership).role)
  );
}

export function isWorkspaceSession(value: unknown): value is WorkspaceSession {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as WorkspaceSession).userId === "string" &&
    isWorkspaceSummary((value as WorkspaceSession).workspace) &&
    isWorkspaceMembership((value as WorkspaceSession).membership)
  );
}

function getNowMillis(now: number | Date | undefined): number {
  if (now instanceof Date) {
    return now.getTime();
  }

  if (typeof now === "number") {
    return now;
  }

  return Date.now();
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function fromBase64Url(value: string): Uint8Array {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = `${base64}${"=".repeat((4 - (base64.length % 4)) % 4)}`;
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
}

async function signWorkspaceSessionPayload(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, textEncoder.encode(payload));

  return toBase64Url(new Uint8Array(signature));
}

async function verifyWorkspaceSessionPayload(
  payload: string,
  signature: string,
  secret: string
): Promise<boolean> {
  const expectedSignature = await signWorkspaceSessionPayload(payload, secret);

  if (expectedSignature.length !== signature.length) {
    return false;
  }

  let mismatch = 0;

  for (let index = 0; index < expectedSignature.length; index += 1) {
    mismatch |= expectedSignature.charCodeAt(index) ^ signature.charCodeAt(index);
  }

  return mismatch === 0;
}

function isSignedWorkspaceSession(value: unknown): value is SignedWorkspaceSession {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as SignedWorkspaceSession).version === 1 &&
    typeof (value as SignedWorkspaceSession).issuedAt === "number" &&
    typeof (value as SignedWorkspaceSession).expiresAt === "number" &&
    isWorkspaceSession((value as SignedWorkspaceSession).session)
  );
}

export async function createWorkspaceSessionCookie(
  session: WorkspaceSession,
  secret: string,
  options?: {
    maxAgeSeconds?: number;
    now?: number | Date;
  }
): Promise<string> {
  const issuedAt = getNowMillis(options?.now);
  const expiresAt = issuedAt + (options?.maxAgeSeconds ?? workspaceSessionMaxAgeSeconds) * 1000;
  const payload: SignedWorkspaceSession = {
    version: 1,
    issuedAt,
    expiresAt,
    session: createWorkspaceSession(session)
  };
  const encodedPayload = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const signature = await signWorkspaceSessionPayload(encodedPayload, secret);

  return `${encodedPayload}.${signature}`;
}

export async function parseWorkspaceSessionCookie(
  value: string,
  secret: string,
  options?: {
    now?: number | Date;
  }
): Promise<WorkspaceSession | null> {
  const [encodedPayload, signature] = value.split(".");

  if (!encodedPayload || !signature) {
    return null;
  }

  try {
    const payload = textDecoder.decode(fromBase64Url(encodedPayload));

    if (!(await verifyWorkspaceSessionPayload(encodedPayload, signature, secret))) {
      return null;
    }

    const parsed = JSON.parse(payload) as unknown;

    if (!isSignedWorkspaceSession(parsed)) {
      return null;
    }

    if (parsed.expiresAt <= getNowMillis(options?.now)) {
      return null;
    }

    return createWorkspaceSession(parsed.session);
  } catch {
    return null;
  }
}
