/**
 * Well-known headers: name suggestions while typing, and quick-start presets for empty lists.
 */

/** @typedef {{ name: string, value: string, op: import('../../core/types.js').HeaderOperation }} HeaderPreset */

export const HEADER_SUGGESTIONS = Object.freeze({
  requestHeaders: [
    'Accept',
    'Accept-Encoding',
    'Accept-Language',
    'Authorization',
    'Cache-Control',
    'Content-Type',
    'Cookie',
    'DNT',
    'Forwarded',
    'If-None-Match',
    'Origin',
    'Pragma',
    'Referer',
    'User-Agent',
    'X-Api-Key',
    'X-Correlation-Id',
    'X-Debug',
    'X-Forwarded-For',
    'X-Forwarded-Host',
    'X-Forwarded-Proto',
    'X-Real-IP',
    'X-Request-Id',
    'X-Requested-With',
  ],
  responseHeaders: [
    'Access-Control-Allow-Credentials',
    'Access-Control-Allow-Headers',
    'Access-Control-Allow-Methods',
    'Access-Control-Allow-Origin',
    'Access-Control-Expose-Headers',
    'Cache-Control',
    'Content-Disposition',
    'Content-Security-Policy',
    'Content-Type',
    'Cross-Origin-Embedder-Policy',
    'Cross-Origin-Opener-Policy',
    'Cross-Origin-Resource-Policy',
    'Expires',
    'Permissions-Policy',
    'Referrer-Policy',
    'Set-Cookie',
    'Strict-Transport-Security',
    'X-Content-Type-Options',
    'X-Frame-Options',
  ],
});

/** @type {Record<string, HeaderPreset[]>} */
export const HEADER_PRESETS = Object.freeze({
  requestHeaders: [
    { name: 'Authorization', value: 'Bearer ', op: 'set' },
    { name: 'Accept-Language', value: 'fa-IR,fa;q=0.9', op: 'set' },
    { name: 'X-Forwarded-For', value: '127.0.0.1', op: 'set' },
    { name: 'Cache-Control', value: 'no-cache', op: 'set' },
    { name: 'User-Agent', value: 'Mozilla/5.0 (Linux; Android 14) Mobile', op: 'set' },
    { name: 'Cookie', value: '', op: 'remove' },
  ],
  responseHeaders: [
    { name: 'Access-Control-Allow-Origin', value: '*', op: 'set' },
    { name: 'Access-Control-Allow-Headers', value: '*', op: 'set' },
    { name: 'Content-Security-Policy', value: '', op: 'remove' },
    { name: 'X-Frame-Options', value: '', op: 'remove' },
    { name: 'Cache-Control', value: 'no-store', op: 'set' },
  ],
});
