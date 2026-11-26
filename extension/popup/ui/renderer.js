/**
 * Re-renders the interface from scratch whenever the store changes, at most once per task, and
 * patches the result into the page (see dom-patch.js), so a render never disturbs the user.
 */
import { patchChildren } from './dom-patch.js';

export class Renderer {
  #root;
  #render;
  #scheduled = false;
  #afterRender = [];

  /**
   * @param {HTMLElement} root
   * @param {() => import('./html.js').SafeHtml} render  Produces the whole interface.
   */
  constructor(root, render) {
    this.#root = root;
    this.#render = render;
  }

  schedule() {
    if (this.#scheduled) return;
    this.#scheduled = true;
    queueMicrotask(() => this.renderNow());
  }

  renderNow() {
    this.#scheduled = false;
    patchChildren(this.#root, this.#render());
    for (const task of this.#afterRender.splice(0)) task();
  }

  /** Runs `task` once the next render is in the page, e.g. to focus a field that it adds. */
  afterRender(task) {
    this.#afterRender.push(task);
    this.schedule();
  }

  /** Focuses (and optionally selects the text of) the first element matching `selector`. */
  focusAfterRender(selector, { select = false } = {}) {
    this.afterRender(() => {
      const element = this.#root.querySelector(selector);
      element?.focus();
      if (select) element?.select?.();
    });
  }
}
