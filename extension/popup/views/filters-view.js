/**
 * The filters tab: one card per kind of filter. Cards are listed in SECTIONS, so a new kind of
 * filter is a new entry there (plus its commands), without touching the others.
 */
import { REQUEST_METHODS, RESOURCE_TYPES } from '../../core/constants.js';
import { compileUrlFilter } from '../../core/url-pattern.js';
import { html } from '../ui/html.js';
import { icon } from '../ui/icons.js';
import { checkbox, issueNote, issueTone } from './parts.js';

/**
 * @typedef {import('../state/view-model.js').ViewModel} ViewModel
 * @typedef {import('../../i18n/translator.js').Translator} Translator
 * @typedef {(model: ViewModel, i18n: Translator) => import('../ui/html.js').SafeHtml} SectionRenderer
 */

/** @type {SectionRenderer[]} */
const SECTIONS = [
  renderUrlSection,
  domainSection({
    listName: 'excludeDomains',
    iconName: 'ban',
    title: 'filters.exclude.title',
    hint: 'filters.exclude.hint',
  }),
  domainSection({
    listName: 'initiatorDomains',
    iconName: 'window',
    title: 'filters.initiators.title',
    hint: 'filters.initiators.hint',
  }),
  choiceSection({
    listName: 'resourceTypes',
    values: RESOURCE_TYPES,
    iconName: 'layers',
    title: 'filters.types.title',
    hint: 'filters.types.hint',
    allLabel: 'filters.types.all',
    label: (type, t) => t(`resourceType.${type}`),
  }),
  choiceSection({
    listName: 'methods',
    values: REQUEST_METHODS,
    iconName: 'zap',
    title: 'filters.methods.title',
    hint: 'filters.methods.hint',
    allLabel: 'filters.methods.all',
    label: (method, t) => (method === 'other' ? t('filters.methods.other') : method.toUpperCase()),
  }),
  renderTabSection,
];

/** @type {SectionRenderer} */
export function renderFilters(model, i18n) {
  return html`<div class="filters">${SECTIONS.map((render) => render(model, i18n))}</div>`;
}

function card({ key, iconName, title, hint, body, footer = '' }) {
  return html`<section class="card" data-key="${key}">
    <header class="card-head">
      <span class="card-icon">${icon(iconName)}</span>
      <div class="card-titles">
        <h3>${title}</h3>
        <p>${hint}</p>
      </div>
    </header>
    <div class="card-body">${body}</div>
    ${footer ? html`<div class="card-foot">${footer}</div>` : ''}
  </section>`;
}

// URL patterns -------------------------------------------------------------------------------

/** @type {SectionRenderer} */
function renderUrlSection(model, i18n) {
  const { t } = i18n;
  const { profile, issues } = model.selected;
  const { urls } = profile.filters;
  const canAddSite = model.sitePattern && !urls.some((filter) => filter.value.trim() === model.sitePattern);

  const body = urls.length
    ? urls.map((filter) => renderUrlRow(filter, issues.entries[filter.id], i18n))
    : html`<p class="card-empty">${t('filters.urls.none')}</p>`;
  const footer = html`
    <button class="button is-small is-ghost" type="button" data-action="url.add">
      ${icon('plus')}<span>${t('filters.urls.add')}</span>
    </button>
    ${
      canAddSite
        ? html`<button
            class="button is-small is-ghost"
            type="button"
            data-action="url.addSite"
            data-pattern="${model.sitePattern}"
          >
            ${icon('globe')}<span>${t('filters.urls.addSite')}</span><code>${model.sitePattern}</code>
          </button>`
        : ''
    }
    <button class="button is-small is-ghost is-end" type="button" data-action="url.help" aria-haspopup="dialog">
      ${icon('help')}<span>${t('filters.urls.help')}</span>
    </button>
  `;
  return card({
    key: 'urls',
    iconName: 'link',
    title: t('filters.urls.title'),
    hint: t('filters.urls.hint'),
    body,
    footer,
  });
}

