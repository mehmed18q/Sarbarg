/**
 * Tab ids only mean something while the tab is open, and the browser hands them out again after
 * a restart. A profile locked to a tab that is gone is therefore marked closed: it then applies
 * nowhere, instead of to whichever tab inherits the id.
 */
import { normalizeState } from '../core/model.js';

export class TabLockKeeper {
  #repository;
  #onLocksChanged;

  /**
   * @param {object} dependencies
   * @param {import('../platform/storage-repository.js').StorageRepository} dependencies.repository
   * @param {() => void} dependencies.onLocksChanged
   */
  constructor({ repository, onLocksChanged }) {
    this.#repository = repository;
    this.#onLocksChanged = onLocksChanged;
  }

  /** Called when a tab closes. */
  release(tabId) {
    return this.#markClosed((lock) => lock.id === tabId);
  }

  /** Called when the browser starts: no tab of the previous session exists any more. */
  releaseAll() {
    return this.#markClosed(() => true);
  }

  async #markClosed(isGone) {
    const { state: stored } = await this.#repository.load();
    if (!stored) return;
    const state = normalizeState(stored);
    const closedLocks = state.profiles
      .map((profile) => profile.filters.tab)
      .filter((lock) => lock && !lock.closed && isGone(lock));
    if (closedLocks.length === 0) return;

    for (const lock of closedLocks) lock.closed = true;
    await this.#repository.saveState(state);
    this.#onLocksChanged();
  }
}
