/**
 * What every controller may use. Controllers receive this object and take only what they need,
 * so they depend on services, never on how the app builds them.
 *
 * @typedef {object} ControllerContext
 * @property {import('../state/popup-store.js').PopupStore} store
 * @property {import('../state/commands.js').Commands} commands
 * @property {import('../ui/renderer.js').Renderer} renderer
 * @property {import('../ui/popover.js').Popover} popover
 * @property {import('../ui/toaster.js').Toaster} toaster
 * @property {import('../services/profile-transfer.js').ProfileTransfer} transfer
 * @property {import('../../platform/tab-service.js').TabService} tabs
 * @property {() => import('../../i18n/translator.js').Translator} i18n
 * @property {() => import('../state/view-model.js').ViewModel} viewModel
 * @property {() => import('../state/view-model.js').Environment} environment
 * @property {(changes: Partial<import('../state/view-model.js').Environment>) => void} updateEnvironment
 */

/** The row (header or URL filter) an element belongs to. */
export function rowOf(element) {
  const row = element.closest('[data-entry]');
  return { row, listName: row.dataset.list, entryId: row.dataset.entry };
}

/** The selector of a field in a row, for focusing it after a render. */
export function fieldSelector(entryId, field) {
  return `[data-entry="${CSS.escape(entryId)}"] [data-input="${field}"]`;
}
