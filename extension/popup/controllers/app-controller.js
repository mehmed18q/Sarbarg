/**
 * App-wide actions from the sidebar tools and banners: pause, theme, language, import, export,
 * the full-page view and the website access permission.
 */
import { languageMenu } from '../views/popover-content.js';

/** @typedef {import('./context.js').ControllerContext} ControllerContext */

const PAGE_VIEW = 'popup/popup.html?view=page';

export class AppController {
  #context;

  /** @param {ControllerContext} context */
  constructor(context) {
    this.#context = context;
  }

  handlers() {
    const { commands, transfer, updateEnvironment } = this.#context;
    return {
      click: {
        'app.togglePause': () => commands.togglePaused(),
        'app.cycleTheme': () => commands.cycleTheme(),
        'app.language': (button) => this.#chooseLanguage(button),
        'app.import': () => this.#import(),
        'app.dismissImport': () => updateEnvironment({ importPrompt: false }),
        'app.exportAll': () => transfer.exportAll(),
        'app.openPage': () => this.#openPageView(PAGE_VIEW),
        'app.grantSiteAccess': () => this.#grantSiteAccess(),
      },
    };
  }

  #chooseLanguage(button) {
    const { popover, store, commands, i18n } = this.#context;
    popover.toggle(button, languageMenu(store.state.settings.language, i18n()), {
      label: i18n().t('sidebar.language'),
      onSelect: (item) => commands.setLanguage(item.dataset.value),
    });
  }

  /**
   * Firefox closes the popup as soon as a file chooser opens, so there the import continues in
   * the full-page view.
   */
  #import() {
    const { environment, transfer, updateEnvironment } = this.#context;
    if (environment().surface === 'popup' && !environment().popupCanPickFiles) {
      this.#openPageView(`${PAGE_VIEW}&import`);
      return;
    }
    updateEnvironment({ importPrompt: false });
    transfer.importFromFile();
  }

  async #openPageView(path) {
    await this.#context.tabs.openPage(path);
    window.close();
  }

  async #grantSiteAccess() {
    const { tabs, updateEnvironment } = this.#context;
    updateEnvironment({ siteAccess: await tabs.requestSiteAccess() });
  }
}
