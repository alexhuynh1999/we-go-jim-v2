import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { VitePWA } from "vite-plugin-pwa";
import { resolveAppVersion } from "./src/lib/app-version";

const packageVersion = (
  JSON.parse(
    readFileSync(new URL("./package.json", import.meta.url), "utf-8"),
  ) as { version: string }
).version;

/** Nearest Git tag (`v1.2.3`), or null when unavailable (shallow clone / no tags). */
function nearestGitTag(): string | null {
  try {
    return execSync("git describe --tags --abbrev=0", {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
  } catch {
    return null;
  }
}

const appVersion = resolveAppVersion(packageVersion, nearestGitTag());

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  plugins: [
    svelte(),
    VitePWA({
      registerType: "autoUpdate",
      scope: "/",
      includeAssets: [
        "favicon.svg",
        "apple-touch-icon.png",
        "mask-icon.svg",
      ],
      manifest: {
        name: "We Go Jim",
        short_name: "WeGoJim",
        description: "A free, local-first PWA for tracking gym workouts",
        theme_color: "#1a1a2e",
        background_color: "#16213e",
        display: "standalone",
        orientation: "portrait",
        start_url: "/we-go-jim-v2/",
        scope: "/we-go-jim-v2/",
        icons: [
          {
            src: "pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,json}"],
        runtimeCaching: [
          {
            urlPattern: /^https?:\/\/.*/,
            handler: "NetworkFirst",
            options: {
              cacheName: "external-cache",
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24,
              },
            },
          },
        ],
      },
    }),
  ],
  base: '/we-go-jim-v2/',
});
