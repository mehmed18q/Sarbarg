/**
 * Notices across the top of the editor: app-wide conditions (BANNERS) with an action each, and
 * problems of the selected profile as a whole (such as "applies nowhere").
 */
import { ISSUE, isNotice } from '../../core/issues.js';
import { html } from '../ui/html.js';
import { icon } from '../ui/icons.js';

/**
 * @typedef {import('../state/view-model.js').ViewModel} ViewModel
 * @typedef {import('../../i18n/translator.js').Translator} Translator
 */

/**
 * Each banner shows while `when(model)` holds; adding a banner means adding an entry.
 * @type {{ id: string, when: (model: ViewModel) => boolean, tone: string, icon: string,
 *   message: string, action: string, actionLabel: string, dismiss?: string }[]}
 */
const BANNERS = [
  {
    id: 'site-access',
    when: (model) => !model.siteAccess,
    tone: 'is-problem',
    icon: 'lock',
    message: 'banner.siteAccess',
    action: 'app.grantSiteAccess',
    actionLabel: 'banner.grantSiteAccess',
  },
  {
    id: 'paused',
    when: (model) => model.paused,
    tone: 'is-warning',
    icon: 'pause',
    message: 'banner.paused',
    action: 'app.togglePause',
    actionLabel: 'banner.resume',
  },
  {
    id: 'import',
    when: (model) => model.importPrompt,
    tone: 'is-info',
    icon: 'upload',
    message: 'banner.import',
    action: 'app.import',
    actionLabel: 'banner.chooseFile',
    dismiss: 'app.dismissImport',
  },
];

/** @param {ViewModel} model @param {Translator} i18n */
export function renderBanners(model, i18n) {
  return [
    BANNERS.filter((banner) => banner.when(model)).map((banner) => renderBanner(banner, i18n)),
    profileNotices(model).map((issue) => renderProfileNotice(issue, i18n)),
  ];
}

function renderBanner(banner, { t }) {
  return html`<div class="banner ${banner.tone}" data-key="banner-${banner.id}" role="status">
    ${icon(banner.icon)}
    <span class="banner-text">${t(banner.message)}</span>
    <button class="button is-small" type="button" data-action="${banner.action}">${t(banner.actionLabel)}</button>
    ${
      banner.dismiss
        ? html`<button
            class="icon-button is-small"
            type="button"
            data-action="${banner.dismiss}"
            aria-label="${t('common.close')}"
            title="${t('common.close')}"
          >
            ${icon('x')}
          </button>`
        : ''
    }
  </div>`;
}

/**
 * Issues of the selected profile as a whole, while it runs. "Nothing to apply" is left to the
 * empty state when the profile has no header rows at all.
 */
function profileNotices({ selected, paused }) {
  const { profile, issues } = selected;
  if (!profile.running || paused) return [];
  const hasRows = profile.requestHeaders.length + profile.responseHeaders.length > 0;
  return issues.profile.filter((issue) => issue.code !== ISSUE.nothingToApply || hasRows);
}

function renderProfileNotice(issue, { t }) {
  const notice = isNotice(issue);
  return html`<div class="banner ${notice ? 'is-info' : 'is-problem'}" data-key="notice-${issue.code}" role="status">
    ${icon(notice ? 'info' : 'alert')}
    <span class="banner-text">${t(`issue.${issue.code}`, { detail: issue.detail ?? '' })}</span>
  </div>`;
}
