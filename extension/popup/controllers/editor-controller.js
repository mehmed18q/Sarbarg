/**
 * The top of the editor: renaming, recoloring and the profile menu (duplicate, move, export,
 * delete), plus switching between the editor tabs.
 */
import { EDITOR_TABS } from '../state/popup-store.js';
import { colorPicker, profileMenu } from '../views/popover-content.js';

/** @typedef {import('./context.js').ControllerContext} ControllerContext */

export class EditorController {
  #context;

  /** @param {ControllerContext} context */
  constructor(context) {
    this.#context = context;
  }

  handlers() {
    const { commands } = this.#context;
    return {
      input: { 'profile.rename': (input) => commands.renameProfile(input.value) },
      click: {
        'profile.pickColor': (button) => this.#openColorPicker(button),
        'profile.menu': (button) => this.#openMenu(button),
        'editor.showTab': (tab) => commands.showEditorTab(tab.dataset.tab),
      },
      keydown: { 'editor.tabs': (tabList, event) => this.#onTabKey(event) },
    };
  }

  #openColorPicker(button) {
    const { popover, store, commands, i18n } = this.#context;
    popover.toggle(button, colorPicker(store.selectedProfile.color, i18n()), {
      className: 'is-colors',
      label: i18n().t('profile.color'),
      onSelect: (swatch) => commands.setProfileColor(swatch.dataset.value),
    });
  }

  #openMenu(button) {
    const { popover, viewModel, i18n } = this.#context;
    popover.toggle(button, profileMenu(viewModel(), i18n()), {
      onSelect: (item) => this.#runMenuAction(item.dataset.value),
    });
  }

  #runMenuAction(action) {
    const { store, commands, renderer, transfer } = this.#context;
    const profile = store.selectedProfile;
    const index = store.state.profiles.indexOf(profile);
    const actions = {
      rename: () => renderer.focusAfterRender('[data-input="profile.rename"]', { select: true }),
      duplicate: () => commands.duplicateProfile(profile.id),
      moveUp: () => commands.moveProfile(profile.id, index - 1),
      moveDown: () => commands.moveProfile(profile.id, index + 1),
      export: () => transfer.exportProfile(profile),
      delete: () => this.#deleteWithUndo(profile),
    };
    actions[action]?.();
  }

  #deleteWithUndo(profile) {
    const { commands, toaster, i18n } = this.#context;
    const { t } = i18n();
    const undo = commands.deleteProfile(profile.id);
    toaster.show(t('toast.profileDeleted', { name: profile.name.trim() || t('profile.untitled') }), {
      action: { label: t('toast.undo'), run: undo },
    });
  }

  /** Arrow keys move between tabs, following the reading direction. */
  #onTabKey(event) {
    const forward = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const backward = document.documentElement.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    const step = { [forward]: 1, [backward]: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const { store, commands, renderer } = this.#context;
    const next = EDITOR_TABS[(EDITOR_TABS.indexOf(store.view.tab) + step + EDITOR_TABS.length) % EDITOR_TABS.length];
    commands.showEditorTab(next);
    renderer.focusAfterRender(`[role="tab"][data-tab="${next}"]`);
  }
}
