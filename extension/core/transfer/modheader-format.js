/**
 * Reads ModHeader exports, including those written by OpenModHeader: a JSON array of profiles
 * (or `{ profiles: [...] }`) with `title`, `headers`, `respHeaders` and filter lists.
 *
 * URL filters keep their exact meaning: ModHeader stores regular expressions, so they become
 * regex filters. OpenModHeader also records the host pattern it started from in the comment
 * ("OpenModHeader:host:<encoded pattern>"), which is restored as a plain pattern.
 */
import { asList, asText, isRecord } from '../values.js';

const OPEN_MODHEADER_TAG = /^OpenModHeader:[^:]+:(.*)$/s;

/** ModHeader features Sarbarg has no equivalent for; their presence is reported as skipped. */
const UNSUPPORTED_LISTS = [
  'excludeUrlFilters',
  'tabFilters',
  'tabGroupFilters',
  'windowFilters',
  'timeFilters',
  'urlReplacements',
  'cookieHeaders',
  'setCookieHeaders',
  'cspHeaders',
  'reqCookieAppend',
];

/** @type {import('./importer.js').ImportFormat} */
export const modHeaderFormat = {
  name: 'modheader',
  detect: (data) => profileList(data).some(looksLikeModHeaderProfile),
  read(data) {
    const profiles = profileList(data).filter(isRecord);
    const skipped = profiles.reduce((count, profile) => count + countUnsupported(profile), 0);
    return { profiles: profiles.map(toSarbargProfile), skipped };
  },
};

function profileList(data) {
  if (Array.isArray(data)) return data;
  return isRecord(data) ? asList(data.profiles) : [];
}

function looksLikeModHeaderProfile(profile) {
  return isRecord(profile) && ('headers' in profile || 'respHeaders' in profile || 'title' in profile);
}

function countUnsupported(profile) {
  return UNSUPPORTED_LISTS.filter((key) => asList(profile[key]).length > 0).length;
}

function toSarbargProfile(profile) {
  return {
    name: asText(profile.title) || asText(profile.shortTitle),
    requestHeaders: asList(profile.headers).filter(isRecord).map(toHeader),
    responseHeaders: asList(profile.respHeaders).filter(isRecord).map(toHeader),
    filters: {
      urls: asList(profile.urlFilters).filter(isRecord).map(toUrlFilter),
      excludeDomains: enabledValues(profile.excludeRequestDomainFilters, ['domain', 'domains', 'value']),
      initiatorDomains: enabledValues(profile.initiatorDomainFilters, ['domain', 'domains', 'value']),
      resourceTypes: enabledValues(profile.resourceFilters, ['resourceType', 'resourceTypes']),
      methods: enabledValues(profile.requestMethodFilters, ['requestMethod', 'requestMethods']).map((method) =>
        method.toLowerCase()
      ),
    },
  };
}

function toHeader(header) {
  return {
    enabled: header.enabled !== false,
    name: asText(header.name),
    value: asText(header.value),
    op: header.appendMode === true ? 'append' : 'set',
  };
}

function toUrlFilter(filter) {
  const enabled = filter.enabled !== false;
  const tagged = OPEN_MODHEADER_TAG.exec(asText(filter.comment));
  if (tagged) {
    try {
      return { enabled, value: decodeURIComponent(tagged[1]), regex: false };
    } catch {
      // A damaged tag: fall back to the regular expression, which means the same thing.
    }
  }
  return { enabled, value: asText(filter.urlRegex), regex: true };
}

/** Collects the strings found under `keys` in the enabled items of a ModHeader filter list. */
function enabledValues(list, keys) {
  const valuesOf = (value) => (typeof value === 'string' ? [value] : asList(value));
  return asList(list)
    .filter((item) => isRecord(item) && item.enabled !== false)
    .flatMap((item) => keys.flatMap((key) => valuesOf(item[key])))
    .filter((value) => typeof value === 'string');
}
