/**
 * Installs rules in one declarativeNetRequest scope: "dynamic" rules survive restarts, "session"
 * rules may name tabs. Both scopes offer the same interface, so callers treat them alike.
 */

const SCOPE_METHODS = {
  dynamic: { get: 'getDynamicRules', update: 'updateDynamicRules' },
  session: { get: 'getSessionRules', update: 'updateSessionRules' },
};

/** @typedef {{ ruleId: number, message: string }} RefusedRule */

export class RuleStore {
  #api;
  #methods;

  /**
   * @param {object} declarativeNetRequest  The WebExtension API namespace.
   * @param {'dynamic' | 'session'} scope
   */
  constructor(declarativeNetRequest, scope) {
    this.#api = declarativeNetRequest;
    this.#methods = SCOPE_METHODS[scope];
  }

  /**
   * Replaces every rule in this scope. When the browser accepts all rules the swap is atomic;
   * otherwise each rule is added on its own, so one bad rule cannot keep the others out.
   * @returns {Promise<RefusedRule[]>} the rules the browser refused
   */
  async replaceAll(rules) {
    const installed = await this.#api[this.#methods.get]();
    const removeRuleIds = installed.map((rule) => rule.id);
    try {
      await this.#update({ removeRuleIds, addRules: rules });
      return [];
    } catch {
      await this.#update({ removeRuleIds, addRules: [] });
      return this.#addOneByOne(rules);
    }
  }

  async #addOneByOne(rules) {
    const refused = [];
    for (const rule of rules) {
      try {
        await this.#update({ addRules: [rule] });
      } catch (error) {
        refused.push({ ruleId: rule.id, message: String(error?.message ?? error) });
      }
    }
    return refused;
  }

  #update(options) {
    return this.#api[this.#methods.update](options);
  }
}

/**
 * Asks the browser whether it can run a regular expression (its engine, RE2, lacks some features
 * such as lookarounds and has a size limit). Answers are cached for the life of the worker.
 */
export class RegexSupport {
  #api;
  #answers = new Map();

  constructor(declarativeNetRequest) {
    this.#api = declarativeNetRequest;
  }

  /** @returns {Promise<{ supported: boolean, reason: string }>} */
  async check(regex) {
    if (!this.#answers.has(regex)) this.#answers.set(regex, this.#ask(regex));
    return this.#answers.get(regex);
  }

  async #ask(regex) {
    if (typeof this.#api.isRegexSupported !== 'function') return { supported: true, reason: '' };
    const answer = await this.#api.isRegexSupported({ regex, isCaseSensitive: false });
    return { supported: answer.isSupported, reason: answer.reason ?? '' };
  }
}
