import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeDomain } from '../../extension/core/domain.js';
import { copyProfile, createProfile, isNormalized, normalizeState } from '../../extension/core/model.js';

describe('normalizeState', () => {
  it('creates a first profile from nothing', () => {
    const state = normalizeState(null, { profileName: 'Profile 1' });
    assert.equal(state.profiles.length, 1);
    assert.equal(state.profiles[0].name, 'Profile 1');
    assert.equal(state.profiles[0].running, true);
    assert.deepEqual(state.settings, { theme: 'system', language: 'auto' });
  });

  it('is idempotent, so every reader gets the same ids', () => {
    const once = normalizeState({
      profiles: [{ name: 'A', requestHeaders: [{ name: 'X' }], filters: { urls: [{ value: 'a.com' }] } }],
    });
    const twice = normalizeState(structuredClone(once));
    assert.deepEqual(twice, once);
    assert.ok(isNormalized(structuredClone(once), once));
  });

  it('replaces garbage, duplicate ids and unknown values', () => {
    const state = normalizeState({
      paused: 'yes',
      settings: { theme: 'neon', language: 'xx' },
      profiles: [
        { id: 'same', color: 'plaid', requestHeaders: [{ id: 'same', op: 'explode', enabled: 'no' }, 42] },
        'not a profile',
        {
          id: 'same',
          filters: {
            resourceTypes: ['image', 'nonsense', 'main_frame'],
            excludeDomains: ['HTTPS://A.com/x', 'not a domain!'],
            tab: { id: -1 },
          },
        },
      ],
    });
    assert.equal(state.paused, false);
    assert.deepEqual(state.settings, { theme: 'system', language: 'auto' });
    assert.equal(state.profiles.length, 2);
    const ids = [state.profiles[0].id, state.profiles[0].requestHeaders[0].id, state.profiles[1].id];
    assert.equal(new Set(ids).size, 3);
    assert.deepEqual(state.profiles[0].requestHeaders[0], {
      id: ids[1],
      enabled: true,
      name: '',
      value: '',
      op: 'set',
    });
    assert.deepEqual(state.profiles[1].filters.resourceTypes, ['main_frame', 'image']);
    assert.deepEqual(state.profiles[1].filters.excludeDomains, ['a.com']);
    assert.equal(state.profiles[1].filters.tab, null);
  });

  it('ignores key order, which storage does not keep (Chrome sorts keys)', () => {
    const state = normalizeState({ profiles: [{ name: 'A', requestHeaders: [{ name: 'X' }] }] });
    const sortKeys = (value) =>
      Array.isArray(value)
        ? value.map(sortKeys)
        : value && typeof value === 'object'
          ? Object.fromEntries(
              Object.keys(value)
                .sort()
                .map((key) => [key, sortKeys(value[key])])
            )
          : value;
    assert.ok(isNormalized(sortKeys(state), state));
  });

  it('knows when stored data still needs normalizing', () => {
    assert.equal(isNormalized(null, normalizeState(null)), false);
    assert.equal(
      isNormalized({ profiles: [{ name: 'no ids' }] }, normalizeState({ profiles: [{ name: 'no ids' }] })),
      false
    );
  });
});

describe('copyProfile', () => {
  it('copies deeply with new ids everywhere', () => {
    const original = createProfile({ name: 'A' });
    original.requestHeaders.push({ id: 'h_1', enabled: true, name: 'X', value: '1', op: 'set' });
    const copy = copyProfile(original, { running: false });
    assert.notEqual(copy.id, original.id);
    assert.notEqual(copy.requestHeaders[0].id, 'h_1');
    assert.equal(copy.requestHeaders[0].value, '1');
    assert.equal(copy.running, false);
    copy.requestHeaders[0].value = 'changed';
    assert.equal(original.requestHeaders[0].value, '1');
  });
});

describe('normalizeDomain', () => {
  const cases = {
    'example.com': 'example.com',
    ' Shop.Example.com ': 'shop.example.com',
    'https://user@api.example.com:8443/path?q': 'api.example.com',
    '*.example.com': 'example.com',
    'localhost:3000': 'localhost',
    '[::1]:8080': '[::1]',
    'مثال.ایران': 'xn--mgbh0fb.xn--mgba3a4f16a',
    'not a domain': '',
    '': '',
  };
  for (const [input, expected] of Object.entries(cases)) {
    it(`"${input}" → "${expected}"`, () => assert.equal(normalizeDomain(input), expected));
  }
});
