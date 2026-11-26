/**
 * The stored data model: factories for new items, and `normalizeState`, which turns anything read
 * from storage or an import file into a well-formed state. Normalizing a valid state returns an
 * equal state with the same ids, so the background and the popup always agree on them.
 */
import {
  HEADER_OPERATIONS,
  LANGUAGES,
  LIMITS,
  PROFILE_COLOR_NAMES,
  REQUEST_METHODS,
  RESOURCE_TYPES,
  SCHEMA_VERSION,
  THEMES,
} from './constants.js';
import { normalizeDomain } from './domain.js';
import { IdAllocator } from './ids.js';
import { asFlag, asList, asRecord, asText, isRecord, isSameData, oneOf } from './values.js';

/**
 * @typedef {import('./types.js').State} State
 * @typedef {import('./types.js').Profile} Profile
 * @typedef {import('./types.js').HeaderEntry} HeaderEntry
 * @typedef {import('./types.js').UrlFilter} UrlFilter
 * @typedef {import('./types.js').Filters} Filters
 * @typedef {import('./types.js').TabLock} TabLock
 */

/** @returns {State} */
export function createState({ profileName = 'Profile 1' } = {}) {
  return {
    schema: SCHEMA_VERSION,
    paused: false,
    settings: { theme: 'system', language: 'auto' },
    profiles: [createProfile({ name: profileName })],
  };
}

/** @returns {Profile} */
export function createProfile({ name = '', color = PROFILE_COLOR_NAMES[0], running = true } = {}) {
  return normalizeProfile({ name, color, running }, 0, new IdAllocator());
}

/** @returns {HeaderEntry} */
export function createHeader(fields = {}) {
  return normalizeHeader({ ...fields, id: null }, new IdAllocator());
}

/** @returns {UrlFilter} */
export function createUrlFilter(fields = {}) {
  return normalizeUrlFilter({ ...fields, id: null }, new IdAllocator());
}

/**
 * A deep copy of a profile, or of profile-like data from an import, in which every id is new, so
 * the copy never shares an id with anything that exists.
 * @returns {Profile}
 */
export function copyProfile(profile, overrides = {}) {
  return normalizeProfile({ ...profile, ...overrides }, 0, new IdAllocator({ fresh: true }));
}

/**
 * @param {unknown} raw  Anything: stored data, an older version or garbage.
 * @returns {State}
 */
export function normalizeState(raw, { profileName } = {}) {
  const source = asRecord(raw);
  const ids = new IdAllocator();
  const profiles = asList(source.profiles)
    .filter(isRecord)
    .slice(0, LIMITS.profiles)
    .map((profile, index) => normalizeProfile(profile, index, ids));
  if (profiles.length === 0) return createState({ profileName });

  const settings = asRecord(source.settings);
  return {
    schema: SCHEMA_VERSION,
    paused: asFlag(source.paused, false),
    settings: {
      theme: oneOf(settings.theme, THEMES, 'system'),
      language: oneOf(settings.language, LANGUAGES, 'auto'),
    },
    profiles,
  };
}

/**
 * True when stored data already is exactly what normalizeState made of it. Data that is not, for
 * example items without ids (written by hand, by an older version or a test), must be saved once
 * normalized: otherwise every reader would invent different ids for the same items.
 */
export function isNormalized(raw, normalized) {
  return isRecord(raw) && isSameData(raw, normalized);
}

/** @returns {Profile} */
function normalizeProfile(raw, index, ids) {
  const source = asRecord(raw);
  return {
    id: ids.claim(source.id, 'p'),
    name: asText(source.name, LIMITS.profileName),
    color: oneOf(source.color, PROFILE_COLOR_NAMES, PROFILE_COLOR_NAMES[index % PROFILE_COLOR_NAMES.length]),
    running: asFlag(source.running, false),
    requestHeaders: normalizeEntries(source.requestHeaders, normalizeHeader, ids),
    responseHeaders: normalizeEntries(source.responseHeaders, normalizeHeader, ids),
    filters: normalizeFilters(source.filters, ids),
  };
}

function normalizeEntries(raw, normalizeEntry, ids) {
  return asList(raw)
    .filter(isRecord)
    .slice(0, LIMITS.entriesPerList)
    .map((entry) => normalizeEntry(entry, ids));
}

/** @returns {HeaderEntry} */
function normalizeHeader(raw, ids) {
  return {
    id: ids.claim(raw.id, 'h'),
    enabled: asFlag(raw.enabled, true),
    name: asText(raw.name, LIMITS.headerName),
    value: asText(raw.value, LIMITS.headerValue),
    op: oneOf(raw.op, HEADER_OPERATIONS, 'set'),
  };
}

/** @returns {UrlFilter} */
function normalizeUrlFilter(raw, ids) {
  return {
    id: ids.claim(raw.id, 'u'),
    enabled: asFlag(raw.enabled, true),
    value: asText(raw.value, LIMITS.urlPattern),
    regex: asFlag(raw.regex, false),
  };
}

/** @returns {Filters} */
function normalizeFilters(raw, ids) {
  const source = asRecord(raw);
  return {
    urls: normalizeEntries(source.urls, normalizeUrlFilter, ids),
    excludeDomains: normalizeDomains(source.excludeDomains),
    initiatorDomains: normalizeDomains(source.initiatorDomains),
    resourceTypes: subsetInOrder(source.resourceTypes, RESOURCE_TYPES),
    methods: subsetInOrder(source.methods, REQUEST_METHODS),
    tab: normalizeTabLock(source.tab),
  };
}

function normalizeDomains(raw) {
  const domains = asList(raw).map(normalizeDomain).filter(Boolean);
  return [...new Set(domains)].slice(0, LIMITS.domainsPerList);
}

/** The allowed values that appear in `raw`, in their canonical order. */
function subsetInOrder(raw, allowed) {
  const chosen = new Set(asList(raw));
  return allowed.filter((value) => chosen.has(value));
}

/** @returns {TabLock | null} */
function normalizeTabLock(raw) {
  if (!isRecord(raw) || !Number.isInteger(raw.id) || raw.id < 0) return null;
  return {
    id: raw.id,
    title: asText(raw.title, LIMITS.tabTitle),
    url: asText(raw.url, LIMITS.tabUrl),
    closed: asFlag(raw.closed, false),
  };
}
