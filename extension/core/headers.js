/**
 * Header entries → the `requestHeaders` / `responseHeaders` list of a modifyHeaders rule action.
 */
import { ISSUE } from './issues.js';

/** @typedef {import('./types.js').HeaderEntry} HeaderEntry */
/** @typedef {import('./types.js').HeaderDirection} HeaderDirection */

/** The characters RFC 9110 allows in a header name (a "token"). */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const LINE_BREAK = /[\r\n]/;

/** Request headers Chrome lets an extension append to; any other request header must be set. */
const APPENDABLE_REQUEST_HEADERS = new Set([
  'accept',
  'accept-encoding',
  'accept-language',
  'access-control-request-headers',
  'cache-control',
  'connection',
  'content-language',
  'cookie',
  'forwarded',
  'if-match',
  'if-none-match',
  'keep-alive',
  'range',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'user-agent',
  'via',
  'want-digest',
  'x-forwarded-for',
]);

/** A row the user added but has not filled in yet; it is neither applied nor reported. */
export function isBlankHeader(entry) {
  return !entry.name.trim() && !entry.value.trim();
}

/**
 * What would stop the browser from accepting this entry, or null when it is fine.
 * @param {HeaderEntry} entry
 * @param {HeaderDirection} direction
 */
export function findHeaderProblem(entry, direction) {
  const name = entry.name.trim();
  if (!name) return ISSUE.nameMissing;
  if (!HEADER_NAME.test(name)) return ISSUE.nameInvalid;
  if (entry.op !== 'remove' && (LINE_BREAK.test(entry.value) || entry.value.includes('\0'))) {
    return ISSUE.valueInvalid;
  }
  if (entry.op === 'append' && direction === 'request' && !APPENDABLE_REQUEST_HEADERS.has(name.toLowerCase())) {
    return ISSUE.appendNotAllowed;
  }
  return null;
}

/**
 * Compiles the enabled entries of one list. When several entries change the same header, the
 * last one wins and the earlier ones are reported as overridden, so each header gets exactly one
 * predictable operation.
 *
 * @param {HeaderEntry[]} entries
 * @param {HeaderDirection} direction
 * @returns {{ specs: object[], issues: Record<string, import('./types.js').Issue> }}
 */
export function compileHeaders(entries, direction) {
  const winners = new Map();
  const issues = {};

  for (const entry of entries) {
    if (!entry.enabled || isBlankHeader(entry)) continue;
    const problem = findHeaderProblem(entry, direction);
    if (problem) {
      issues[entry.id] = { code: problem };
      continue;
    }
    const key = entry.name.trim().toLowerCase();
    const previous = winners.get(key);
    if (previous) issues[previous.id] = { code: ISSUE.overridden };
    winners.set(key, entry);
  }

  return { specs: [...winners.values()].map(toHeaderSpec), issues };
}

/**
 * Reads headers pasted as text, one "Name: value" per line, as developer tools copy them. HTTP/2
 * pseudo-headers (":authority: …") are skipped. Returns [] unless every other line is a header,
 * so ordinary text is pasted as it is.
 * @returns {{ name: string, value: string }[]}
 */
export function parseHeaderLines(text) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith(':'));
  const headers = lines.map((line) => /^([^\s:]+)\s*:\s*(.*)$/.exec(line)).filter(Boolean);
  if (headers.length === 0 || headers.length !== lines.length) return [];
  if (!headers.every(([, name]) => HEADER_NAME.test(name))) return [];
  return headers.map(([, name, value]) => ({ name, value }));
}

function toHeaderSpec(entry) {
  const header = entry.name.trim();
  return entry.op === 'remove' ? { header, operation: 'remove' } : { header, operation: entry.op, value: entry.value };
}
