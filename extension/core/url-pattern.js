// URL patterns as people write them → RE2-compatible regular expressions for a rule's
// `regexFilter`.
//
//   example.com                   any scheme, any port, any path on example.com
//   *.example.com                 example.com and all of its subdomains
//   localhost:3000                one host on one port
//   https://api.example.com/v1/   URLs that start with this (paths match as prefixes)
//   *://*/graphql                 any host, paths that start with /graphql
//   /api/                         any host, paths that start with /api/
//
// In the host, "*" stands for any run of host characters; in the path, for anything.

import { hasNonAscii, toAsciiHost } from './domain.js';
import { ISSUE } from './issues.js';

/** @typedef {{ regex: string } | { error: string }} CompiledPattern */

const SCHEME_PREFIX = /^([a-z*][a-z0-9+.*-]*):\/\//i;
const HOST_PATTERN = /^[a-z0-9_.*-]+$/;
const ANY_SCHEME = '[a-z][a-z0-9+.-]*';
const ANY_HOST_CHARACTERS = '[^/?#:]*';
const ANY_PORT = '(?::\\d+)?';
const ANY_PATH = '(?:[/?#]|$)';
const DEFAULT_PORTS = { http: '80', ws: '80', https: '443', wss: '443' };

/**
 * @param {{ value: string, regex: boolean }} filter
 * @returns {CompiledPattern}
 */
export function compileUrlFilter({ value, regex }) {
  return regex ? checkRegex(value) : compileUrlPattern(value);
}

/** @returns {CompiledPattern} */
export function compileUrlPattern(pattern) {
  const text = pattern.trim();
  if (!text) return { error: ISSUE.patternEmpty };
  if (/\s/.test(text)) return { error: ISSUE.patternSpaces };

  const { scheme, authority, path } = splitPattern(text);
  const host = parseAuthority(authority);
  if (!host) return { error: ISSUE.hostInvalid };

  const source = [
    '^',
    schemeSource(scheme),
    '://',
    hostSource(host.name),
    portSource(host.port, scheme),
    path ? wildcardSource(path, '.*') : ANY_PATH,
  ];
  return { regex: source.join('') };
}

/** @returns {CompiledPattern} */
function checkRegex(value) {
  const source = value.trim();
  if (!source) return { error: ISSUE.patternEmpty };
  try {
    RegExp(source);
    return { regex: source };
  } catch {
    return { error: ISSUE.regexInvalid };
  }
}

function splitPattern(text) {
  const schemeMatch = SCHEME_PREFIX.exec(text);
  const scheme = schemeMatch ? schemeMatch[1].toLowerCase() : '';
  const rest = schemeMatch ? text.slice(schemeMatch[0].length) : text;
  const pathStart = rest.search(/[/?#]/);
  return {
    scheme,
    authority: pathStart < 0 ? rest : rest.slice(0, pathStart),
    path: pathStart < 0 ? '' : rest.slice(pathStart),
  };
}

/** Splits "user@host:port" into a host pattern and a port; null when the host is not valid. */
function parseAuthority(authority) {
  const hostAndPort = authority.replace(/^[^@]*@/, '');
  const ipv6 = /^(\[[0-9a-f:.]+\])(?::(\d+|\*))?$/i.exec(hostAndPort);
  if (ipv6) return { name: ipv6[1].toLowerCase(), port: ipv6[2] ?? '' };

  const match = /^([^:]*)(?::(\d+|\*))?$/.exec(hostAndPort);
  if (!match) return null;
  const name = asciiHostPattern(match[1].toLowerCase().replace(/\.+$/, ''));
  if (name === null) return null;
  return { name: name || '*', port: match[2] ?? '' };
}

/** Converts international labels to punycode; labels mixing "*" and non-ASCII are rejected. */
function asciiHostPattern(name) {
  const labels = name.split('.').map((label) => {
    if (!hasNonAscii(label)) return label;
    if (label.includes('*')) return null;
    return toAsciiHost(label) || null;
  });
  if (labels.includes(null)) return null;
  const ascii = labels.join('.');
  return ascii === '' || HOST_PATTERN.test(ascii) ? ascii : null;
}

function schemeSource(scheme) {
  return !scheme || scheme === '*' ? ANY_SCHEME : wildcardSource(scheme, '[a-z0-9+.-]*');
}

function hostSource(name) {
  if (name === '*') return ANY_HOST_CHARACTERS;
  if (!name.startsWith('*.')) return wildcardSource(name, ANY_HOST_CHARACTERS);
  const optionalSubdomains = `(?:${ANY_HOST_CHARACTERS}\\.)?`;
  return optionalSubdomains + wildcardSource(name.slice(2), ANY_HOST_CHARACTERS);
}

/**
 * Browsers leave a scheme's default port out of URLs, so "example.com:443" must also match a URL
 * that shows no port at all.
 */
function portSource(port, scheme) {
  if (!port || port === '*') return ANY_PORT;
  const isDefaultPort = Object.entries(DEFAULT_PORTS).some(
    ([name, defaultPort]) => defaultPort === port && (!scheme || scheme === '*' || scheme === name)
  );
  return isDefaultPort ? `(?::${port})?` : `:${port}`;
}

function wildcardSource(text, wildcard) {
  return text.split('*').map(escapeRegex).join(wildcard);
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
