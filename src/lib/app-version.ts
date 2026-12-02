/**
 * Build-time app version resolution.
 *
 * The version shown in Settings is baked in at build time by Vite (see
 * `vite.config.ts`, which defines the `__APP_VERSION__` global). This module
 * holds the pure decision: prefer a semver Git tag, otherwise fall back to the
 * `version` field in `package.json`.
 */

/** `MAJOR.MINOR.PATCH` with optional `-prerelease` / `+build` metadata. */
const SEMVER = /^v?(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

/**
 * Resolves the app version.
 *
 * @param packageVersion `version` from `package.json` — the fallback.
 * @param gitTag         Nearest Git tag (e.g. `v1.2.3`), or null when unavailable.
 * @returns A semver string, without the leading `v`.
 */
export function resolveAppVersion(
  packageVersion: string,
  gitTag: string | null | undefined,
): string {
  const tag = typeof gitTag === "string" ? gitTag.trim() : "";
  if (SEMVER.test(tag)) {
    return tag.replace(/^v/, "");
  }
  return packageVersion;
}
