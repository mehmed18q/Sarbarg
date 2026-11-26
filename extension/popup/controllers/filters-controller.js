/**
 * The filters tab: URL patterns, domain lists (typed as chips), resource type and method choices,
 * and locking the profile to a tab.
 */
import { REQUEST_METHODS, RESOURCE_TYPES } from '../../core/constants.js';
import { patternHelp, tabPicker } from '../views/popover-content.js';
import { fieldSelector, rowOf } from './context.js';

/** @typedef {import('./context.js').ControllerContext} ControllerContext */

const CHOICE_VALUES = { resourceTypes: RESOURCE_TYPES, methods: REQUEST_METHODS };
/** Keys that finish a domain chip, besides leaving the field. */
const DOMAIN_SEPARATORS = new Set(['Enter', ',', ' ']);

export class FiltersController {
  #context;

  /** @param {ControllerContext} context */
  constructor(context) {
    this.#context = context;
  }

  handlers() {
    const { commands } = this.#context;
    return {
      click: {
        'url.add': () => this.#addUrlFilter(),
        'url.addSite': (button) => commands.addUrlFilter({ value: button.dataset.pattern }),
        'url.toggleRegex': (button) => this.#toggleRegex(rowOf(button).entryId),
        'url.remove': (button) => commands.removeUrlFilter(rowOf(button).entryId),
        'url.help': (button) => this.#showPatternHelp(button),
        'domain.remove': (button) => commands.removeDomain(button.dataset.list, button.dataset.value),
        'choice.toggle': (button) =>
          commands.toggleChoice(button.dataset.list, button.dataset.value, CHOICE_VALUES[button.dataset.list]),
        'choice.all': (button) => commands.chooseAll(button.dataset.list),
        'tab.pick': (button) => this.#pickTab(button),
        'tab.unlock': () => commands.unlockTab(),
      },
      input: {
        'url.value': (input) =>
          commands.updateUrlFilter(rowOf(input).entryId, { value: input.value }, { typing: true }),
      },
      change: {
        'url.enabled': (checkbox) => commands.updateUrlFilter(rowOf(checkbox).entryId, { enabled: checkbox.checked }),
      },
      keydown: { 'domain.entry': (input, event) => this.#onDomainKey(input, event) },
      focusout: { 'domain.entry': (input) => this.#commitDomain(input) },
    };
  }

  #addUrlFilter() {
    const id = this.#context.commands.addUrlFilter();
    if (id) this.#context.renderer.focusAfterRender(fieldSelector(id, 'url.value'));
  }

  #toggleRegex(filterId) {
    const { store, commands } = this.#context;
    const filter = store.selectedProfile.filters.urls.find((candidate) => candidate.id === filterId);
    if (filter) commands.updateUrlFilter(filterId, { regex: !filter.regex });
  }

  #showPatternHelp(button) {
    const { popover, i18n } = this.#context;
    popover.toggle(button, patternHelp(i18n()), { className: 'is-help' });
  }

  #onDomainKey(input, event) {
    if (DOMAIN_SEPARATORS.has(event.key)) {
      event.preventDefault();
      this.#commitDomain(input);
    } else if (event.key === 'Backspace' && input.value === '') {
      const domains = this.#context.store.selectedProfile.filters[input.dataset.list];
      if (domains.length) this.#context.commands.removeDomain(input.dataset.list, domains.at(-1));
    }
  }

  /** Turns the typed text into a chip, or marks the field invalid when it is not a domain. */
  #commitDomain(input) {
    const text = input.value.trim();
    if (!text) return;
    if (this.#context.commands.addDomain(input.dataset.list, text)) {
      input.value = '';
      input.removeAttribute('aria-invalid');
    } else {
      input.setAttribute('aria-invalid', 'true');
    }
  }

  async #pickTab(button) {
    const { tabs, popover, store, commands, i18n } = this.#context;
    const openTabs = await tabs.listTabs();
    const lockedId = store.selectedProfile.filters.tab?.id ?? null;
    popover.toggle(button, tabPicker(openTabs, lockedId, i18n()), {
      className: 'is-tabs',
      onSelect: (item) => {
        const tab = openTabs.find((candidate) => candidate.id === Number(item.dataset.value));
        if (tab) commands.lockToTab(tab);
      },
    });
  }
}
