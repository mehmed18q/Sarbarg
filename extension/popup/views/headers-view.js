/**
 * A header list (request or response) as editable rows, or an empty state with quick-start
 * presets when the list has no rows yet.
 */
import { HEADER_OPERATIONS, LIMITS } from '../../core/constants.js';
import { HEADER_PRESETS } from '../state/header-catalog.js';
import { html } from '../ui/html.js';
import { icon } from '../ui/icons.js';
import { checkbox, issueNote, issueTone } from './parts.js';

/**
 * @typedef {import('../state/view-model.js').ViewModel} ViewModel
 * @typedef {import('../../i18n/translator.js').Translator} Translator
 * @typedef {import('../../core/types.js').HeaderListName} HeaderListName
 */

/** Datalist ids for name suggestions; the lists themselves are rendered by app-view.js. */
export const SUGGESTION_LIST_IDS = { requestHeaders: 'request-header-names', responseHeaders: 'response-header-names' };

const EMPTY_STATES = {
  requestHeaders: { icon: 'request', title: 'headers.request.emptyTitle', body: 'headers.request.emptyBody' },
  responseHeaders: { icon: 'response', title: 'headers.response.emptyTitle', body: 'headers.response.emptyBody' },
};

/**
 * @param {ViewModel} model
 * @param {HeaderListName} listName
 * @param {Translator} i18n
 */
export function renderHeaderList(model, listName, i18n) {
  const { profile, issues } = model.selected;
  const entries = profile[listName];
  if (entries.length === 0) return renderEmptyState(listName, i18n);

  const { t } = i18n;
  return html`
    <div class="header-table" data-list="${listName}">
      <div class="table-head" aria-hidden="true">
        <span></span><span>${t('headers.name')}</span><span>${t('headers.value')}</span
        ><span>${t('headers.operation')}</span><span></span>
      </div>
      ${entries.map((entry) => renderHeaderRow(entry, listName, issues.entries[entry.id], i18n))}
      ${
        entries.length < LIMITS.entriesPerList
          ? html`<button class="add-row" type="button" data-action="header.add" data-list="${listName}">
              ${icon('plus')}<span>${t('headers.add')}</span>
            </button>`
          : ''
      }
    </div>
  `;
}

function renderHeaderRow(entry, listName, issue, i18n) {
  const { t } = i18n;
  const removes = entry.op === 'remove';
  return html`
    <div
      class="entry-row header-row"
      data-key="${entry.id}"
      data-entry="${entry.id}"
      data-list="${listName}"
      data-enabled="${entry.enabled}"
      data-op="${entry.op}"
      data-tone="${issueTone(issue)}"
    >
      ${checkbox({ change: 'header.enabled', checked: entry.enabled, label: t('headers.enabled') })}
      <input
        class="field is-mono"
        type="text"
        data-input="header.name"
        data-paste="header.name"
        data-keydown="header.name"
        value="${entry.name}"
        placeholder="${t('headers.namePlaceholder')}"
        list="${SUGGESTION_LIST_IDS[listName]}"
        maxlength="${LIMITS.headerName}"
        dir="ltr"
        spellcheck="false"
        autocomplete="off"
        aria-label="${t('headers.name')}"
      />
      <input
        class="field is-mono"
        type="text"
        data-input="header.value"
        data-keydown="header.value"
        value="${removes ? '' : entry.value}"
        placeholder="${t(removes ? 'headers.removedPlaceholder' : 'headers.valuePlaceholder')}"
        maxlength="${LIMITS.headerValue}"
        dir="ltr"
        spellcheck="false"
        autocomplete="off"
        aria-label="${t('headers.value')}"
        ${removes ? 'disabled' : ''}
      />
      <label class="select" data-op="${entry.op}">
        <select data-change="header.op" aria-label="${t('headers.operation')}">
          ${HEADER_OPERATIONS.map(
            (op) => html`<option value="${op}" ${op === entry.op ? 'selected' : ''}>${t(`op.${op}`)}</option>`
          )}
        </select>
        ${icon('chevron-down')}
      </label>
      <button
        class="icon-button is-subtle is-danger"
        type="button"
        data-action="header.remove"
        title="${t('headers.remove')}"
        aria-label="${t('headers.remove')}"
      >
        ${icon('trash')}
      </button>
      ${issueNote(issue, i18n)}
    </div>
  `;
}

function renderEmptyState(listName, { t }) {
  const empty = EMPTY_STATES[listName];
  return html`
    <div class="empty-state">
      <div class="empty-art">${icon(empty.icon)}</div>
      <h2>${t(empty.title)}</h2>
      <p>${t(empty.body)}</p>
      <button class="button is-primary" type="button" data-action="header.add" data-list="${listName}">
        ${icon('plus')}<span>${t('headers.add')}</span>
      </button>
      <div class="presets">
        <span class="presets-label">${icon('sparkles')}${t('headers.quickStart')}</span>
        <div class="preset-grid">
          ${HEADER_PRESETS[listName].map(
            (preset, index) =>
              html`<button
                class="preset"
                type="button"
                data-action="header.preset"
                data-list="${listName}"
                data-preset="${index}"
              >
                <span class="preset-name">${preset.name}</span>
                <span class="preset-value"
                  >${preset.op === 'remove' ? t('op.remove') : preset.value.trim() || '…'}</span
                >
              </button>`
          )}
        </div>
      </div>
    </div>
  `;
}
