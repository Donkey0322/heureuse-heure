import react from "@vitejs/plugin-react";
import svgrPlugin from "vite-plugin-svgr";
import Terminal from "vite-plugin-terminal";
import viteTsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => ({
  plugins: [
    react(),
    viteTsconfigPaths(),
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
  },
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
  },
}));
