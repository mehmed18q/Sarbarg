import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ISSUE } from '../../extension/core/issues.js';
import { compileUrlFilter, compileUrlPattern } from '../../extension/core/url-pattern.js';

/** pattern → URLs it must match, and URLs it must not. */
const CASES = [
  {
    pattern: 'example.com',
    matches: [
      'https://example.com/',
      'http://example.com:8080/a?b',
      'wss://example.com/socket',
      'https://EXAMPLE.com/',
    ],
    misses: ['https://www.example.com/', 'https://example.com.evil.net/', 'https://notexample.com/'],
  },
  {
    pattern: '*.example.com',
    matches: ['https://example.com/', 'https://api.example.com/v1', 'https://a.b.example.com/'],
    misses: ['https://badexample.com/', 'https://example.co/'],
  },
  {
    pattern: 'localhost:3000',
    matches: ['http://localhost:3000/', 'http://localhost:3000/api?x=1'],
    misses: ['http://localhost:30001/', 'http://localhost/', 'http://localhost:4000/'],
  },
  {
    pattern: 'https://api.example.com/v1/',
    matches: ['https://api.example.com/v1/users', 'https://api.example.com:8443/v1/'],
    misses: ['http://api.example.com/v1/users', 'https://api.example.com/v2/'],
  },
  {
    pattern: '*://*/graphql',
    matches: ['https://a.com/graphql', 'http://localhost:4000/graphql?query=1'],
    misses: ['https://a.com/api/graphql'],
  },
  { pattern: '/api/', matches: ['https://any.host/api/x'], misses: ['https://any.host/v1/api/'] },
  {
    pattern: '*.example.*',
    matches: ['https://www.example.org/', 'https://example.co.uk/'],
    misses: ['https://example/'],
  },
  {
    pattern: 'example.com:443',
    matches: ['https://example.com/', 'https://example.com:443/'],
    misses: ['https://example.com:8443/'],
  },
  { pattern: '[::1]:8080', matches: ['http://[::1]:8080/'], misses: ['http://[::1]:9090/'] },
  { pattern: 'مثال.ایران', matches: ['https://xn--mgbh0fb.xn--mgba3a4f16a/'], misses: ['https://example.com/'] },
];

describe('compileUrlPattern', () => {
  for (const { pattern, matches, misses } of CASES) {
    it(`"${pattern}" matches what it should and nothing else`, () => {
      const compiled = compileUrlPattern(pattern);
      assert.ok('regex' in compiled, `no regex for ${pattern}: ${JSON.stringify(compiled)}`);
      const regex = new RegExp(compiled.regex, 'i');
      for (const url of matches) assert.ok(regex.test(url), `${pattern} should match ${url}`);
      for (const url of misses) assert.ok(!regex.test(url), `${pattern} should not match ${url}`);
    });
  }

  it('reports patterns it cannot use', () => {
    assert.deepEqual(compileUrlPattern('  '), { error: ISSUE.patternEmpty });
    assert.deepEqual(compileUrlPattern('exa mple.com'), { error: ISSUE.patternSpaces });
    assert.deepEqual(compileUrlPattern('exa$mple.com'), { error: ISSUE.hostInvalid });
  });

  it('only produces expressions without lookarounds or backreferences (RE2 cannot run them)', () => {
    for (const { pattern } of CASES) {
      assert.doesNotMatch(compileUrlPattern(pattern).regex, /\(\?[=!<]|\\[1-9]/);
    }
  });
});

describe('compileUrlFilter', () => {
  it('passes regular expressions through after checking them', () => {
    assert.deepEqual(compileUrlFilter({ value: ' ^https://a\\.com/ ', regex: true }), { regex: '^https://a\\.com/' });
    assert.deepEqual(compileUrlFilter({ value: '(unclosed', regex: true }), { error: ISSUE.regexInvalid });
  });
});
