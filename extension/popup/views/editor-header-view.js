/**
 * The top of the editor: the selected profile's color, name, health and run button, a line about
 * where it applies, and the tabs that switch between request headers, response headers and filters.
 */
import { LIMITS } from '../../core/constants.js';
import { PAGE_MATCH } from '../../core/page-matcher.js';
import { html } from '../ui/html.js';
import { icon } from '../ui/icons.js';
import { healthPill } from './parts.js';

/**
 * @typedef {import('../state/view-model.js').ViewModel} ViewModel
 * @typedef {import('../../i18n/translator.js').Translator} Translator
 */

const EDITOR_TABS = [
  { id: 'request', icon: 'request', label: 'tabs.request', count: (counts) => counts.request },
  { id: 'response', icon: 'response', label: 'tabs.response', count: (counts) => counts.response },
  { id: 'filters', icon: 'filter', label: 'tabs.filters', count: (counts) => counts.filters },
];

const PAGE_MATCH_LINES = {
  [PAGE_MATCH.matches]: { icon: 'check', tone: 'is-positive', label: 'editor.matchesPage' },
  [PAGE_MATCH.noMatch]: { icon: 'ban', tone: '', label: 'editor.missesPage' },
  [PAGE_MATCH.unchangeable]: { icon: 'lock', tone: '', label: 'editor.unchangeablePage' },
};

/** @param {ViewModel} model @param {Translator} i18n */
export function renderEditorHeader(model, i18n) {
  const { t } = i18n;
  const { profile } = model.selected;

  return html`
    <header class="editor-head" data-color="${profile.color}">
      <div class="title-row">
        <button
          class="color-button"
          type="button"
          data-action="profile.pickColor"
          aria-haspopup="menu"
          title="${t('profile.color')}"
          aria-label="${t('profile.color')}"
        >
          <span></span>
        </button>
        <input
          class="title-input"
          type="text"
          data-input="profile.rename"
          value="${profile.name}"
          placeholder="${t('profile.untitled')}"
          maxlength="${LIMITS.profileName}"
          spellcheck="false"
          autocomplete="off"
          aria-label="${t('profile.name')}"
        />
        ${healthPill(model.selected, i18n)} ${runButton(profile, i18n)}
        <button
          class="icon-button"
          type="button"
          data-action="profile.menu"
          aria-haspopup="menu"
          title="${t('profile.more')}"
          aria-label="${t('profile.more')}"
        >
          ${icon('more')}
        </button>
      </div>
      ${renderContextLine(model, i18n)}
      <nav class="tabs" role="tablist" data-keydown="editor.tabs" aria-label="${t('tabs.label')}">
        ${EDITOR_TABS.map((tab) => renderTab(tab, model, i18n))}
      </nav>
    </header>
  `;
}

function runButton(profile, { t }) {
  return profile.running
    ? html`<button
        class="button run-button is-stop"
        type="button"
        data-action="profile.toggleRunning"
        data-id="${profile.id}"
      >
        ${icon('stop')}<span>${t('profile.stop')}</span>
      </button>`
    : html`<button
        class="button run-button is-primary"
        type="button"
        data-action="profile.toggleRunning"
        data-id="${profile.id}"
      >
        ${icon('play')}<span>${t('profile.run')}</span>
      </button>`;
}

/** Whether the profile applies to the page behind the popup, and its priority rank. */
function renderContextLine(model, { t }) {
  const parts = [];
  const match = PAGE_MATCH_LINES[model.pageMatch];
  if (match) {
    parts.push(html`<span class="context-item ${match.tone}">${icon(match.icon)}${t(match.label)}</span>`);
  }
  if (model.profiles.length > 1) {
    const rank = { position: model.selected.position, total: model.profiles.length };
    parts.push(
      html`<span class="context-item" title="${t('editor.priorityHint')}"
        >${icon('layers')}${t('editor.priority', rank)}</span
      >`
    );
  }
  return parts.length ? html`<div class="context-line">${parts}</div>` : '';
}

function renderTab(tab, model, { t, number }) {
  const selected = model.editorTab === tab.id;
  const count = tab.count(model.selected.counts);
  return html`<button
    class="tab"
    type="button"
    role="tab"
    data-action="editor.showTab"
    data-tab="${tab.id}"
    aria-selected="${selected}"
    tabindex="${selected ? 0 : -1}"
  >
    ${icon(tab.icon)}<span>${t(tab.label)}</span>
    ${count ? html`<span class="tab-count">${number(count)}</span>` : ''}
  </button>`;
}
