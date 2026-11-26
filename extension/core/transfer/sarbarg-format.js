/**
 * Sarbarg's own export format: `{ format: "sarbarg", version, profiles }`. Exports leave out ids,
 * run state and tab locks, which only mean something in the browser that made them.
 */
import { SCHEMA_VERSION } from '../constants.js';

const FORMAT_NAME = 'sarbarg';

/** @param {import('../types.js').Profile[]} profiles */
export function exportProfiles(profiles) {
  return {
    format: FORMAT_NAME,
    version: SCHEMA_VERSION,
    profiles: profiles.map(toPortableProfile),
  };
}

/** @type {import('./importer.js').ImportFormat} */
export const sarbargFormat = {
  name: FORMAT_NAME,
  detect: (data) => data?.format === FORMAT_NAME && Array.isArray(data.profiles),
  read: (data) => ({ profiles: data.profiles, skipped: 0 }),
};

function toPortableProfile({ name, color, requestHeaders, responseHeaders, filters }) {
  const withoutId = ({ id: _id, ...entry }) => entry;
  return {
    name,
    color,
    requestHeaders: requestHeaders.map(withoutId),
    responseHeaders: responseHeaders.map(withoutId),
    filters: { ...filters, urls: filters.urls.map(withoutId), tab: null },
  };
}
