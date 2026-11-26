import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { RuleSynchronizer } from '../../extension/background/rule-synchronizer.js';
import { ISSUE } from '../../extension/core/issues.js';
import { normalizeState } from '../../extension/core/model.js';
import { MemoryRepository, MemoryRuleStore } from './fakes.js';

const header = (name, value) => ({ name, value, op: 'set' });

function setUp(rawState, { refuse, unsupported = [] } = {}) {
  const repository = new MemoryRepository({ state: rawState });
  const ruleStores = { dynamic: new MemoryRuleStore({ refuse }), session: new MemoryRuleStore() };
  const regexSupport = { check: async (regex) => ({ supported: !unsupported.includes(regex), reason: 'too complex' }) };
  const synced = [];
  const synchronizer = new RuleSynchronizer({
    repository,
    ruleStores,
    regexSupport,
    onSynced: (state, status) => synced.push(status),
  });
  return { repository, ruleStores, synchronizer, synced };
}

describe('RuleSynchronizer', () => {
  it('installs the rules and publishes a status', async () => {
    const state = normalizeState({
      profiles: [
        { running: true, requestHeaders: [header('X-A', '1')] },
        { running: true, requestHeaders: [header('X-B', '1')], filters: { tab: { id: 4 } } },
      ],
    });
    const { repository, ruleStores, synchronizer } = setUp(state);
    await synchronizer.request();
    assert.equal(ruleStores.dynamic.rules.length, 1);
    assert.equal(ruleStores.session.rules.length, 1);
    assert.equal(repository.status.ruleCount, 2);
  });

  it('saves stored data that lacked ids, so every reader agrees on them', async () => {
    const { repository, synchronizer } = setUp({ profiles: [{ running: true, requestHeaders: [header('X-A', '1')] }] });
    await synchronizer.request();
    assert.equal(repository.writes.state, 1);
    assert.match(repository.state.profiles[0].id, /^p_/);
    await synchronizer.request();
    assert.equal(repository.writes.state, 1);
  });

  it('only writes the status when it changed', async () => {
    const state = normalizeState({ profiles: [{ running: true, requestHeaders: [header('X-A', '1')] }] });
    const { repository, synchronizer } = setUp(state);
    await synchronizer.request();
    await synchronizer.request();
    assert.equal(repository.writes.status, 1);
  });

  it('reports rules the browser refuses on their profile', async () => {
    const state = normalizeState({ profiles: [{ running: true, requestHeaders: [header('X-A', '1')] }] });
    const { repository, synchronizer } = setUp(state, { refuse: new Map([[1, 'Header is not allowed']]) });
    await synchronizer.request();
    const issues = repository.status.issues[state.profiles[0].id];
    assert.deepEqual(issues.profile, [{ code: ISSUE.rejected, detail: 'Header is not allowed' }]);
    assert.equal(repository.status.ruleCount, 0);
  });

  it('sets aside expressions the browser cannot run, and says when nothing is left', async () => {
    const state = normalizeState({
      profiles: [
        { running: true, requestHeaders: [header('X-A', '1')], filters: { urls: [{ value: '(a+)+$', regex: true }] } },
      ],
    });
    const { repository, ruleStores, synchronizer } = setUp(state, { unsupported: ['(a+)+$'] });
    await synchronizer.request();
    const [profile] = state.profiles;
    const issues = repository.status.issues[profile.id];
    assert.deepEqual(issues.entries[profile.filters.urls[0].id], {
      code: ISSUE.regexUnsupported,
      detail: 'too complex',
    });
    assert.deepEqual(issues.profile, [{ code: ISSUE.noValidUrls }]);
    assert.deepEqual(ruleStores.dynamic.rules, []);
  });

  it('merges requests that arrive while a sync is waiting', async () => {
    const state = normalizeState({ profiles: [{ running: true, requestHeaders: [header('X-A', '1')] }] });
    const { synchronizer, synced } = setUp(state);
    await Promise.all([synchronizer.request(), synchronizer.request(), synchronizer.request()]);
    assert.equal(synced.length, 1);
  });
});
