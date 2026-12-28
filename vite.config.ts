import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import Terminal from "vite-plugin-terminal";
import { defineConfig } from "vitest/config";

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => {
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
      // Prints the slideshow's hints in the terminal. Its virtual console module
      // cannot be bundled, so keep it to the dev server.
      command === "serve" &&
        mode === "development" &&
        Terminal({ console: "terminal" }),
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
    server: {
      hmr: {
        overlay: false,
      },
      // The browser talks to one origin, so phones need only this port.
      proxy: Object.fromEntries(
        ["/api", "/socket.io"].map((path) => [
          path,
          {
            target: process.env.API_TARGET ?? "http://127.0.0.1:3001",
            ws: true,
          },
        ])
      ),
    },
    test: {
      include: ["tests/{app,modules,scripts}/**/*.test.{ts,tsx}"],
    },
  };
});
