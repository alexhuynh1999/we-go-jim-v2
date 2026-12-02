import { defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";

export default defineConfig({
  plugins: [svelte({ hot: false })],
  // Svelte 5 ships separate server/client builds. Vitest transforms in SSR
  // mode by default, which resolves the server build and makes `mount`
  // unavailable. Prefer the browser build under jsdom so component tests work.
  resolve: {
    conditions: ["browser"],
  },
  test: {
    globals: true,
    environment: "jsdom",
    include: ["src/**/*.{test,spec}.{js,ts}"],
  },
});