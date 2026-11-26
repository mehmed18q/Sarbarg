/**
 * Background entry point and composition root: creates the services, hands each its
 * dependencies and connects them to browser events. Listeners are registered synchronously at
 * start-up, so the browser can wake the worker for them.
 */
import { resolveLanguage, Translator } from '../i18n/translator.js';
import { extensionApi } from '../platform/browser.js';
import { RegexSupport, RuleStore } from '../platform/rule-store.js';
import { StorageRepository } from '../platform/storage-repository.js';
import { RuleSynchronizer } from './rule-synchronizer.js';
import { TabLockKeeper } from './tab-lock-keeper.js';
import { ToolbarButton } from './toolbar-button.js';

const { declarativeNetRequest, runtime, storage, tabs, action, i18n } = extensionApi;

const translatorFor = (languageSetting) => new Translator(resolveLanguage(languageSetting, i18n.getUILanguage()));

const repository = new StorageRepository(storage, 'background');
const toolbarButton = new ToolbarButton(action, translatorFor);
const synchronizer = new RuleSynchronizer({
  repository,
  ruleStores: {
    dynamic: new RuleStore(declarativeNetRequest, 'dynamic'),
    session: new RuleStore(declarativeNetRequest, 'session'),
  },
  regexSupport: new RegexSupport(declarativeNetRequest),
  onSynced: (state, status) => toolbarButton.show(state, status),
});
const tabLocks = new TabLockKeeper({ repository, onLocksChanged: () => synchronizer.request() });

runtime.onInstalled.addListener(() => synchronizer.request());
runtime.onStartup.addListener(() => tabLocks.releaseAll());
tabs.onRemoved.addListener((tabId) => tabLocks.release(tabId));
repository.watch((topic) => {
  if (topic === 'state') synchronizer.request();
});

// Every wake-up re-checks the rules: cheap, and it repairs them after the extension was disabled.
synchronizer.request();
