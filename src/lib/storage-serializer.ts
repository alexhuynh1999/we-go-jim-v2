/**
 * Prepares a value for browser storage (IndexedDB or localStorage).
 *
 * Svelte 5 `$state()` wraps assigned objects in Proxies. IndexedDB's
 * structured clone algorithm throws "Proxy object could not be cloned" on
 * those wrappers, and localStorage cannot store live objects at all. This
 * helper round-trips through JSON to obtain a plain, serialisable copy.
 *
 * Note: JSON semantics apply. `undefined` values and non-JSON types are
 * dropped; callers should keep domain values plain objects, arrays, strings,
 * numbers, booleans, and null.
 */
export function storable<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}
