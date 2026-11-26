import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { RESOURCE_TYPES } from '../../extension/core/constants.js';
import { ISSUE } from '../../extension/core/issues.js';
import { normalizeState } from '../../extension/core/model.js';
import { buildRules, compileProfile } from '../../extension/core/rule-builder.js';

const header = (name, value, op = 'set') => ({ name, value, op });

function stateWith(...profiles) {
  return normalizeState({ profiles: profiles.map((profile) => ({ running: true, ...profile })) });
}

describe('buildRules', () => {
  it('makes one rule per running profile without URL filters, for every resource type', () => {
    const state = stateWith({ requestHeaders: [header('X-A', '1')] });
    const [{ scope, rule }] = buildRules(state).rules;
    assert.equal(scope, 'dynamic');
    assert.deepEqual(rule.action, {
      type: 'modifyHeaders',
      requestHeaders: [{ header: 'X-A', operation: 'set', value: '1' }],
    });
    assert.deepEqual(rule.condition, { resourceTypes: [...RESOURCE_TYPES] });
  });

  it('makes nothing when paused, and skips stopped profiles', () => {
    const state = stateWith(
      { requestHeaders: [header('X-A', '1')] },
      { running: false, requestHeaders: [header('X-B', '2')] }
    );
    assert.equal(buildRules(state).rules.length, 1);
    assert.deepEqual(buildRules({ ...state, paused: true }).rules, []);
  });

  it('gives profiles higher in the list a higher priority', () => {
    const state = stateWith({ requestHeaders: [header('X-A', '1')] }, { requestHeaders: [header('X-A', '2')] });
    const [first, second] = buildRules(state).rules;
    assert.ok(first.rule.priority > second.rule.priority);
  });

  it('makes one rule per URL filter, each with the shared conditions', () => {
    const state = stateWith({
      responseHeaders: [header('X-R', 'v')],
      filters: {
        urls: [{ value: 'a.com' }, { value: 'b.com', enabled: false }, { value: '^https://c\\.com/', regex: true }],
        excludeDomains: ['skip.a.com'],
        initiatorDomains: ['app.dev'],
        resourceTypes: ['xmlhttprequest'],
        methods: ['post'],
      },
    });
    const rules = buildRules(state).rules.map((planned) => planned.rule);
    assert.equal(rules.length, 2);
    for (const { condition } of rules) {
      assert.deepEqual(condition.resourceTypes, ['xmlhttprequest']);
      assert.deepEqual(condition.requestMethods, ['post']);
      assert.deepEqual(condition.excludedRequestDomains, ['skip.a.com']);
      assert.deepEqual(condition.initiatorDomains, ['app.dev']);
      assert.equal(condition.isUrlFilterCaseSensitive, false);
    }
    assert.equal(rules[1].condition.regexFilter, '^https://c\\.com/');
  });

  it('applies nowhere, never everywhere, when no URL pattern is usable', () => {
    const state = stateWith({ requestHeaders: [header('X-A', '1')], filters: { urls: [{ value: 'bad host' }] } });
    const { rules, issues } = buildRules(state);
    const [profile] = state.profiles;
    assert.deepEqual(rules, []);
    assert.deepEqual(issues[profile.id].profile, [{ code: ISSUE.noValidUrls }]);
    assert.deepEqual(Object.values(issues[profile.id].entries), [{ code: ISSUE.patternSpaces }]);
  });

  it('puts tab-locked profiles in session rules, and closed tabs nowhere', () => {
    const locked = stateWith({ requestHeaders: [header('X-A', '1')], filters: { tab: { id: 7, title: '', url: '' } } });
    const [planned] = buildRules(locked).rules;
    assert.equal(planned.scope, 'session');
    assert.deepEqual(planned.rule.condition.tabIds, [7]);

    const closed = stateWith({ requestHeaders: [header('X-A', '1')], filters: { tab: { id: 7, closed: true } } });
    assert.deepEqual(buildRules(closed).rules, []);
  });

  it('gives every rule a unique id', () => {
    const state = stateWith(
      { requestHeaders: [header('X-A', '1')], filters: { urls: [{ value: 'a.com' }, { value: 'b.com' }] } },
      { requestHeaders: [header('X-B', '1')] }
    );
    const ids = buildRules(state).rules.map((planned) => planned.rule.id);
    assert.equal(new Set(ids).size, ids.length);
  });
});

describe('compileProfile', () => {
  it('says when a profile has nothing to apply', () => {
    const [profile] = stateWith({}).profiles;
    const compiled = compileProfile(profile);
    assert.equal(compiled.action, null);
    assert.deepEqual(compiled.issues.profile, [{ code: ISSUE.nothingToApply }]);
  });
});
