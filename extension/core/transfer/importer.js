/**
 * Imports profiles from any supported file format. Each format is a strategy that recognizes its
 * own files; supporting another tool means adding one to FORMATS.
 */
import { LIMITS } from '../constants.js';
import { copyProfile } from '../model.js';
import { modHeaderFormat } from './modheader-format.js';
import { sarbargFormat } from './sarbarg-format.js';

/**
 * @typedef {object} ImportFormat
 * @property {string} name
 * @property {(data: unknown) => boolean} detect  True when the parsed JSON is in this format.
 * @property {(data: any) => { profiles: object[], skipped: number }} read
 *   Profile-like objects, plus how many features had no Sarbarg equivalent.
 *
 * @typedef {object} ImportResult
 * @property {string} format
 * @property {import('../types.js').Profile[]} profiles  Stopped, with new ids.
 * @property {number} skipped
 */

const FORMATS = [sarbargFormat, modHeaderFormat];

export class ImportError extends Error {
  /** @param {'unrecognized' | 'empty'} reason */
  constructor(reason) {
    super(`Cannot import: ${reason}`);
    this.name = 'ImportError';
    this.reason = reason;
  }
}

/**
 * Imported profiles start stopped, so nothing changes until the user runs them.
 * @returns {ImportResult}
 */
export function importProfiles(data) {
  const format = FORMATS.find((candidate) => candidate.detect(data));
  if (!format) throw new ImportError('unrecognized');

  const { profiles, skipped } = format.read(data);
  const imported = profiles
    .slice(0, LIMITS.profiles)
    .map((profile) => copyProfile(profile, { running: false }))
    .map((profile) => ({ ...profile, filters: { ...profile.filters, tab: null } }));
  if (imported.length === 0) throw new ImportError('empty');
  return { format: format.name, profiles: imported, skipped };
}
