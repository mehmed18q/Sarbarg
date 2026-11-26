/**
 * Import and export of profiles as JSON files, with the outcome reported in a toast.
 */
import { exportProfiles } from '../../core/transfer/sarbarg-format.js';
import { ImportError, importProfiles } from '../../core/transfer/importer.js';
import { downloadJson, fileNamePart, pickJsonFile } from './json-files.js';

export class ProfileTransfer {
  #store;
  #commands;
  #toaster;
  #i18n;

  /**
   * @param {object} dependencies
   * @param {import('../state/popup-store.js').PopupStore} dependencies.store
   * @param {import('../state/commands.js').Commands} dependencies.commands
   * @param {import('../ui/toaster.js').Toaster} dependencies.toaster
   * @param {() => import('../../i18n/translator.js').Translator} dependencies.i18n
   */
  constructor({ store, commands, toaster, i18n }) {
    this.#store = store;
    this.#commands = commands;
    this.#toaster = toaster;
    this.#i18n = i18n;
  }

  exportAll() {
    const { profiles } = this.#store.state;
    downloadJson('sarbarg-profiles.json', exportProfiles(profiles));
    this.#toaster.show(this.#i18n().t('toast.exported', { count: profiles.length }), { tone: 'success' });
  }

  exportProfile(profile) {
    const { t } = this.#i18n();
    downloadJson(`sarbarg-${fileNamePart(profile.name, 'profile')}.json`, exportProfiles([profile]));
    this.#toaster.show(t('toast.exported', { count: 1 }), { tone: 'success' });
  }

  /** Lets the user choose a Sarbarg or ModHeader export and adds its profiles, stopped. */
  async importFromFile() {
    const { t } = this.#i18n();
    try {
      const data = await pickJsonFile();
      if (data === null) return;
      const result = importProfiles(data);
      this.#nameUntitled(result.profiles);
      const added = this.#commands.addImportedProfiles(result.profiles);
      const message = t('toast.imported', { count: added });
      const note = result.skipped ? ` ${t('toast.importSkipped')}` : '';
      this.#toaster.show(message + note, { tone: 'success', duration: 7000 });
    } catch (error) {
      const reason = error instanceof ImportError ? `toast.import.${error.reason}` : 'toast.import.unreadable';
      this.#toaster.show(t(reason), { tone: 'error', duration: 7000 });
    }
  }

  #nameUntitled(profiles) {
    const { t } = this.#i18n();
    profiles.forEach((profile, index) => {
      if (!profile.name.trim()) profile.name = t('profile.importedName', { count: index + 1 });
    });
  }
}
