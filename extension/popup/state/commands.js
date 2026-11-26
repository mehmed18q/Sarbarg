/**
 * Everything a user can change, as named operations on the store. Controllers turn DOM events
 * into these calls, and nothing else writes to the state. Operations on headers and filters apply
 * to the profile open in the editor (the selected one).
 */
import { LIMITS, PROFILE_COLOR_NAMES, THEMES } from '../../core/constants.js';
import { normalizeDomain } from '../../core/domain.js';
import { copyProfile, createHeader, createProfile, createUrlFilter } from '../../core/model.js';

/**
 * @typedef {import('../../core/types.js').Profile} Profile
 * @typedef {import('../../core/types.js').HeaderListName} HeaderListName
 * @typedef {'excludeDomains' | 'initiatorDomains'} DomainListName
 * @typedef {'resourceTypes' | 'methods'} ChoiceListName
 * @typedef {() => void} Undo
 *
 * @typedef {object} DefaultNames  Localized names for things the user did not name yet.
 * @property {(position: number) => string} newProfile
 * @property {(name: string) => string} copyOf
 */

export class Commands {
  #store;
  #names;

  /**
   * @param {import('./popup-store.js').PopupStore} store
   * @param {() => DefaultNames} names  Read on every use, so a language switch takes effect.
   */
  constructor(store, names) {
    this.#store = store;
    this.#names = names;
  }

  // Profiles ---------------------------------------------------------------------------------

  selectProfile(id) {
    this.#store.updateView({ selectedId: id });
  }

  showEditorTab(tab) {
    this.#store.updateView({ tab });
  }

  /** @returns {Profile | null} the new profile, or null when the limit is reached */
  addProfile() {
    const { profiles } = this.#store.state;
    if (profiles.length >= LIMITS.profiles) return null;
    const profile = createProfile({
      name: this.#names().newProfile(profiles.length + 1),
      color: leastUsedColor(profiles),
    });
    this.#store.update((state) => state.profiles.push(profile));
    this.#store.updateView({ selectedId: profile.id, tab: 'request' });
    return profile;
  }

  /** The copy is placed right below the original and starts stopped, to avoid clashes. */
  duplicateProfile(id) {
    const { profiles } = this.#store.state;
    const index = profiles.findIndex((profile) => profile.id === id);
    if (index < 0 || profiles.length >= LIMITS.profiles) return;
    const copy = copyProfile(profiles[index], {
      name: this.#names().copyOf(profiles[index].name),
      running: false,
    });
    this.#store.update((state) => state.profiles.splice(index + 1, 0, copy));
    this.selectProfile(copy.id);
  }

