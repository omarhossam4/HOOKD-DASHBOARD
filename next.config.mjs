import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["@googleapis/sheets"],
  // Explicit "@/..." alias (mirrors tsconfig "paths") so it also works in paths containing spaces.
  webpack: (config) => {
    config.resolve.alias = { ...(config.resolve.alias ?? {}), "@": root };
    return config;
  },
};

export default nextConfig;
