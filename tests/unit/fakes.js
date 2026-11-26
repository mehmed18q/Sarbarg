/**
 * In-memory stand-ins for the browser-backed services, so classes that receive them through their
 * constructor can be tested in Node.
 */

/** Implements the StorageRepository interface over plain fields. */
export class MemoryRepository {
  state = null;
  status = null;
  view = null;
  writes = { state: 0, status: 0 };

  constructor({ state = null, status = null } = {}) {
    this.state = state;
    this.status = status;
  }

  async load() {
    return structuredClone({ state: this.state, status: this.status, view: this.view });
  }

  async saveState(state) {
    this.writes.state++;
    this.state = structuredClone(state);
  }

  async saveStatus(status) {
    this.writes.status++;
    this.status = structuredClone(status);
  }

  async saveView(view) {
    this.view = structuredClone(view);
  }

  watch() {}
}

/** Implements the RuleStore interface; refuses rules whose id is in `refuse`. */
export class MemoryRuleStore {
  rules = [];

  constructor({ refuse = new Map() } = {}) {
    this.refuse = refuse;
  }

  async replaceAll(rules) {
    this.rules = rules.filter((rule) => !this.refuse.has(rule.id));
    return rules
      .filter((rule) => this.refuse.has(rule.id))
      .map((rule) => ({ ruleId: rule.id, message: this.refuse.get(rule.id) }));
  }
}
