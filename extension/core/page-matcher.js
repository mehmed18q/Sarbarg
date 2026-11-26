/**
 * Answers "does this profile change requests on the page I am looking at?" for the popup. It
 * checks the conditions that depend on the page itself (URL patterns, excluded domains and the
 * tab lock); the others concern individual requests and are left out.
 */
import { isWithinDomain } from './domain.js';
import { compileUrlFilter } from './url-pattern.js';

/** Schemes whose requests extensions may change. */
const CHANGEABLE_PROTOCOLS = new Set(['http:', 'https:', 'ws:', 'wss:']);

export const PAGE_MATCH = Object.freeze({
  matches: 'matches',
  noMatch: 'no-match',
  unchangeable: 'unchangeable',
});

/**
 * @param {import('./types.js').Profile} profile
 * @param {{ url: string, tabId: number }} page
 */
export function matchPage(profile, page) {
  const url = parseUrl(page.url);
  if (!url || !CHANGEABLE_PROTOCOLS.has(url.protocol)) return PAGE_MATCH.unchangeable;

  const { tab, excludeDomains, urls } = profile.filters;
  if (tab && (tab.closed || tab.id !== page.tabId)) return PAGE_MATCH.noMatch;
  if (excludeDomains.some((domain) => isWithinDomain(url.hostname, domain))) return PAGE_MATCH.noMatch;

  const activeUrls = urls.filter((filter) => filter.enabled && filter.value.trim());
  if (activeUrls.length === 0) return PAGE_MATCH.matches;
  return activeUrls.some((filter) => filterMatches(filter, url.href)) ? PAGE_MATCH.matches : PAGE_MATCH.noMatch;
}

function filterMatches(filter, href) {
  const compiled = compileUrlFilter(filter);
  if ('error' in compiled) return false;
  try {
    return new RegExp(compiled.regex, 'i').test(href);
  } catch {
    return false;
  }
}

function parseUrl(text) {
  try {
    return new URL(text);
  } catch {
    return null;
  }
}
