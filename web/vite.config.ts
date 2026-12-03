import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { configDefaults, defineConfig } from "vitest/config";

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: mode === "pages" ? "/vessel-data-dashboard/" : "/",
  plugins: [react(), tailwindcss()],
  // MapLibre starts its worker as an ES module.
  worker: { format: "es" },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    // e2e/ holds the Playwright tests, which run in a real browser.
    exclude: [...configDefaults.exclude, "e2e/**"],
  },
}));
