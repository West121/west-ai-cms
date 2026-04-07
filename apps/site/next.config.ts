import type { NextConfig } from "next";
import path from "node:path";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname, "../.."),
  transpilePackages: ["@west-ai-cms/i18n", "@west-ai-cms/sdk"],
  allowedDevOrigins: ["127.0.0.1", "localhost"]
};

export default withNextIntl(nextConfig);
