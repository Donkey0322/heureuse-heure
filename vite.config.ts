import react from "@vitejs/plugin-react";
import svgrPlugin from "vite-plugin-svgr";
import Terminal from "vite-plugin-terminal";
import { defineConfig } from "vitest/config";

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => ({
  plugins: [
    react(),
    svgrPlugin(),
    // Prints the slideshow's hints in the terminal. Its virtual console module
    // cannot be bundled, so keep it to the dev server.
    command === "serve" &&
      mode === "development" &&
      Terminal({ console: "terminal" }),
  ],
  server: {
    hmr: {
      overlay: false,
    },
    // The browser talks to one origin, so phones need only this port.
    proxy: Object.fromEntries(
      ["/api", "/socket.io"].map((path) => [
        path,
        { target: process.env.API_TARGET ?? "http://127.0.0.1:3001", ws: true },
      ])
    ),
  },
  test: {
    include: ["tests/{app,modules}/**/*.test.{ts,tsx}"],
  },
}));