function renderUrlRow(filter, issue, i18n) {
  const { t } = i18n;
  const compiled = filter.value.trim() ? compileUrlFilter(filter) : null;
  const matchedBy = compiled && 'regex' in compiled ? t('filters.urls.compiled', { regex: compiled.regex }) : '';
  const regexLabel = t('filters.urls.regex');
  return html`
    <div
      class="entry-row url-row"
      data-key="${filter.id}"
      data-entry="${filter.id}"
      data-list="urls"
      data-enabled="${filter.enabled}"
      data-tone="${issueTone(issue)}"
    >
      ${checkbox({ change: 'url.enabled', checked: filter.enabled, label: t('filters.urls.enabled') })}
      <input
        class="field is-mono"
        type="text"
        data-input="url.value"
        value="${filter.value}"
        placeholder="${t(filter.regex ? 'filters.urls.regexPlaceholder' : 'filters.urls.placeholder')}"
        title="${matchedBy}"
        dir="ltr"
        spellcheck="false"
        autocomplete="off"
        aria-label="${t('filters.urls.title')}"
      />
      <button
        class="regex-toggle"
        type="button"
        data-action="url.toggleRegex"
        aria-pressed="${filter.regex}"
        title="${regexLabel}"
        aria-label="${regexLabel}"
      >
        .*
      </button>
      <button
        class="icon-button is-subtle is-danger"
        type="button"
        data-action="url.remove"
        title="${t('filters.urls.remove')}"
        aria-label="${t('filters.urls.remove')}"
      >
        ${icon('trash')}
      </button>
      ${issueNote(issue, i18n)}
    </div>
  `;
}

// Domain lists -------------------------------------------------------------------------------

function domainSection({ listName, iconName, title, hint }) {
  return (model, { t }) => {
    const domains = model.selected.profile.filters[listName];
    const body = html`<div class="chip-field" data-list="${listName}">
      ${domains.map(
        (domain) =>
          html`<span class="chip" data-key="${domain}">
            <span>${domain}</span>
            <button
              class="chip-remove"
              type="button"
              data-action="domain.remove"
              data-list="${listName}"
              data-value="${domain}"
              title="${t('filters.domains.remove', { domain })}"
              aria-label="${t('filters.domains.remove', { domain })}"
            >
              ${icon('x')}
            </button>
          </span>`
      )}
      <input
        class="chip-input"
        type="text"
        data-keydown="domain.entry"
        data-blur="domain.entry"
        data-list="${listName}"
        placeholder="${t(domains.length ? 'filters.domains.more' : 'filters.domains.placeholder')}"
        dir="ltr"
        spellcheck="false"
        autocomplete="off"
        aria-label="${t(title)}"
      />
    </div>`;
    return card({ key: listName, iconName, title: t(title), hint: t(hint), body });
  };
}

// Choices (resource types, methods) ------------------------------------------------------------

function choiceSection({ listName, values, iconName, title, hint, allLabel, label }) {
  return (model, { t }) => {
    const chosen = new Set(model.selected.profile.filters[listName]);
    const all = chosen.size === 0;
    const body = html`<div class="choice-group" role="group" aria-label="${t(title)}">
      <button
        class="choice is-all"
        type="button"
        data-action="choice.all"
        data-list="${listName}"
        aria-pressed="${all}"
      >
        ${t(allLabel)}
      </button>
      ${values.map(
        (value) =>
          html`<button
            class="choice"
            type="button"
            data-action="choice.toggle"
            data-list="${listName}"
            data-value="${value}"
            aria-pressed="${chosen.has(value)}"
          >
            ${label(value, t)}
          </button>`
      )}
    </div>`;
    return card({ key: listName, iconName, title: t(title), hint: t(hint), body });
  };
}

// Tab lock ------------------------------------------------------------------------------------

/** @type {SectionRenderer} */
function renderTabSection(model, i18n) {
  const { t } = i18n;
  const lock = model.selected.profile.filters.tab;
  const body = lock
    ? html`<div class="tab-lock" data-closed="${lock.closed}">
        <span class="tab-lock-icon">${icon(lock.closed ? 'alert' : 'lock')}</span>
        <span class="tab-lock-text">
          <strong>${lock.title || hostOf(lock.url) || t('filters.tab.untitled')}</strong>
          <span>${lock.closed ? t('filters.tab.closed') : hostOf(lock.url)}</span>
        </span>
        <button class="button is-small" type="button" data-action="tab.pick" aria-haspopup="menu">
          ${t('filters.tab.change')}
        </button>
        <button class="button is-small" type="button" data-action="tab.unlock">
          ${icon('unlock')}<span>${t('filters.tab.unlock')}</span>
        </button>
      </div>`
    : html`<div class="tab-lock is-unlocked">
        <span class="card-empty">${t('filters.tab.none')}</span>
        <button class="button is-small" type="button" data-action="tab.pick" aria-haspopup="menu">
          ${icon('lock')}<span>${t('filters.tab.lock')}</span>
        </button>
      </div>`;
  return card({ key: 'tab', iconName: 'window', title: t('filters.tab.title'), hint: t('filters.tab.hint'), body });
}

function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
}
