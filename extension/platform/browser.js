/**
 * The WebExtension API object: `browser` in Firefox and `chrome` in Chrome. In Manifest V3 both
 * return promises, so the rest of the code uses this one object and never asks which browser
 * it runs in. Only the modules in platform/ import it; everything else receives what it needs.
 */
export const extensionApi = globalThis.browser?.runtime ? globalThis.browser : globalThis.chrome;

export const isFirefox = extensionApi.runtime.getURL('').startsWith('moz-extension:');
