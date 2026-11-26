/**
 * HTML from tagged templates. Every interpolated value is escaped unless it is already SafeHtml,
 * so user data such as header values or imported files can never turn into markup.
 *
 *   html`<span title="${name}">${name}</span>`   →  SafeHtml, `name` escaped in both places
 */

export class SafeHtml {
  #markup;

  constructor(markup) {
    this.#markup = markup;
  }

  toString() {
    return this.#markup;
  }
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (character) => ENTITIES[character]);
}

/** Marks markup that does not come from users (such as built-in icons) as safe. */
export function trustedHtml(markup) {
  return new SafeHtml(markup);
}

/** Arrays are joined; null, undefined and false render as nothing. */
export function html(strings, ...values) {
  let markup = strings[0];
  values.forEach((value, index) => {
    markup += toMarkup(value) + strings[index + 1];
  });
  return new SafeHtml(markup);
}

function toMarkup(value) {
  if (value instanceof SafeHtml) return value.toString();
  if (Array.isArray(value)) return value.map(toMarkup).join('');
  if (value === null || value === undefined || value === false) return '';
  return escapeHtml(value);
}
