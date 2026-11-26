/**
 * Popup entry point and composition root. The same page is the toolbar popup and, opened with
 * ?view=page, the full-page view in a tab (with &import it starts by offering an import).
 */
import { resolveLanguage, Translator } from '../i18n/translator.js';
import { extensionApi, isFirefox } from '../platform/browser.js';
import { StorageRepository } from '../platform/storage-repository.js';
import { TabService } from '../platform/tab-service.js';
import { PopupApp } from './popup-app.js';
import { PopupStore } from './state/popup-store.js';

const parameters = new URLSearchParams(location.search);
const surface = parameters.get('view') === 'page' ? 'page' : 'popup';
const browserLanguage = extensionApi.i18n.getUILanguage();
const firstProfileName = new Translator(resolveLanguage('auto', browserLanguage)).t('profile.defaultName', {
  count: 1,
});

const tabs = new TabService(extensionApi);
const [store, page, siteAccess] = await Promise.all([
  PopupStore.open(new StorageRepository(extensionApi.storage, 'popup'), { profileName: firstProfileName }),
  surface === 'popup' ? tabs.activePage() : null,
  tabs.hasSiteAccess(),
]);

new PopupApp({
  root: document.getElementById('app'),
  toastHost: document.getElementById('toasts'),
  store,
  tabs,
  browserLanguage,
  environment: {
    surface,
    page,
    siteAccess,
    importPrompt: parameters.has('import'),
    popupCanPickFiles: !isFirefox,
    version: extensionApi.runtime.getManifest().version,
  },
}).start();
