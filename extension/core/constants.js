/**
 * Fixed vocabularies and limits shared by every part of the extension. Values that mirror the
 * declarativeNetRequest API are spelled exactly as the API expects them.
 */

export const STORAGE_KEYS = Object.freeze({
  state: 'sarbarg',
  status: 'sarbarg.status',
  view: 'sarbarg.view',
});

export const SCHEMA_VERSION = 1;

/** Profile colors by name. The name is stored; the hex value is only used for drawing. */
export const PROFILE_COLORS = Object.freeze({
  blue: '#3b82f6',
  teal: '#14b8a6',
  green: '#22a55a',
  amber: '#e0a00f',
  orange: '#f97316',
  red: '#e5484d',
  pink: '#e94d9b',
  violet: '#8b5cf6',
  slate: '#64748b',
});

export const PROFILE_COLOR_NAMES = Object.freeze(Object.keys(PROFILE_COLORS));

/** Resource types that both Chrome and Firefox accept in a rule condition. */
export const RESOURCE_TYPES = Object.freeze([
  'main_frame',
  'sub_frame',
  'xmlhttprequest',
  'script',
  'stylesheet',
  'image',
  'font',
  'media',
  'websocket',
  'object',
  'ping',
  'csp_report',
  'other',
]);

export const REQUEST_METHODS = Object.freeze([
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'head',
  'options',
  'connect',
  'other',
]);

/** Set replaces the header (adding it when missing), append adds a value, remove drops it. */
export const HEADER_OPERATIONS = Object.freeze(['set', 'append', 'remove']);

export const HEADER_LISTS = Object.freeze({
  requestHeaders: 'request',
  responseHeaders: 'response',
});

export const THEMES = Object.freeze(['system', 'light', 'dark']);

export const LANGUAGES = Object.freeze(['auto', 'en', 'fa']);

export const LIMITS = Object.freeze({
  profiles: 100,
  entriesPerList: 200,
  domainsPerList: 200,
  profileName: 80,
  headerName: 256,
  headerValue: 8192,
  urlPattern: 2048,
  tabTitle: 300,
  tabUrl: 2048,
});
