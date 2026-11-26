/**
 * The shapes of Sarbarg's data, documented once for editors and readers. Nothing here runs.
 *
 * @typedef {'set' | 'append' | 'remove'} HeaderOperation
 * @typedef {'request' | 'response'} HeaderDirection
 * @typedef {'requestHeaders' | 'responseHeaders'} HeaderListName
 *
 * @typedef {object} HeaderEntry  One header change: a row in the editor.
 * @property {string} id
 * @property {boolean} enabled
 * @property {string} name
 * @property {string} value  Ignored when `op` is "remove".
 * @property {HeaderOperation} op
 *
 * @typedef {object} UrlFilter  A URL pattern (see url-pattern.js) or, with `regex`, an RE2 expression.
 * @property {string} id
 * @property {boolean} enabled
 * @property {string} value
 * @property {boolean} regex
 *
 * @typedef {object} TabLock  Limits a profile to one browser tab.
 * @property {number} id
 * @property {string} title
 * @property {string} url
 * @property {boolean} closed  The tab is gone, so the profile applies nowhere until locked again.
 *
 * @typedef {object} Filters  Every kind of filter must hold; within `urls`, any one pattern may match.
 * @property {UrlFilter[]} urls  No enabled pattern means every URL.
 * @property {string[]} excludeDomains  Requests to these domains (and subdomains) are left alone.
 * @property {string[]} initiatorDomains  Only requests made by pages on these domains are changed.
 * @property {string[]} resourceTypes  Empty means every type.
 * @property {string[]} methods  Empty means every method.
 * @property {TabLock | null} tab
 *
 * @typedef {object} Profile
 * @property {string} id
 * @property {string} name
 * @property {string} color  A key of PROFILE_COLORS.
 * @property {boolean} running
 * @property {HeaderEntry[]} requestHeaders
 * @property {HeaderEntry[]} responseHeaders
 * @property {Filters} filters
 *
 * @typedef {object} Settings
 * @property {'system' | 'light' | 'dark'} theme
 * @property {'auto' | 'en' | 'fa'} language
 *
 * @typedef {object} State
 * @property {number} schema
 * @property {boolean} paused  Stops every profile without changing their own switches.
 * @property {Settings} settings
 * @property {Profile[]} profiles  The order is the priority: earlier profiles win conflicts.
 *
 * @typedef {object} Issue
 * @property {string} code  One of ISSUE.
 * @property {string} [detail]  The browser's own message, when there is one.
 *
 * @typedef {object} ProfileIssues
 * @property {Record<string, Issue>} entries  Keyed by header or URL filter id.
 * @property {Issue[]} profile  Issues of the profile as a whole.
 *
 * @typedef {Record<string, ProfileIssues>} IssueReport  Keyed by profile id.
 *
 * @typedef {object} SyncStatus  What the background installed last, published for the popup.
 * @property {number} ruleCount
 * @property {IssueReport} issues
 * @property {number} updatedAt
 */

export {};
