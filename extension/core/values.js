/** Forgiving readers for data of unknown shape: stored state, older versions and import files. */

export const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

export const asRecord = (value) => (isRecord(value) ? value : {});

export const asList = (value) => (Array.isArray(value) ? value : []);

export const asFlag = (value, fallback) => (typeof value === 'boolean' ? value : fallback);

export const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);

/** A string (numbers are accepted and converted), cut to `maxLength`; anything else becomes ''. */
export function asText(value, maxLength = Infinity) {
  if (typeof value === 'string') return value.slice(0, maxLength);
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

/**
 * Structural equality for JSON-like data. The order of object keys is ignored, because storage
 * does not keep it: Chrome, for one, returns keys sorted.
 */
export function isSameData(a, b) {
  if (a === b) return true;
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((item, index) => isSameData(item, b[index]));
  }
  if (!isRecord(a) || !isRecord(b)) return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && isSameData(a[key], b[key]))
  );
}
