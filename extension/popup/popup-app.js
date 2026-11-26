/**
 * Puts the popup together: the translator and appearance follow the settings, every store change
 * re-renders, and each controller receives the services it needs through one context object.
 */
import { resolveLanguage, Translator } from '../i18n/translator.js';
import { AppController } from './controllers/app-controller.js';
import { EditorController } from './controllers/editor-controller.js';
import { FiltersController } from './controllers/filters-controller.js';
import { HeadersController } from './controllers/headers-controller.js';
import { SidebarController } from './controllers/sidebar-controller.js';
import { ProfileTransfer } from './services/profile-transfer.js';
import { Commands } from './state/commands.js';
import { buildViewModel } from './state/view-model.js';
import { Appearance } from './ui/appearance.js';
import { EventRouter } from './ui/event-router.js';
import { Popover } from './ui/popover.js';
import { Renderer } from './ui/renderer.js';
import { Toaster } from './ui/toaster.js';
import { renderApp } from './views/app-view.js';

const CONTROLLERS = [SidebarController, EditorController, HeadersController, FiltersController, AppController];

export class PopupApp {
  #root;
  #store;
  #environment;
  #browserLanguage;
  #translator = null;
  #renderer;
  #appearance;

  /**
   * @param {object} options
   * @param {HTMLElement} options.root
   * @param {HTMLElement} options.toastHost
   * @param {import('./state/popup-store.js').PopupStore} options.store
   * @param {import('../platform/tab-service.js').TabService} options.tabs
   * @param {import('./state/view-model.js').Environment} options.environment
   * @param {string} options.browserLanguage
   */
  constructor({ root, toastHost, store, tabs, environment, browserLanguage }) {
    this.#root = root;
    this.#store = store;
    this.#environment = environment;
    this.#browserLanguage = browserLanguage;
    this.#renderer = new Renderer(root, () => this.#render());
    this.#appearance = new Appearance(() => this.#renderer.schedule());

    const i18n = () => this.#currentTranslator();
    const toaster = new Toaster(toastHost, () => i18n().t('common.close'));
    const commands = new Commands(store, () => ({
      newProfile: (position) => i18n().t('profile.defaultName', { count: position }),
      copyOf: (name) => i18n().t('profile.copyName', { name: name.trim() || i18n().t('profile.untitled') }),
    }));

    /** @type {import('./controllers/context.js').ControllerContext} */
    const context = {
      store,
      commands,
      renderer: this.#renderer,
      popover: new Popover(),
      toaster,
      transfer: new ProfileTransfer({ store, commands, toaster, i18n }),
      tabs,
      i18n,
      viewModel: () => buildViewModel(store, this.#environment),
      environment: () => this.#environment,
      updateEnvironment: (changes) => {
        this.#environment = { ...this.#environment, ...changes };
        this.#renderer.schedule();
      },
    };
    const router = new EventRouter(root);
    for (const Controller of CONTROLLERS) router.register(new Controller(context));
  }

  start() {
    this.#store.subscribe(() => this.#renderer.schedule());
    // A popup can close at any moment; save what is being typed before it goes.
    window.addEventListener('pagehide', () => this.#store.flush());
    document.addEventListener('visibilitychange', () => document.hidden && this.#store.flush());
    this.#renderer.renderNow();
    this.#root.removeAttribute('aria-busy');
  }

  #render() {
    const translator = this.#currentTranslator();
    this.#appearance.apply(this.#store.state.settings, translator);
    return renderApp(buildViewModel(this.#store, this.#environment), translator);
  }

  /** A translator for the current language setting, recreated only when it changes. */
  #currentTranslator() {
    const language = resolveLanguage(this.#store.state.settings.language, this.#browserLanguage);
    if (this.#translator?.language !== language) this.#translator = new Translator(language);
    return this.#translator;
  }
}
