import { describe, it, expect } from "vitest";
import { storable } from "./storage-serializer";

describe("storage-serializer", () => {
  it("returns a plain clone of a simple object", () => {
    const input = { a: 1, b: "two", c: true };
    const result = storable(input);
    expect(result).toEqual(input);
    expect(result).not.toBe(input);
  });

  it("strips Svelte 5-style Proxy wrappers so the result is cloneable", () => {
    const target = { id: "session-1", exercises: [] };
    const proxy = new Proxy(target, {});
    const result = storable(proxy);
    expect(result).toEqual(target);
    expect(result).not.toBe(proxy);
    expect(() => structuredClone(result)).not.toThrow();
  });

  it("strips deeply nested Proxies", () => {
    const plain = { nested: { value: 42 } };
    const proxy = new Proxy(plain, {});
    const result = storable(proxy);
    expect(result.nested).toEqual({ value: 42 });
    expect(result.nested).not.toBe(plain.nested);
    expect(() => structuredClone(result)).not.toThrow();
  });

  it("drops undefined values (JSON semantics)", () => {
    const input = { a: 1, b: undefined };
    const result = storable(input);
    expect(result).toEqual({ a: 1 });
  });

  it("returns primitives unchanged", () => {
    expect(storable(42)).toBe(42);
    expect(storable("hello")).toBe("hello");
    expect(storable(null)).toBe(null);
  });
});
