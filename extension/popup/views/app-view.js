/**
 * The whole interface: sidebar on one side, the editor of the selected profile on the other.
 * The editor's panel is chosen from EDITOR_PANELS by the open tab.
 */
import { HEADER_SUGGESTIONS } from '../state/header-catalog.js';
import { html } from '../ui/html.js';
import { renderBanners } from './banners-view.js';
import { renderEditorHeader } from './editor-header-view.js';
import { renderFilters } from './filters-view.js';
import { renderFooter } from './footer-view.js';
import { renderHeaderList, SUGGESTION_LIST_IDS } from './headers-view.js';
import { renderSidebar } from './sidebar-view.js';

/**
 * @typedef {import('../state/view-model.js').ViewModel} ViewModel
 * @typedef {import('../../i18n/translator.js').Translator} Translator
 */

const EDITOR_PANELS = {
  request: (model, i18n) => renderHeaderList(model, 'requestHeaders', i18n),
  response: (model, i18n) => renderHeaderList(model, 'responseHeaders', i18n),
  filters: renderFilters,
};

/** @param {ViewModel} model @param {Translator} i18n */
export function renderApp(model, i18n) {
  const tab = model.editorTab;
  return html`
    <aside class="sidebar">${renderSidebar(model, i18n)}</aside>
    <main class="editor" data-color="${model.selected.profile.color}">
      ${renderEditorHeader(model, i18n)} ${renderBanners(model, i18n)}
      <section class="panel" data-key="panel-${tab}-${model.selected.profile.id}" role="tabpanel">
        ${EDITOR_PANELS[tab](model, i18n)}
      </section>
      ${renderFooter(model, i18n)}
    </main>
    ${Object.entries(SUGGESTION_LIST_IDS).map(
      ([listName, id]) =>
        html`<datalist id="${id}" data-key="${id}">
          ${HEADER_SUGGESTIONS[listName].map((name) => html`<option value="${name}"></option>`)}
        </datalist>`
    )}
  `;
}
