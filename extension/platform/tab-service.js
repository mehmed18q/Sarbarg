/**
 * What the popup needs from the browser besides storage: the page behind it, the open tabs for
 * the tab lock, the "access to websites" permission and opening Sarbarg's own pages.
 */

const ALL_SITES = { origins: ['<all_urls>'] };

/** @typedef {{ id: number, title: string, url: string, active: boolean }} TabInfo */

export class TabService {
  #tabs;
  #runtime;
  #permissions;

  /** @param {{ tabs: object, runtime: object, permissions: object }} api */
  constructor({ tabs, runtime, permissions }) {
    this.#tabs = tabs;
    this.#runtime = runtime;
    this.#permissions = permissions;
  }

  /** The tab the user is looking at, unless it is one of Sarbarg's own pages. */
  async activePage() {
    const [tab] = await this.#tabs.query({ active: true, currentWindow: true });
    if (!tab?.url || this.#isOwnPage(tab.url)) return null;
    return { tabId: tab.id, url: tab.url, title: tab.title ?? '' };
  }

  /** Open tabs, the current window's first, without Sarbarg's own pages. @returns {Promise<TabInfo[]>} */
  async listTabs() {
    const [current, all] = await Promise.all([this.#tabs.query({ currentWindow: true }), this.#tabs.query({})]);
    const currentIds = new Set(current.map((tab) => tab.id));
    const ordered = [...current, ...all.filter((tab) => !currentIds.has(tab.id))];
    return ordered
      .filter((tab) => tab.url && !this.#isOwnPage(tab.url))
      .map((tab) => ({
        id: tab.id,
        title: tab.title ?? '',
        url: tab.url,
        active: Boolean(tab.active && currentIds.has(tab.id)),
      }));
  }

  hasSiteAccess() {
    return this.#permissions.contains(ALL_SITES);
  }

  /** Must run inside a user gesture (a click). @returns {Promise<boolean>} granted */
  requestSiteAccess() {
    return this.#permissions.request(ALL_SITES);
  }

  /** @param {string} path  Relative to the extension root, e.g. "popup/popup.html?view=page". */
  openPage(path) {
    return this.#tabs.create({ url: this.#runtime.getURL(path) });
  }

  #isOwnPage(url) {
    return url.startsWith(this.#runtime.getURL(''));
  }
}
