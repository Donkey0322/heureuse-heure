import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

import type { Plugin, ViteDevServer } from "vite";

import { interfaceFontPlugin } from "./scripts/interface-font.ts";

// The browser talks to one origin, so phones need only the website's port.
const proxy = Object.fromEntries(
  ["/api", "/socket.io"].map((path) => [
    path,
    { target: process.env.API_TARGET ?? "http://127.0.0.1:3001", ws: true },
  ])
);

/** What Vercel sends with every page, so that a preview behaves the same. */
const { headers } = JSON.parse(
  readFileSync(new URL("./vercel.json", import.meta.url), "utf8")
) as { headers: { headers: { key: string; value: string }[] }[] };

/** Serves zh.html for every page below /zh, as vercel.json does. */
const chinesePages = (): Plugin => {
  const serve = ({ middlewares }: Pick<ViteDevServer, "middlewares">) => {
    middlewares.use((request, _response, next) => {
      if (/^\/zh(\/[^.]*)?(\?|$)/.test(request.url ?? ""))
        request.url = "/zh.html";
      next();
    });
  };
  return {
    name: "chinese-pages",
    configureServer: serve,
    configurePreviewServer: serve,
  };
};

// https://vitejs.dev/config/
export default defineConfig(() => {
  const {
    VERCEL,
    VERCEL_ENV,
    VERCEL_GIT_COMMIT_REF,
    VERCEL_GIT_COMMIT_SHA = "",
    VITE_API_URL,
  } = process.env;
  if (VERCEL_ENV === "production" && VERCEL_GIT_COMMIT_REF !== "production") {
    throw new Error("The live site is built from the production branch only.");
  }
  // Without it the website would look for the API on its own address.
  if (VERCEL && !VITE_API_URL) {
    throw new Error("Set VITE_API_URL to the address of the API.");
  }
  return {
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    plugins: [
      react(),
      interfaceFontPlugin(),
      chinesePages(),
      // Tells the release workflow which commit is live.
      VERCEL_GIT_COMMIT_SHA !== "" && {
        name: "deployment-marker",
        generateBundle() {
          this.emitFile({
            type: "asset",
            fileName: "deployment.txt",
            source: VERCEL_GIT_COMMIT_SHA,
          });
        },
      },
    ],
    build: { rollupOptions: { input: ["index.html", "zh.html"] } },
    server: {
      hmr: {
        overlay: false,
      },
      proxy,
    },
    preview: {
      proxy,
      headers: Object.fromEntries(
        headers.flatMap((rule) =>
          rule.headers.map(({ key, value }) => [key, value])
        )
      ),
    },
    test: {
      include: ["tests/{app,modules,scripts}/**/*.test.{ts,tsx}"],
    },
  };
});
