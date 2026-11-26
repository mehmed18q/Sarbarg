/**
 * Builds declarativeNetRequest rules from the running profiles.
 *
 * A running profile becomes one rule per URL filter (the filters are alternatives), or a single
 * rule when it has none. Profiles higher in the list get a higher priority, so when two of them
 * change the same header the upper one wins. A profile locked to a tab produces session rules,
 * because only session rules may name tabs.
 */
import { HEADER_LISTS, RESOURCE_TYPES } from './constants.js';
import { compileHeaders } from './headers.js';
import { ISSUE, emptyProfileIssues } from './issues.js';
import { compileUrlFilter } from './url-pattern.js';

/**
 * @typedef {import('./types.js').State} State
 * @typedef {import('./types.js').Profile} Profile
 * @typedef {import('./types.js').Filters} Filters
 * @typedef {import('./types.js').ProfileIssues} ProfileIssues
 *
 * @typedef {'dynamic' | 'session'} RuleScope
 *
 * @typedef {object} PlannedRule  A rule plus where it came from, so failures can be reported.
 * @property {RuleScope} scope
 * @property {string} profileId
 * @property {string | null} entryId  The URL filter that produced the rule, if any.
 * @property {object} rule  A declarativeNetRequest Rule.
 *
 * @typedef {object} CompiledProfile
 * @property {object | null} action  Null when the profile has nothing to apply.
 * @property {{ entryId: string | null, condition: object }[]} conditions
 * @property {RuleScope} scope
 * @property {ProfileIssues} issues
 */

/**
 * @param {State} state
 * @returns {{ rules: PlannedRule[], issues: import('./types.js').IssueReport }}
 */
export function buildRules(state) {
  const plan = { rules: [], issues: {} };
  if (state.paused) return plan;

  let nextRuleId = 1;
  state.profiles.forEach((profile, index) => {
    if (!profile.running) return;
    const compiled = compileProfile(profile);
    plan.issues[profile.id] = compiled.issues;
    const priority = state.profiles.length - index;
    for (const { entryId, condition } of compiled.conditions) {
      const rule = { id: nextRuleId++, priority, action: compiled.action, condition };
      plan.rules.push({ scope: compiled.scope, profileId: profile.id, entryId, rule });
    }
  });
  return plan;
}

/**
 * Everything one profile turns into, including what is wrong with it. The popup uses this to
 * show problems as the user types, without waiting for the background.
 *
 * @param {Profile} profile
 * @returns {CompiledProfile}
 */
export function compileProfile(profile) {
  const issues = emptyProfileIssues();
  const headerSpecs = {};
  for (const [listName, direction] of Object.entries(HEADER_LISTS)) {
    const compiled = compileHeaders(profile[listName], direction);
    if (compiled.specs.length) headerSpecs[listName] = compiled.specs;
    Object.assign(issues.entries, compiled.issues);
  }

  const targets = compileTargets(profile.filters);
  Object.assign(issues.entries, targets.issues);
  if (targets.problem) issues.profile.push({ code: targets.problem });

  const hasHeaders = Object.keys(headerSpecs).length > 0;
  if (!hasHeaders) issues.profile.push({ code: ISSUE.nothingToApply });

  return {
    action: hasHeaders ? { type: 'modifyHeaders', ...headerSpecs } : null,
    conditions: hasHeaders ? targets.conditions : [],
    scope: profile.filters.tab ? 'session' : 'dynamic',
    issues,
  };
}

/** @param {Filters} filters */
function compileTargets(filters) {
  if (filters.tab?.closed) return { conditions: [], issues: {}, problem: ISSUE.tabClosed };

  const base = baseCondition(filters);
  const activeUrls = filters.urls.filter((filter) => filter.enabled && filter.value.trim());
  if (activeUrls.length === 0) return { conditions: [{ entryId: null, condition: base }], issues: {} };

  const conditions = [];
  const issues = {};
  for (const filter of activeUrls) {
    const compiled = compileUrlFilter(filter);
    if ('error' in compiled) {
      issues[filter.id] = { code: compiled.error };
      continue;
    }
    const condition = { ...base, regexFilter: compiled.regex, isUrlFilterCaseSensitive: false };
    conditions.push({ entryId: filter.id, condition });
  }
  // Without a usable pattern the profile must apply nowhere, never fall back to every URL.
  return { conditions, issues, problem: conditions.length ? null : ISSUE.noValidUrls };
}

/** The part of the condition every rule of a profile shares. */
function baseCondition({ resourceTypes, methods, excludeDomains, initiatorDomains, tab }) {
  // Without resourceTypes the browser would skip page loads (main_frame), so always list them.
  const condition = { resourceTypes: resourceTypes.length ? [...resourceTypes] : [...RESOURCE_TYPES] };
  if (methods.length) condition.requestMethods = [...methods];
  if (excludeDomains.length) condition.excludedRequestDomains = [...excludeDomains];
  if (initiatorDomains.length) condition.initiatorDomains = [...initiatorDomains];
  if (tab) condition.tabIds = [tab.id];
  return condition;
}
