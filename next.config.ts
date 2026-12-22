import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdfmake reads its font files from disk at runtime; bundling breaks those paths.
  serverExternalPackages: ["pdfmake", "exceljs", "unpdf"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
