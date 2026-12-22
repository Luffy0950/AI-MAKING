import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdfmake reads its font files from disk at runtime; bundling breaks those paths.
  serverExternalPackages: ["pdfmake", "exceljs", "unpdf"],
  // Lets the dev server be opened at http://b-ai.test (Laragon forwards it to port 3000).
  allowedDevOrigins: ["b-ai.test"],
  // Hide the Next.js dev badge (bottom corner). Errors still show when they happen.
  devIndicators: false,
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
