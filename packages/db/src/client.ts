import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var __westAiCmsPrisma__: PrismaClient | undefined;
}

export const db =
  globalThis.__westAiCmsPrisma__ ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"]
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.__westAiCmsPrisma__ = db;
}
