import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeState } from '../../extension/core/model.js';
import { ImportError, importProfiles } from '../../extension/core/transfer/importer.js';
import { exportProfiles } from '../../extension/core/transfer/sarbarg-format.js';

describe('Sarbarg format', () => {
  it('round-trips profiles without ids, run state or tab locks', () => {
    const state = normalizeState({
      profiles: [
        {
          name: 'API',
          color: 'teal',
          running: true,
          requestHeaders: [{ name: 'X-A', value: '1' }],
          filters: { urls: [{ value: 'a.com' }], methods: ['post'], tab: { id: 3 } },
        },
      ],
    });
    const exported = JSON.parse(JSON.stringify(exportProfiles(state.profiles)));
    assert.equal(exported.format, 'sarbarg');
    assert.ok(!JSON.stringify(exported).includes(state.profiles[0].id));

    const { format, profiles } = importProfiles(exported);
    assert.equal(format, 'sarbarg');
    assert.equal(profiles[0].name, 'API');
    assert.equal(profiles[0].color, 'teal');
    assert.equal(profiles[0].running, false);
    assert.equal(profiles[0].filters.tab, null);
    assert.deepEqual(profiles[0].filters.methods, ['post']);
    assert.equal(profiles[0].requestHeaders[0].value, '1');
  });
});

describe('ModHeader format', () => {
  it('reads OpenModHeader exports, restoring host patterns from their tags', () => {
    const file = [
      {
        title: 'Dev',
        headers: [
          { enabled: true, name: 'Authorization', value: 'Bearer x', appendMode: false, comment: '' },
          { enabled: false, name: 'Cookie', value: 'a=1', appendMode: true },
        ],
        respHeaders: [{ enabled: true, name: 'X-Frame-Options', value: 'ALLOWALL' }],
        urlFilters: [
          { comment: `OpenModHeader:host:${encodeURIComponent('*.example.*')}`, enabled: true, urlRegex: '^…' },
        ],
        excludeUrlFilters: [],
        version: 2,
      },
    ];
    const { format, profiles, skipped } = importProfiles(file);
    assert.equal(format, 'modheader');
    assert.equal(skipped, 0);
    const [profile] = profiles;
    assert.equal(profile.name, 'Dev');
    assert.deepEqual(
      profile.requestHeaders.map(({ name, op, enabled }) => [name, op, enabled]),
      [
        ['Authorization', 'set', true],
        ['Cookie', 'append', false],
      ]
    );
    assert.equal(profile.responseHeaders[0].name, 'X-Frame-Options');
    assert.deepEqual(
      profile.filters.urls.map(({ value, regex }) => [value, regex]),
      [['*.example.*', false]]
    );
  });

  it('keeps ModHeader regular expressions as regex filters and counts what it skips', () => {
    const { profiles, skipped } = importProfiles({
      profiles: [
        {
          title: 'Old',
          headers: [],
          urlFilters: [{ enabled: true, urlRegex: '.*://.*\\.example\\.com/.*' }],
          resourceFilters: [{ enabled: true, resourceType: ['xmlhttprequest', 'script'] }],
          excludeUrlFilters: [{ enabled: true, urlRegex: 'x' }],
          tabFilters: [{ tabId: 1 }],
        },
      ],
    });
    assert.deepEqual(
      profiles[0].filters.urls.map(({ value, regex }) => [value, regex]),
      [['.*://.*\\.example\\.com/.*', true]]
    );
    assert.deepEqual(profiles[0].filters.resourceTypes, ['xmlhttprequest', 'script']);
    assert.equal(skipped, 2);
  });
});

describe('importProfiles', () => {
  it('rejects files it does not know', () => {
    assert.throws(
      () => importProfiles({ hello: 'world' }),
      (error) => error instanceof ImportError && error.reason === 'unrecognized'
    );
    assert.throws(
      () => importProfiles({ format: 'sarbarg', profiles: [] }),
      (error) => error.reason === 'empty'
    );
  });
});
