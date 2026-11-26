/**
 * What goes inside popovers: menus, the color picker, the tab picker and the pattern help.
 * Choosable elements carry data-item (see popover.js) and data-value.
 */
import { PROFILE_COLOR_NAMES } from '../../core/constants.js';
import { html } from '../ui/html.js';
import { icon } from '../ui/icons.js';

/** @typedef {import('../../i18n/translator.js').Translator} Translator */

/**
 * @param {{ value: string, iconName?: string, label: string, danger?: boolean, disabled?: boolean, checked?: boolean }} item
 */
function menuItem({ value, iconName, label, danger = false, disabled = false, checked }) {
  const role = checked === undefined ? 'menuitem' : 'menuitemradio';
  return html`<button
    class="menu-item ${danger ? 'is-danger' : ''}"
    type="button"
    role="${role}"
    data-item
    data-value="${value}"
    ${disabled ? 'disabled' : ''}
    ${checked === undefined ? '' : html`aria-checked="${checked}"`}
  >
    ${iconName ? icon(iconName) : html`<span class="menu-check">${checked ? icon('check') : ''}</span>`}
    <span>${label}</span>
  </button>`;
}

const separator = () => html`<div class="menu-separator" role="separator"></div>`;

/**
 * @param {import('../state/view-model.js').ViewModel} model
 * @param {Translator} i18n
 */
export function profileMenu(model, { t }) {
  const { position } = model.selected;
  return html`
    ${menuItem({ value: 'rename', iconName: 'pencil', label: t('menu.rename') })}
    ${menuItem({ value: 'duplicate', iconName: 'copy', label: t('menu.duplicate') })}
    ${menuItem({ value: 'moveUp', iconName: 'arrow-up', label: t('menu.moveUp'), disabled: position === 1 })}
    ${menuItem({ value: 'moveDown', iconName: 'arrow-down', label: t('menu.moveDown'), disabled: position === model.profiles.length })}
    ${menuItem({ value: 'export', iconName: 'download', label: t('menu.export') })} ${separator()}
    ${menuItem({ value: 'delete', iconName: 'trash', label: t('menu.delete'), danger: true })}
  `;
}

/** @param {string} current  The profile's color. */
export function colorPicker(current, { t }) {
  return html`<div class="swatches" role="radiogroup" aria-label="${t('profile.color')}">
    ${PROFILE_COLOR_NAMES.map(
      (color) =>
        html`<button
          class="swatch"
          type="button"
          role="radio"
          data-item
          data-value="${color}"
          data-color="${color}"
          aria-checked="${color === current}"
          title="${t(`color.${color}`)}"
          aria-label="${t(`color.${color}`)}"
        >
          ${color === current ? icon('check') : ''}
        </button>`
    )}
  </div>`;
}

/** @param {string} current  The language setting ("auto", "en" or "fa"). */
export function languageMenu(current, { t }) {
  return html`
    ${menuItem({ value: 'auto', label: t('language.auto'), checked: current === 'auto' })}
    ${menuItem({ value: 'en', label: 'English', checked: current === 'en' })}
    ${menuItem({ value: 'fa', label: 'فارسی', checked: current === 'fa' })}
  `;
}

/**
 * @param {{ id: number, title: string, url: string, active: boolean }[]} tabs
 * @param {number | null} lockedId
 */
export function tabPicker(tabs, lockedId, { t }) {
  if (tabs.length === 0) return html`<p class="menu-note">${t('filters.tab.noTabs')}</p>`;
  return html`
    <p class="menu-heading">${t('filters.tab.pick')}</p>
    <div class="tab-options">
      ${tabs.map(
        (tab) =>
          html`<button
            class="menu-item tab-option"
            type="button"
            role="menuitemradio"
            data-item
            data-value="${tab.id}"
            aria-checked="${tab.id === lockedId}"
          >
            <span class="menu-check">${tab.id === lockedId ? icon('check') : ''}</span>
            <span class="tab-option-text"
              ><strong>${tab.title || tab.url}</strong
              ><span>${hostOf(tab.url)}${tab.active ? ` · ${t('filters.tab.current')}` : ''}</span></span
            >
          </button>`
      )}
    </div>
  `;
}

const PATTERN_EXAMPLES = [
  ['example.com', 'help.host'],
  ['*.example.com', 'help.subdomains'],
  ['localhost:3000', 'help.port'],
  ['https://api.example.com/v1/', 'help.prefix'],
  ['*://*/graphql', 'help.anyHost'],
  ['*.example.*', 'help.wildcard'],
];

export function patternHelp({ t }) {
  return html`<div class="pattern-help" role="dialog" aria-label="${t('help.title')}">
    <h3>${t('help.title')}</h3>
    <dl>
      ${PATTERN_EXAMPLES.map(
        ([pattern, meaning]) =>
          html`<dt dir="ltr">${pattern}</dt>
            <dd>${t(meaning)}</dd>`
      )}
    </dl>
    <p>${t('help.regex')}</p>
  </div>`;
}

function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
