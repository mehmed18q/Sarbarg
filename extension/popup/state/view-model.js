/**
 * Derives what the views show: each profile's health and counts, the selected profile with all of
 * its issues, and whether it applies to the page behind the popup. Views receive this model and
 * nothing else, so they stay plain templates.
 */
import { isBlankHeader } from '../../core/headers.js';
import { ISSUE, countProblems, mergeProfileIssues } from '../../core/issues.js';
import { matchPage } from '../../core/page-matcher.js';
import { compileProfile } from '../../core/rule-builder.js';

/**
 * @typedef {import('../../core/types.js').Profile} Profile
 * @typedef {import('../../core/types.js').ProfileIssues} ProfileIssues
 *
 * @typedef {object} Environment  Facts about where the popup runs, owned by the app.
 * @property {'popup' | 'page'} surface  The toolbar popup, or the full-page view in a tab.
 * @property {{ tabId: number, url: string, title: string } | null} page  The tab behind the popup.
 * @property {boolean} siteAccess  Whether the browser lets Sarbarg change requests to websites.
 * @property {boolean} importPrompt  Show the import banner (the Firefox popup cannot pick files).
 * @property {string} version  Sarbarg's version, from the manifest.
 *
 * @typedef {object} ProfileSummary
 * @property {Profile} profile
 * @property {number} position  1-based place in the list, which is also its priority rank.
 * @property {ProfileIssues} issues
 * @property {number} problems
 * @property {string} health  One of HEALTH.
 * @property {{ request: number, response: number, filters: number }} counts
 *
 * @typedef {object} ViewModel
 * @property {Environment['surface']} surface
 * @property {import('../../core/types.js').Settings} settings
 * @property {boolean} paused
 * @property {boolean} siteAccess
 * @property {boolean} importPrompt
 * @property {Environment['page']} page
 * @property {string | null} sitePattern  A URL pattern for the page's site, offered as a filter.
 * @property {'request' | 'response' | 'filters'} editorTab
 * @property {ProfileSummary[]} profiles
 * @property {ProfileSummary} selected
 * @property {number} runningCount
 * @property {string | null} pageMatch  One of PAGE_MATCH, or null without a page.
 * @property {string} version
 */

export const HEALTH = Object.freeze({
  running: 'running',
  stopped: 'stopped',
  paused: 'paused',
  idle: 'idle',
  warning: 'warning',
  error: 'error',
});

/** Profile issues that leave a running profile applying nowhere. */
const BLOCKING_ISSUES = new Set([ISSUE.noValidUrls, ISSUE.tabClosed, ISSUE.rejected]);

/**
 * @param {import('./popup-store.js').PopupStore} store
 * @param {Environment} environment
 * @returns {ViewModel}
 */
export function buildViewModel(store, environment) {
  const { state, status, view } = store;
  const profiles = state.profiles.map((profile, index) => summarize(profile, index, state, status));
  const selected = profiles.find((summary) => summary.profile === store.selectedProfile);
  const { page } = environment;

  return {
    surface: environment.surface,
    settings: state.settings,
    paused: state.paused,
    siteAccess: environment.siteAccess,
    importPrompt: environment.importPrompt,
    page,
    sitePattern: page ? sitePatternFor(page.url) : null,
    editorTab: view.tab,
    profiles,
    selected,
    runningCount: profiles.filter((summary) => summary.profile.running).length,
    pageMatch: page ? matchPage(selected.profile, page) : null,
    version: environment.version,
  };
}

/** @returns {ProfileSummary} */
function summarize(profile, index, state, status) {
  // Problems are found locally as the user types; the background adds what only the browser
  // knows (unsupported expressions, refused rules) for profiles it installed.
  const backgroundIssues = profile.running && !state.paused ? status.issues[profile.id] : null;
  const issues = mergeProfileIssues(compileProfile(profile).issues, backgroundIssues);
  return {
    profile,
    position: index + 1,
    issues,
    problems: countProblems(issues),
    health: healthOf(profile, issues, state.paused),
    counts: countsOf(profile),
  };
}

function healthOf(profile, issues, paused) {
  if (!profile.running) return HEALTH.stopped;
  if (paused) return HEALTH.paused;
  const codes = issues.profile.map((issue) => issue.code);
  if (codes.some((code) => BLOCKING_ISSUES.has(code))) return HEALTH.error;
  if (codes.includes(ISSUE.nothingToApply)) return HEALTH.idle;
  return countProblems(issues) > 0 ? HEALTH.warning : HEALTH.running;
}

function countsOf(profile) {
  const activeHeaders = (entries) => entries.filter((entry) => entry.enabled && !isBlankHeader(entry)).length;
  const { urls, excludeDomains, initiatorDomains, resourceTypes, methods, tab } = profile.filters;
  const activeUrls = urls.filter((filter) => filter.enabled && filter.value.trim()).length;
  const otherFilters = [excludeDomains, initiatorDomains, resourceTypes, methods].filter((list) => list.length).length;
  return {
    request: activeHeaders(profile.requestHeaders),
    response: activeHeaders(profile.responseHeaders),
    filters: activeUrls + otherFilters + (tab ? 1 : 0),
  };
}

/**
 * "*.example.com" for https://www.example.com/..., "localhost:3000" for a local server, or null
 * for pages whose requests cannot be changed.
 */
function sitePatternFor(pageUrl) {
  let url;
  try {
    url = new URL(pageUrl);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const isNamedHost = url.hostname.includes('.') && !/^[\d.]+$/.test(url.hostname) && !url.hostname.startsWith('[');
  if (!isNamedHost) return url.host;
  return `*.${url.hostname.replace(/^www\./, '')}`;
}
