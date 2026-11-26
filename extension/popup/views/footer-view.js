/**
 * The credit line under the editor: the project's repository (GitHub mark) and its developer.
 * The line itself always reads left to right, like the names and links in it.
 */
import { PROJECT_INFO } from '../state/project-info.js';
import { html } from '../ui/html.js';
import { githubMark } from '../ui/icons.js';

/** @param {import('../../i18n/translator.js').Translator} i18n */
export function renderFooter({ t }) {
  const { author, authorUrl, repositoryUrl, copyrightYear } = PROJECT_INFO;
  const repository = externalLink(repositoryUrl, githubMark(), t('footer.repository'));
  const developer = externalLink(authorUrl, author);
  const credit = html`© ${copyrightYear} · ${t('footer.developedBy')} ${developer}`;
  return html`<footer class="credit-bar">
    <span class="credit" dir="ltr">${repository}<span>${credit}</span></span>
  </footer>`;
}

/** A link that opens in a new tab; `label` names it when its content is only an icon. */
function externalLink(url, content, label = '') {
  const naming = label ? html`title="${label}" aria-label="${label}"` : '';
  return html`<a href="${url}" target="_blank" rel="noopener noreferrer" ${naming}>${content}</a>`;
}
