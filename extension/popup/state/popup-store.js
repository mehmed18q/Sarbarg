/**
 * The popup's single source of truth: the state, the background's latest sync status and the
 * view preferences (selected profile and tab). Views read it; commands change it through
 * `update`, which notifies observers and saves. Typing is saved after a short pause, every other
 * change at once. Changes made elsewhere (another window, the background) flow in through the
 * repository.
 */
import { isNormalized, normalizeState } from '../../core/model.js';
import { asRecord, isRecord, oneOf } from '../../core/values.js';

/** @typedef {import('../../core/types.js').State} State */
/** @typedef {import('../../core/types.js').SyncStatus} SyncStatus */
/** @typedef {{ selectedId: string | null, tab: 'request' | 'response' | 'filters' }} ViewPreferences */

export const EDITOR_TABS = Object.freeze(['request', 'response', 'filters']);
const TYPING_SAVE_DELAY = 350;

export class PopupStore {
  #repository;
  #state;
  #status;
  #view;
  #listeners = new Set();
  #pendingSave = null;

  /**
   * Loads the stored data, saving it back when normalizing changed it (on a fresh install this
   * creates the first profile), and starts listening for changes made elsewhere.
   * @param {import('../../platform/storage-repository.js').StorageRepository} repository
   * @param {{ profileName: string }} defaults  Name of the first profile on a fresh install.
   */
  static async open(repository, defaults) {
    const stored = await repository.load();
    const store = new PopupStore(repository, {
      state: normalizeState(stored.state, defaults),
      status: normalizeStatus(stored.status),
      view: normalizeView(stored.view),
    });
    if (!isNormalized(stored.state, store.state)) await repository.saveState(store.state);
    repository.watch((topic, value) => store.#receive(topic, value));
    return store;
  }

  constructor(repository, { state, status, view }) {
    this.#repository = repository;
    this.#state = state;
    this.#status = status;
    this.#view = view;
  }

  /** @returns {State} */
  get state() {
    return this.#state;
  }

  /** @returns {SyncStatus} */
  get status() {
    return this.#status;
  }

  /** @returns {ViewPreferences} */
  get view() {
    return this.#view;
  }

  get selectedProfile() {
    return this.#state.profiles.find((profile) => profile.id === this.#view.selectedId) ?? this.#state.profiles[0];
  }

  /**
   * Applies `change` to the state, then notifies and saves.
   * @param {(state: State) => void} change  Mutates the state it receives.
   * @param {{ typing?: boolean }} [options]  `typing` delays the save until the user pauses.
   */
  update(change, { typing = false } = {}) {
    change(this.#state);
    this.#notify();
    this.#scheduleSave(typing ? TYPING_SAVE_DELAY : 0);
  }

  /** @param {Partial<ViewPreferences>} changes */
  updateView(changes) {
    this.#view = { ...this.#view, ...changes };
    this.#notify();
    this.#repository.saveView(this.#view);
  }

  /** A copy of the state to hand back to `restore`, for undo. */
  snapshot() {
    return structuredClone(this.#state);
  }

  /** @param {State} snapshot */
  restore(snapshot) {
    this.#state = snapshot;
    this.#notify();
    this.#scheduleSave(0);
  }

  /** Saves pending typing right away; called when the window is about to close. */
  flush() {
    if (this.#pendingSave !== null) this.#save();
  }

  /** @param {() => void} listener  Called after every change. @returns {() => void} unsubscribe */
  subscribe(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #receive(topic, value) {
    if (topic === 'state') this.#state = normalizeState(value);
    if (topic === 'status') this.#status = normalizeStatus(value);
    this.#notify();
  }

  #scheduleSave(delay) {
    clearTimeout(this.#pendingSave);
    if (delay === 0) this.#save();
    else this.#pendingSave = setTimeout(() => this.#save(), delay);
  }

  #save() {
    clearTimeout(this.#pendingSave);
    this.#pendingSave = null;
    this.#repository.saveState(this.#state).catch((error) => console.error('Sarbarg could not save.', error));
  }

  #notify() {
    for (const listener of this.#listeners) listener();
  }
}

/** @returns {SyncStatus} */
function normalizeStatus(raw) {
  const status = asRecord(raw);
  return {
    ruleCount: Number.isInteger(status.ruleCount) ? status.ruleCount : 0,
    issues: isRecord(status.issues) ? status.issues : {},
    updatedAt: Number(status.updatedAt) || 0,
  };
}

/** @returns {ViewPreferences} */
function normalizeView(raw) {
  const view = asRecord(raw);
  return {
    selectedId: typeof view.selectedId === 'string' ? view.selectedId : null,
    tab: oneOf(view.tab, EDITOR_TABS, 'request'),
  };
}
