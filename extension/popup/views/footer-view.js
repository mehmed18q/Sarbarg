/**
 * The credit line under the editor: the project's repository (GitHub mark), the version (linking
 * to the changelog) and the developer. The line always reads left to right, like the names,
 * links and version number in it.
 */
import { PROJECT_INFO } from '../state/project-info.js';
import { html } from '../ui/html.js';
import { githubMark } from '../ui/icons.js';

/**
 * @param {import('../state/view-model.js').ViewModel} model
 * @param {import('../../i18n/translator.js').Translator} i18n
 */
export function renderFooter({ version }, { t }) {
  const { author, authorUrl, repositoryUrl, changelogUrl, copyrightYear } = PROJECT_INFO;
  const repository = externalLink(repositoryUrl, githubMark(), { label: t('footer.repository') });
  const release = externalLink(changelogUrl, `v${version}`, { tooltip: t('footer.changelog') });
  const developer = externalLink(authorUrl, author);
  const credit = html`${release} · © ${copyrightYear} · ${t('footer.developedBy')} ${developer}`;
  return html`<footer class="credit-bar">
    <span class="credit" dir="ltr">${repository}<span>${credit}</span></span>
  </footer>`;
}

/**
 * A link that opens in a new tab. `label` names it when its content is only an icon; `tooltip`
 * explains a link whose text already names it.
 */
function externalLink(url, content, { label = '', tooltip = label } = {}) {
  const naming = html`${tooltip && html`title="${tooltip}"`} ${label && html`aria-label="${label}"`}`;
  return html`<a href="${url}" target="_blank" rel="noopener noreferrer" ${naming}>${content}</a>`;
}
