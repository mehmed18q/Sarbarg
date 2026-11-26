const ID_PATTERN = /^[\w-]{1,64}$/;

/** A random id such as "h_3f9c0a1b2d4e5f60"; the prefix tells what it identifies. */
export function createId(prefix) {
  return `${prefix}_${crypto.randomUUID().replaceAll('-', '').slice(0, 16)}`;
}

/**
 * Hands out ids while normalizing data: keeps an existing id when it is well formed and not taken
 * yet, and creates a new one otherwise. With `fresh`, every id is new (used for copies and imports).
 */
export class IdAllocator {
  #taken = new Set();
  #fresh;

  constructor({ fresh = false } = {}) {
    this.#fresh = fresh;
  }

  claim(candidate, prefix) {
    const reusable =
      !this.#fresh && typeof candidate === 'string' && ID_PATTERN.test(candidate) && !this.#taken.has(candidate);
    const id = reusable ? candidate : createId(prefix);
    this.#taken.add(id);
    return id;
  }
}
