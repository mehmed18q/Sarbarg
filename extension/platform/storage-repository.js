/**
 * Reads and writes Sarbarg's data in `storage.local`, and reports changes made elsewhere: in
 * another popup, the full-page view or the background. Every write is tagged with the writer, so
 * a repository can ignore the echo of its own writes; readers never see the tag.
 */
import { STORAGE_KEYS } from '../core/constants.js';
import { createId } from '../core/ids.js';

/** @typedef {'state' | 'status'} Topic */

const WATCHED_TOPICS = /** @type {Topic[]} */ (['state', 'status']);

export class StorageRepository {
  #area;
  #changes;
  #writer;

  /**
   * @param {object} storage  The `storage` namespace of the WebExtension API.
   * @param {string} role  Who writes, for debugging ("popup", "background").
   */
  constructor(storage, role) {
    this.#area = storage.local;
    this.#changes = storage.onChanged;
    this.#writer = createId(role);
  }

  /** @returns {Promise<{ state: unknown, status: unknown, view: unknown }>} raw stored values */
  async load() {
    const stored = await this.#area.get(Object.values(STORAGE_KEYS));
    return {
      state: untag(stored[STORAGE_KEYS.state]),
      status: untag(stored[STORAGE_KEYS.status]),
      view: stored[STORAGE_KEYS.view] ?? null,
    };
  }

  saveState(state) {
    return this.#write(STORAGE_KEYS.state, state);
  }

  saveStatus(status) {
    return this.#write(STORAGE_KEYS.status, status);
  }

  /** View preferences (selected profile and tab) are per user, not per writer, so not tagged. */
  saveView(view) {
    return this.#area.set({ [STORAGE_KEYS.view]: view });
  }

  /**
   * Calls `listener(topic, value)` when the state or status changes through someone else.
   * @param {(topic: Topic, value: unknown) => void} listener
   */
  watch(listener) {
    this.#changes.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      for (const topic of WATCHED_TOPICS) {
        const change = changes[STORAGE_KEYS[topic]];
        if (change && change.newValue?.writer !== this.#writer) listener(topic, untag(change.newValue));
      }
    });
  }

  #write(key, value) {
    return this.#area.set({ [key]: { ...value, writer: this.#writer } });
  }
}

/** The stored value without the writer tag, or null when nothing is stored. */
function untag(value) {
  if (!value) return null;
  const { writer: _writer, ...data } = value;
  return data;
}
