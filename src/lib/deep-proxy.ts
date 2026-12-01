/**
 * Test helper: deeply wraps every object and array in a `Proxy`, mimicking the
 * deep Proxies Svelte 5 `$state()` installs on assigned object graphs.
 *
 * Used to prove storage layers strip reactive wrappers before structured
 * cloning (IndexedDB) or JSON serialisation (localStorage). Not imported by
 * application code.
 */
export function deepProxy<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => deepProxy(item)) as unknown as T;
  }
  if (typeof value === "object" && value !== null) {
    const copy: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      copy[key] = deepProxy(entry);
    }
    return new Proxy(copy, {}) as T;
  }
  return value;
}
