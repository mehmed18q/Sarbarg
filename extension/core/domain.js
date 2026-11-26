const HOST_NAME =
  /^(?=.{1,253}$)(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?\.)*[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?$/;
const BRACKETED_IPV6 = /^\[[0-9a-f:.]+\]$/;
const PRINTABLE_ASCII = /^[ -~]*$/;

/**
 * Turns whatever a user types for a domain into the bare host name a rule condition expects, or
 * '' when it is not one:
 *
 *   "https://Shop.Example.com:8443/cart"  →  "shop.example.com"
 *   "*.example.com"                       →  "example.com" (domain conditions include subdomains)
 *   "مثال.ایران"                           →  "xn--mgbh0fb.xn--mgba3a4f16a"
 */
export function normalizeDomain(input) {
  let host = String(input ?? '')
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .replace(/[/?#].*$/s, '')
    .replace(/^[^@]*@/, '');
  host = host.startsWith('[') ? host.replace(/^(\[[^\]]*\]).*$/, '$1') : host.replace(/:\d*$/, '');
  host = host.replace(/^\*\./, '').replace(/^\.+|\.+$/g, '');
  if (!PRINTABLE_ASCII.test(host)) host = toAsciiHost(host);
  return HOST_NAME.test(host) || BRACKETED_IPV6.test(host) ? host : '';
}

/** True when `host` is `domain` itself or one of its subdomains, as domain conditions match. */
export function isWithinDomain(host, domain) {
  return host === domain || host.endsWith(`.${domain}`);
}

/** Converts an internationalized host name to its ASCII (punycode) form, or '' if it is invalid. */
export function toAsciiHost(host) {
  try {
    return new URL(`http://${host}`).hostname;
  } catch {
    return '';
  }
}

export function hasNonAscii(text) {
  return !PRINTABLE_ASCII.test(text);
}
