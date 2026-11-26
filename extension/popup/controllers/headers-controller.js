/**
 * Header rows: adding (also from presets), editing, removing with undo, and keyboard flow:
 * Enter in a name moves to its value, Enter in a value starts a new row. Pasting lines of
 * "Name: value" fills one row per header.
 */
import { parseHeaderLines } from '../../core/headers.js';
import { HEADER_PRESETS } from '../state/header-catalog.js';
import { fieldSelector, rowOf } from './context.js';

/** @typedef {import('./context.js').ControllerContext} ControllerContext */

export class HeadersController {
  #context;

  /** @param {ControllerContext} context */
  constructor(context) {
    this.#context = context;
  }

  handlers() {
    return {
      click: {
        'header.add': (button) => this.#addRow(button.dataset.list),
        'header.preset': (button) => this.#addPreset(button.dataset.list, Number(button.dataset.preset)),
        'header.remove': (button) => this.#removeWithUndo(rowOf(button)),
      },
      input: {
        'header.name': (input) => this.#update(input, { name: input.value }, { typing: true }),
        'header.value': (input) => this.#update(input, { value: input.value }, { typing: true }),
      },
      change: {
        'header.enabled': (checkbox) => this.#update(checkbox, { enabled: checkbox.checked }),
        'header.op': (select) => this.#update(select, { op: select.value }),
      },
      keydown: {
        'header.name': (input, event) => this.#onNameKey(input, event),
        'header.value': (input, event) => this.#onValueKey(input, event),
      },
      paste: { 'header.name': (input, event) => this.#onPaste(input, event) },
    };
  }

  #update(element, changes, options) {
    const { listName, entryId } = rowOf(element);
    this.#context.commands.updateHeader(listName, entryId, changes, options);
  }

  #addRow(listName, fields = {}, after = null) {
    const id = this.#context.commands.addHeader(listName, fields, { after });
    if (id) this.#context.renderer.focusAfterRender(fieldSelector(id, 'header.name'));
    return id;
  }

  /** A preset's value is focused (with the caret at its end) so it can be completed right away. */
  #addPreset(listName, index) {
    const preset = HEADER_PRESETS[listName][index];
    const id = this.#context.commands.addHeader(listName, preset);
    if (!id) return;
    const field = preset.op === 'remove' ? 'header.name' : 'header.value';
    this.#context.renderer.focusAfterRender(fieldSelector(id, field));
  }

  #removeWithUndo({ listName, entryId }) {
    const { commands, toaster, i18n } = this.#context;
    const { t } = i18n();
    const undo = commands.removeHeader(listName, entryId);
    toaster.show(t('toast.headerDeleted'), { action: { label: t('toast.undo'), run: undo } });
  }

  #onNameKey(input, event) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    input.closest('[data-entry]').querySelector('[data-input="header.value"]:not(:disabled)')?.focus();
  }

  #onValueKey(input, event) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const { listName, entryId } = rowOf(input);
    this.#addRow(listName, {}, entryId);
  }

  /** Several "Name: value" lines become rows; anything else is pasted as usual. */
  #onPaste(input, event) {
    const headers = parseHeaderLines(event.clipboardData?.getData('text/plain') ?? '');
    if (headers.length === 0) return;
    event.preventDefault();

    const { commands, renderer, store } = this.#context;
    const { listName, entryId } = rowOf(input);
    const current = store.selectedProfile[listName].find((entry) => entry.id === entryId);
    const [first, ...rest] = headers;
    let lastId = entryId;
    if (current && !current.name.trim() && !current.value.trim()) {
      commands.updateHeader(listName, entryId, first);
    } else {
      lastId = commands.addHeader(listName, first, { after: lastId }) ?? lastId;
    }
    for (const header of rest) lastId = commands.addHeader(listName, header, { after: lastId }) ?? lastId;
    renderer.focusAfterRender(fieldSelector(lastId, 'header.value'));
  }
}