  /** Deleting the last profile leaves a fresh empty one, so there is always one to edit. @returns {Undo} */
  deleteProfile(id) {
    const undo = this.#undoPoint();
    const { profiles } = this.#store.state;
    const index = profiles.findIndex((profile) => profile.id === id);
    if (index < 0) return undo;
    this.#store.update((state) => {
      state.profiles.splice(index, 1);
      if (state.profiles.length === 0) state.profiles.push(createProfile({ name: this.#names().newProfile(1) }));
    });
    const neighbour = this.#store.state.profiles[Math.min(index, this.#store.state.profiles.length - 1)];
    this.selectProfile(neighbour.id);
    return undo;
  }

  /** Moves a profile to `targetIndex`, changing its priority. */
  moveProfile(id, targetIndex) {
    this.#store.update((state) => {
      const from = state.profiles.findIndex((profile) => profile.id === id);
      if (from < 0) return;
      const [profile] = state.profiles.splice(from, 1);
      const to = Math.max(0, Math.min(targetIndex, state.profiles.length));
      state.profiles.splice(to, 0, profile);
    });
  }

  toggleRunning(id) {
    this.#store.update((state) => {
      const profile = state.profiles.find((candidate) => candidate.id === id);
      if (profile) profile.running = !profile.running;
    });
  }

  renameProfile(name) {
    this.#store.update(() => (this.#profile.name = name.slice(0, LIMITS.profileName)), { typing: true });
  }

  setProfileColor(color) {
    if (!PROFILE_COLOR_NAMES.includes(color)) return;
    this.#store.update(() => (this.#profile.color = color));
  }

  togglePaused() {
    this.#store.update((state) => (state.paused = !state.paused));
  }

  /** @param {Profile[]} profiles  Added below the existing ones; the first is selected. */
  addImportedProfiles(profiles) {
    const room = LIMITS.profiles - this.#store.state.profiles.length;
    const added = profiles.slice(0, Math.max(0, room));
    if (added.length === 0) return 0;
    this.#store.update((state) => state.profiles.push(...added));
    this.selectProfile(added[0].id);
    return added.length;
  }

  // Headers ----------------------------------------------------------------------------------

  /** @param {HeaderListName} listName @returns {string | null} the new entry's id */
  addHeader(listName, fields = {}, { after = null } = {}) {
    const list = this.#profile[listName];
    if (list.length >= LIMITS.entriesPerList) return null;
    const entry = createHeader(fields);
    const afterIndex = list.findIndex((candidate) => candidate.id === after);
    const position = afterIndex >= 0 ? afterIndex + 1 : list.length;
    this.#store.update(() => list.splice(position, 0, entry));
    return entry.id;
  }

  /** @param {HeaderListName} listName */
  updateHeader(listName, entryId, changes, { typing = false } = {}) {
    const entry = this.#profile[listName].find((candidate) => candidate.id === entryId);
    if (entry) this.#store.update(() => Object.assign(entry, changes), { typing });
  }

  /** @param {HeaderListName} listName @returns {Undo} */
  removeHeader(listName, entryId) {
    const undo = this.#undoPoint();
    this.#store.update(() => removeById(this.#profile[listName], entryId));
    return undo;
  }

  // URL filters ------------------------------------------------------------------------------

  /** @returns {string | null} the new filter's id */
  addUrlFilter(fields = {}) {
    const { urls } = this.#profile.filters;
    if (urls.length >= LIMITS.entriesPerList) return null;
    const filter = createUrlFilter(fields);
    this.#store.update(() => urls.push(filter));
    return filter.id;
  }

  updateUrlFilter(filterId, changes, { typing = false } = {}) {
    const filter = this.#profile.filters.urls.find((candidate) => candidate.id === filterId);
    if (filter) this.#store.update(() => Object.assign(filter, changes), { typing });
  }

  removeUrlFilter(filterId) {
    this.#store.update(() => removeById(this.#profile.filters.urls, filterId));
  }

  // Domain and choice filters ----------------------------------------------------------------

  /**
   * @param {DomainListName} listName
   * @returns {boolean} false when the text is not a domain
   */
  addDomain(listName, text) {
    const domain = normalizeDomain(text);
    if (!domain) return false;
    const list = this.#profile.filters[listName];
    if (!list.includes(domain) && list.length < LIMITS.domainsPerList) this.#store.update(() => list.push(domain));
    return true;
  }

  /** @param {DomainListName} listName */
  removeDomain(listName, domain) {
    const list = this.#profile.filters[listName];
    const index = list.indexOf(domain);
    if (index >= 0) this.#store.update(() => list.splice(index, 1));
  }

  /**
   * Turns one value of a choice filter on or off. An empty choice means "all", so turning off
   * the last value returns to all, and choosing every value is stored as all too.
   * @param {ChoiceListName} listName
   * @param {readonly string[]} allValues  In canonical order.
   */
  toggleChoice(listName, value, allValues) {
    const chosen = new Set(this.#profile.filters[listName]);
    if (chosen.has(value)) chosen.delete(value);
    else chosen.add(value);
    const next = chosen.size === allValues.length ? [] : allValues.filter((candidate) => chosen.has(candidate));
    this.#store.update(() => (this.#profile.filters[listName] = next));
  }

  /** @param {ChoiceListName} listName */
  chooseAll(listName) {
    this.#store.update(() => (this.#profile.filters[listName] = []));
  }

  // Tab lock ---------------------------------------------------------------------------------

  /** @param {{ id: number, title: string, url: string }} tab */
  lockToTab(tab) {
    this.#store.update(() => {
      this.#profile.filters.tab = {
        id: tab.id,
        title: tab.title.slice(0, LIMITS.tabTitle),
        url: tab.url.slice(0, LIMITS.tabUrl),
        closed: false,
      };
    });
  }

  unlockTab() {
    this.#store.update(() => (this.#profile.filters.tab = null));
  }

  // Settings ---------------------------------------------------------------------------------

  cycleTheme() {
    this.#store.update((state) => {
      state.settings.theme = THEMES[(THEMES.indexOf(state.settings.theme) + 1) % THEMES.length];
    });
  }

  setLanguage(language) {
    this.#store.update((state) => (state.settings.language = language));
  }

  // ------------------------------------------------------------------------------------------

  get #profile() {
    return this.#store.selectedProfile;
  }

  /** @returns {Undo} restores the state and selection as they are now */
  #undoPoint() {
    const snapshot = this.#store.snapshot();
    const view = { ...this.#store.view };
    return () => {
      this.#store.restore(snapshot);
      this.#store.updateView(view);
    };
  }
}

function removeById(list, id) {
  const index = list.findIndex((item) => item.id === id);
  if (index >= 0) list.splice(index, 1);
}

/** The first color used by the fewest profiles, so new profiles look different from the others. */
function leastUsedColor(profiles) {
  const uses = (color) => profiles.filter((profile) => profile.color === color).length;
  return PROFILE_COLOR_NAMES.reduce((best, color) => (uses(color) < uses(best) ? color : best));
}
