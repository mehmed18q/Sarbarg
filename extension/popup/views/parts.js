/**
 * Small view parts shared by several views.
 */
import { isNotice } from '../../core/issues.js';
import { html } from '../ui/html.js';
import { icon } from '../ui/icons.js';

/** @typedef {import('../../i18n/translator.js').Translator} Translator */

/**
 * A styled checkbox. `change` names the handler (see event-router.js).
 * @param {{ change: string, checked: boolean, label: string }} options
 */
export function checkbox({ change, checked, label }) {
  return html`<label class="checkbox" title="${label}">
    <input type="checkbox" data-change="${change}" ${checked ? 'checked' : ''} aria-label="${label}" />
    <span class="checkbox-box">${icon('check')}</span>
  </label>`;
}

/**
 * The line under a header or URL row explaining what is wrong with it.
 * @param {import('../../core/types.js').Issue | undefined} issue
 * @param {Translator} i18n
 */
export function issueNote(issue, { t }) {
  if (!issue) return '';
  const notice = isNotice(issue);
  return html`<p class="issue-note ${notice ? 'is-notice' : 'is-problem'}">
    ${icon(notice ? 'info' : 'alert')}
    <span>${t(`issue.${issue.code}`, { detail: issue.detail ?? '' })}</span>
  </p>`;
}

/** "problem" or "notice" for a row's data-tone attribute, '' when the row is fine. */
export function issueTone(issue) {
  if (!issue) return '';
  return isNotice(issue) ? 'notice' : 'problem';
}

/**
 * @param {import('../state/view-model.js').ProfileSummary} summary
 * @param {Translator} i18n
 */
export function healthPill(summary, { t }) {
  const { health, problems } = summary;
  return html`<span class="health-pill" data-health="${health}" title="${t(`health.${health}.hint`)}">
    <span class="health-dot"></span>${t(`health.${health}`, { count: problems })}
  </span>`;
}
