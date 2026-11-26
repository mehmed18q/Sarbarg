import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeState } from '../../extension/core/model.js';
import { matchPage, PAGE_MATCH } from '../../extension/core/page-matcher.js';

const profileWith = (filters) => normalizeState({ profiles: [{ filters }] }).profiles[0];
const page = (url, tabId = 1) => ({ url, tabId, title: '' });

describe('matchPage', () => {
  it('matches every changeable page without filters', () => {
    assert.equal(matchPage(profileWith({}), page('https://a.com/')), PAGE_MATCH.matches);
    assert.equal(matchPage(profileWith({}), page('chrome://settings/')), PAGE_MATCH.unchangeable);
  });

  it('follows URL patterns, excluded domains and the tab lock', () => {
    const profile = profileWith({ urls: [{ value: '*.a.com' }], excludeDomains: ['skip.a.com'], tab: { id: 5 } });
    assert.equal(matchPage(profile, page('https://www.a.com/', 5)), PAGE_MATCH.matches);
    assert.equal(matchPage(profile, page('https://b.com/', 5)), PAGE_MATCH.noMatch);
    assert.equal(matchPage(profile, page('https://skip.a.com/', 5)), PAGE_MATCH.noMatch);
    assert.equal(matchPage(profile, page('https://www.a.com/', 6)), PAGE_MATCH.noMatch);
  });
});
