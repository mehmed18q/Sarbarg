import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { compileHeaders, parseHeaderLines } from '../../extension/core/headers.js';
import { ISSUE } from '../../extension/core/issues.js';

const entry = (id, name, value = '', op = 'set', enabled = true) => ({ id, name, value, op, enabled });

describe('compileHeaders', () => {
  it('turns entries into header operations', () => {
    const { specs, issues } = compileHeaders(
      [entry('a', 'X-One', '1'), entry('b', ' X-Two ', '2', 'append'), entry('c', 'X-Three', 'ignored', 'remove')],
      'response'
    );
    assert.deepEqual(specs, [
      { header: 'X-One', operation: 'set', value: '1' },
      { header: 'X-Two', operation: 'append', value: '2' },
      { header: 'X-Three', operation: 'remove' },
    ]);
    assert.deepEqual(issues, {});
  });

  it('skips disabled and blank rows without complaining', () => {
    const { specs, issues } = compileHeaders([entry('a', 'X-Off', '1', 'set', false), entry('b', '', '')], 'request');
    assert.deepEqual(specs, []);
    assert.deepEqual(issues, {});
  });

  it('lets the last row win when two change the same header', () => {
    const { specs, issues } = compileHeaders(
      [entry('a', 'X-Same', 'first'), entry('b', 'x-same', 'second')],
      'request'
    );
    assert.deepEqual(specs, [{ header: 'x-same', operation: 'set', value: 'second' }]);
    assert.deepEqual(issues, { a: { code: ISSUE.overridden } });
  });

  it('reports rows the browser would refuse', () => {
    const { specs, issues } = compileHeaders(
      [
        entry('name', 'Bad Name', 'x'),
        entry('missing', '', 'value only'),
        entry('break', 'X-Break', 'line\nbreak'),
        entry('append', 'X-Custom', 'v', 'append'),
      ],
      'request'
    );
    assert.deepEqual(specs, []);
    assert.deepEqual(issues, {
      name: { code: ISSUE.nameInvalid },
      missing: { code: ISSUE.nameMissing },
      break: { code: ISSUE.valueInvalid },
      append: { code: ISSUE.appendNotAllowed },
    });
  });

  it('allows appending to the request headers browsers permit', () => {
    const { issues } = compileHeaders([entry('a', 'Cookie', 'b=2', 'append')], 'request');
    assert.deepEqual(issues, {});
  });
});

describe('parseHeaderLines', () => {
  it('reads headers copied from developer tools, skipping HTTP/2 pseudo-headers', () => {
    const text = ':authority: example.com\r\nAccept: text/html\r\nX-Token:  abc:def \n\n';
    assert.deepEqual(parseHeaderLines(text), [
      { name: 'Accept', value: 'text/html' },
      { name: 'X-Token', value: 'abc:def' },
    ]);
  });

  it('leaves ordinary text alone', () => {
    assert.deepEqual(parseHeaderLines('just a value'), []);
    assert.deepEqual(parseHeaderLines('Accept: x\nnot a header'), []);
    assert.deepEqual(parseHeaderLines('Bad Name: x'), []);
  });
});
