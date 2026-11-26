/**
 * Problems found while turning profiles into rules. Entry issues point at one header or URL
 * pattern; profile issues describe the profile as a whole. Reports are plain objects (see
 * IssueReport in types.js) so the background can store them for the popup.
 */

export const ISSUE = Object.freeze({
  // Header entries
  nameMissing: 'name-missing',
  nameInvalid: 'name-invalid',
  valueInvalid: 'value-invalid',
  appendNotAllowed: 'append-not-allowed',
  overridden: 'overridden',
  // URL filters
  patternEmpty: 'pattern-empty',
  patternSpaces: 'pattern-spaces',
  hostInvalid: 'host-invalid',
  regexInvalid: 'regex-invalid',
  regexUnsupported: 'regex-unsupported',
  // Whole profile
  nothingToApply: 'nothing-to-apply',
  noValidUrls: 'no-valid-urls',
  tabClosed: 'tab-closed',
  rejected: 'rejected',
});

/** Issues that only inform: the profile still does exactly what the user asked. */
const NOTICES = new Set([ISSUE.overridden, ISSUE.nothingToApply]);

export function isNotice(issue) {
  return NOTICES.has(issue.code);
}

/** @returns {import('./types.js').ProfileIssues} */
export function emptyProfileIssues() {
  return { entries: {}, profile: [] };
}

/** Combines issue lists for one profile; later entry issues replace earlier ones for that entry. */
export function mergeProfileIssues(...sources) {
  const merged = emptyProfileIssues();
  for (const source of sources) {
    if (!source) continue;
    Object.assign(merged.entries, source.entries);
    for (const issue of source.profile) {
      if (!merged.profile.some((known) => known.code === issue.code)) merged.profile.push(issue);
    }
  }
  return merged;
}

/** Counts the issues that need the user's attention (notices excluded). */
export function countProblems(profileIssues) {
  const entryProblems = Object.values(profileIssues.entries).filter((issue) => !isNotice(issue));
  const profileProblems = profileIssues.profile.filter((issue) => !isNotice(issue));
  return entryProblems.length + profileProblems.length;
}
