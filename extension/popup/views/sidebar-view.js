/**
 * The sidebar: brand, the profile list (in priority order, with a run switch each) and the
 * app-wide tools at the bottom.
 */
import { html } from '../ui/html.js';
import { icon, logo } from '../ui/icons.js';

/**
 * @typedef {import('../state/view-model.js').ViewModel} ViewModel
 * @typedef {import('../state/view-model.js').ProfileSummary} ProfileSummary
 * @typedef {import('../../i18n/translator.js').Translator} Translator
 */

const THEME_ICONS = { system: 'monitor', light: 'sun', dark: 'moon' };

/** @param {ViewModel} model @param {Translator} i18n */
export function renderSidebar(model, i18n) {
  const { t } = i18n;
  return html`
    <header class="brand">
      ${logo()}
      <div class="brand-text">
        <strong>${t('app.name')}</strong>
        <span>${brandSummary(model, i18n)}</span>
      </div>
    </header>

    <div class="section-title">
      <span>${t('sidebar.profiles')}</span>
      <button
        class="icon-button is-small"
        type="button"
        data-action="profile.add"
        title="${t('sidebar.newProfile')}"
        aria-label="${t('sidebar.newProfile')}"
      >
        ${icon('plus')}
      </button>
    </div>

    <ol class="profile-list" aria-label="${t('sidebar.profiles')}">
      ${model.profiles.map((summary) => renderProfileItem(summary, model, i18n))}
    </ol>

    ${renderTools(model, i18n)}
  `;
}

function brandSummary(model, { t }) {
  if (model.paused) return t('sidebar.paused');
  return t('sidebar.running', { running: model.runningCount, total: model.profiles.length });
}

/** @param {ProfileSummary} summary */
function renderProfileItem(summary, model, i18n) {
  const { t } = i18n;
  const { profile, health, problems } = summary;
  const name = profile.name.trim() || t('profile.untitled');
  const isSelected = summary === model.selected;
  const runLabel = t(profile.running ? 'profile.stopNamed' : 'profile.runNamed', { name });

  return html`
    <li
      class="profile-item"
      data-key="${profile.id}"
      data-id="${profile.id}"
      data-color="${profile.color}"
      data-health="${health}"
      data-action="profile.select"
      data-keydown="profile.item"
      data-drag="profile"
      draggable="true"
      tabindex="0"
      aria-current="${isSelected}"
    >
      <span class="profile-dot" aria-hidden="true"></span>
      <span class="profile-text">
        <span class="profile-name">${name}</span>
        <span class="profile-meta">${profileMeta(summary, i18n)}</span>
      </span>
      ${problems ? html`<span class="profile-alert" title="${t('health.warning', { count: problems })}">${icon('alert')}</span>` : ''}
      <button
        class="switch"
        type="button"
        role="switch"
        aria-checked="${profile.running}"
        data-action="profile.toggleRunning"
        data-id="${profile.id}"
        title="${runLabel}"
        aria-label="${runLabel}"
      >
        <span class="switch-knob"></span>
      </button>
    </li>
  `;
}

/** Compact counts: ↗ request headers, ↙ response headers, filters. */
function profileMeta({ counts }, { t, number }) {
  const parts = [
    ['request', counts.request, 'profile.meta.request'],
    ['response', counts.response, 'profile.meta.response'],
    ['filter', counts.filters, 'profile.meta.filters'],
  ].filter(([, count]) => count > 0);
  if (parts.length === 0) return t('profile.meta.empty');
  return parts.map(
    ([iconName, count, label]) =>
      html`<span class="meta-count" title="${t(label, { count })}">${icon(iconName)}${number(count)}</span>`
  );
}

function renderTools(model, { t }) {
  const { theme } = model.settings;
  return html`
    <footer class="sidebar-footer">
      <button class="pause-button" type="button" data-action="app.togglePause" aria-pressed="${model.paused}">
        ${icon(model.paused ? 'play' : 'pause')}
        <span>${t(model.paused ? 'sidebar.resumeAll' : 'sidebar.pauseAll')}</span>
      </button>
      <div class="tool-row">
        <button
          class="icon-button"
          type="button"
          data-action="app.cycleTheme"
          title="${t('sidebar.theme', { name: t(`theme.${theme}`) })}"
          aria-label="${t('sidebar.theme', { name: t(`theme.${theme}`) })}"
        >
          ${icon(THEME_ICONS[theme])}
        </button>
        <button
          class="icon-button"
          type="button"
          data-action="app.language"
          aria-haspopup="menu"
          title="${t('sidebar.language')}"
          aria-label="${t('sidebar.language')}"
        >
          ${icon('languages')}
        </button>
        <button
          class="icon-button"
          type="button"
          data-action="app.import"
          title="${t('sidebar.import')}"
          aria-label="${t('sidebar.import')}"
        >
          ${icon('upload')}
        </button>
        <button
          class="icon-button"
          type="button"
          data-action="app.exportAll"
          title="${t('sidebar.export')}"
          aria-label="${t('sidebar.export')}"
        >
          ${icon('download')}
        </button>
        ${
          model.surface === 'popup'
            ? html`<button
                class="icon-button"
                type="button"
                data-action="app.openPage"
                title="${t('sidebar.openPage')}"
                aria-label="${t('sidebar.openPage')}"
              >
                ${icon('expand')}
              </button>`
            : ''
        }
      </div>
    </footer>
  `;
}
