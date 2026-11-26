import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import english from '../../extension/i18n/en.js';
import persian from '../../extension/i18n/fa.js';
import { resolveLanguage, Translator } from '../../extension/i18n/translator.js';

const placeholders = (message) => {
  const texts = typeof message === 'string' ? [message] : Object.values(message);
  return [...new Set(texts.flatMap((text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1])))].sort();
};

describe('dictionaries', () => {
  it('have the same keys in English and Persian', () => {
    assert.deepEqual(Object.keys(persian).sort(), Object.keys(english).sort());
  });

  it('use the same placeholders in both languages', () => {
    for (const key of Object.keys(english)) {
      assert.deepEqual(placeholders(persian[key]), placeholders(english[key]), key);
    }
  });
});

describe('Translator', () => {
  it('fills placeholders and picks plural forms', () => {
    const { t } = new Translator('en');
    assert.equal(t('profile.defaultName', { count: 3 }), 'Profile 3');
    assert.equal(t('toast.exported', { count: 1 }), 'Exported 1 profile');
    assert.equal(t('toast.exported', { count: 4 }), 'Exported 4 profiles');
  });

  it('writes numbers with Persian digits and switches direction', () => {
    const translator = new Translator('fa');
    assert.equal(translator.t('profile.defaultName', { count: 12 }), 'پروفایل ۱۲');
    assert.equal(translator.direction, 'rtl');
  });

  it('returns the key for unknown messages', () => {
    assert.equal(new Translator('en').t('no.such.key'), 'no.such.key');
  });
});

describe('resolveLanguage', () => {
  it('follows the setting, or the browser for "auto"', () => {
    assert.equal(resolveLanguage('fa', 'en-US'), 'fa');
    assert.equal(resolveLanguage('auto', 'fa-IR'), 'fa');
    assert.equal(resolveLanguage('auto', 'de-DE'), 'en');
    assert.equal(resolveLanguage('auto', ''), 'en');
  });
});
