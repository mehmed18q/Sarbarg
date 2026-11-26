/**
 * Interface text in English and Persian. Messages may contain {placeholders}; numbers are written
 * with the language's own digits. A message with plural forms is an object keyed by Intl plural
 * category ({ one, other }) and is chosen by the `count` parameter.
 */
import english from './en.js';
import persian from './fa.js';

const DICTIONARIES = { en: english, fa: persian };
const LOCALES = { en: 'en-US', fa: 'fa-IR' };
const RIGHT_TO_LEFT = new Set(['fa']);

/**
 * The language to show for a setting: "en" or "fa" as chosen, or the browser's language for
 * "auto" when Sarbarg speaks it, and English otherwise.
 */
export function resolveLanguage(setting, browserLanguage = '') {
  if (Object.hasOwn(DICTIONARIES, setting)) return setting;
  const base = browserLanguage.toLowerCase().split(/[-_]/)[0];
  return Object.hasOwn(DICTIONARIES, base) ? base : 'en';
}

export class Translator {
  #messages;
  #numbers;
  #plurals;

  constructor(language) {
    this.language = Object.hasOwn(DICTIONARIES, language) ? language : 'en';
    this.direction = RIGHT_TO_LEFT.has(this.language) ? 'rtl' : 'ltr';
    this.#messages = DICTIONARIES[this.language];
    this.#numbers = new Intl.NumberFormat(LOCALES[this.language], { useGrouping: false });
    this.#plurals = new Intl.PluralRules(LOCALES[this.language]);
  }

  /**
   * Bound, so views can destructure it: `const { t } = translator`.
   * @param {string} key
   * @param {Record<string, string | number>} [params]
   */
  t = (key, params = {}) => {
    const message = this.#messages[key] ?? DICTIONARIES.en[key];
    if (message === undefined) return key;
    const text = typeof message === 'string' ? message : this.#pluralForm(message, params.count);
    return text.replace(/\{(\w+)\}/g, (placeholder, name) =>
      Object.hasOwn(params, name) ? this.#format(params[name]) : placeholder
    );
  };

  /** @param {number} value */
  number = (value) => this.#numbers.format(value);

  #pluralForm(forms, count) {
    return forms[this.#plurals.select(Number(count ?? 0))] ?? forms.other;
  }

  #format(value) {
    return typeof value === 'number' ? this.number(value) : String(value);
  }
}
