import { describe, it, expect } from "vitest";
import { resolveAppVersion } from "./app-version";

describe("resolveAppVersion", () => {
  it("falls back to the package.json version when no git tag is available", () => {
    expect(resolveAppVersion("0.1.0", null)).toBe("0.1.0");
    expect(resolveAppVersion("0.1.0", undefined)).toBe("0.1.0");
    expect(resolveAppVersion("0.1.0", "")).toBe("0.1.0");
    expect(resolveAppVersion("0.1.0", "   ")).toBe("0.1.0");
  });

  it("prefers a semver git tag, stripping the leading v", () => {
    expect(resolveAppVersion("0.1.0", "v2.3.4")).toBe("2.3.4");
    expect(resolveAppVersion("0.1.0", "2.3.4")).toBe("2.3.4");
    expect(resolveAppVersion("0.1.0", " v10.20.30 ")).toBe("10.20.30");
  });

  it("keeps semver pre-release and build metadata", () => {
    expect(resolveAppVersion("0.1.0", "v2.3.4-beta.1")).toBe("2.3.4-beta.1");
    expect(resolveAppVersion("0.1.0", "v2.3.4+build.5")).toBe("2.3.4+build.5");
  });

  it("ignores tags that are not semver", () => {
    expect(resolveAppVersion("0.1.0", "latest")).toBe("0.1.0");
    expect(resolveAppVersion("0.1.0", "v1.2")).toBe("0.1.0");
    expect(resolveAppVersion("0.1.0", "release-1.2.3")).toBe("0.1.0");
  });
});
