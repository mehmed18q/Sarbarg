/**
 * Keeps the browser's rules in step with the stored profiles. A sync builds the rules, sets aside
 * regular expressions the browser cannot run, installs the rest and publishes the outcome (rule
 * count and issues) for the popup and the toolbar button.
 */
import { ISSUE, emptyProfileIssues } from '../core/issues.js';
import { isNormalized, normalizeState } from '../core/model.js';
import { buildRules } from '../core/rule-builder.js';
import { isSameData } from '../core/values.js';

/**
 * @typedef {import('../core/rule-builder.js').PlannedRule} PlannedRule
 * @typedef {import('../core/types.js').IssueReport} IssueReport
 * @typedef {import('../core/types.js').State} State
 * @typedef {import('../core/types.js').SyncStatus} SyncStatus
 */

export class RuleSynchronizer {
  #repository;
  #ruleStores;
  #regexSupport;
  #onSynced;
  #queue = Promise.resolve();
  #syncWaiting = false;

  /**
   * @param {object} dependencies
   * @param {import('../platform/storage-repository.js').StorageRepository} dependencies.repository
   * @param {Record<'dynamic' | 'session', import('../platform/rule-store.js').RuleStore>} dependencies.ruleStores
   * @param {import('../platform/rule-store.js').RegexSupport} dependencies.regexSupport
   * @param {(state: State, status: SyncStatus) => unknown} dependencies.onSynced
   */
  constructor({ repository, ruleStores, regexSupport, onSynced }) {
    this.#repository = repository;
    this.#ruleStores = ruleStores;
    this.#regexSupport = regexSupport;
    this.#onSynced = onSynced;
  }

  /** Schedules a sync. Requests that arrive while one is still waiting are served by that one. */
  request() {
    if (this.#syncWaiting) return this.#queue;
    this.#syncWaiting = true;
    this.#queue = this.#queue
      .then(() => {
        this.#syncWaiting = false;
        return this.#sync();
      })
      .catch((error) => console.error('Sarbarg could not update its rules.', error));
    return this.#queue;
  }

  async #sync() {
    const stored = await this.#repository.load();
    const state = normalizeState(stored.state);
    if (stored.state && !isNormalized(stored.state, state)) await this.#repository.saveState(state);
    const plan = buildRules(state);
    const runnable = await this.#setAsideUnsupportedRegex(plan.rules, plan.issues);
    const installedCount = await this.#install(runnable, plan.issues);
    const status = { ruleCount: installedCount, issues: plan.issues };
    if (!sameStatus(stored.status, status)) {
      await this.#repository.saveStatus({ ...status, updatedAt: Date.now() });
    }
    await this.#onSynced(state, status);
  }

  /**
   * @param {PlannedRule[]} rules
   * @param {IssueReport} issues  Receives a "regex-unsupported" issue per rule set aside.
   */
  async #setAsideUnsupportedRegex(rules, issues) {
    const runnable = [];
    for (const planned of rules) {
      const regex = planned.rule.condition.regexFilter;
      const answer = regex ? await this.#regexSupport.check(regex) : { supported: true };
      if (answer.supported) {
        runnable.push(planned);
      } else {
        issuesOf(issues, planned.profileId).entries[planned.entryId] = {
          code: ISSUE.regexUnsupported,
          detail: answer.reason,
        };
      }
    }
    reportProfilesLeftWithoutRules(rules, runnable, issues);
    return runnable;
  }

  /**
   * Installs each scope's rules and reports the ones the browser refused.
   * @returns {Promise<number>} how many rules are installed
   */
  async #install(rules, issues) {
    let installed = 0;
    for (const [scope, store] of Object.entries(this.#ruleStores)) {
      const planned = rules.filter((candidate) => candidate.scope === scope);
      const refused = await store.replaceAll(planned.map((candidate) => candidate.rule));
      for (const { ruleId, message } of refused) {
        const owner = planned.find((candidate) => candidate.rule.id === ruleId);
        addProfileIssue(issuesOf(issues, owner.profileId), { code: ISSUE.rejected, detail: message });
      }
      installed += planned.length - refused.length;
    }
    return installed;
  }
}

/** A running profile whose every rule was set aside applies nowhere; say so on the profile. */
function reportProfilesLeftWithoutRules(planned, runnable, issues) {
  const keptProfiles = new Set(runnable.map((rule) => rule.profileId));
  for (const { profileId } of planned) {
    if (!keptProfiles.has(profileId)) addProfileIssue(issuesOf(issues, profileId), { code: ISSUE.noValidUrls });
  }
}

function issuesOf(report, profileId) {
  report[profileId] ??= emptyProfileIssues();
  return report[profileId];
}

function addProfileIssue(profileIssues, issue) {
  if (!profileIssues.profile.some((known) => known.code === issue.code)) profileIssues.profile.push(issue);
}

function sameStatus(previous, next) {
  if (!previous) return false;
  return previous.ruleCount === next.ruleCount && isSameData(previous.issues, next.issues);
}
