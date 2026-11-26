/**
 * Short messages at the bottom of the window, optionally with one action such as Undo.
 */
import { html } from './html.js';
import { icon } from './icons.js';

const MAX_VISIBLE = 3;
const ICON_BY_TONE = { info: 'info', success: 'check', error: 'alert' };

export class Toaster {
  #host;
  #closeLabel;

  /**
   * @param {HTMLElement} host  An aria-live region.
   * @param {() => string} closeLabel
   */
  constructor(host, closeLabel) {
    this.#host = host;
    this.#closeLabel = closeLabel;
  }

  /**
   * @param {string} message
   * @param {{ tone?: 'info' | 'success' | 'error', action?: { label: string, run: () => void }, duration?: number }} [options]
   */
  show(message, { tone = 'info', action, duration = 5000 } = {}) {
    const toast = document.createElement('div');
    toast.className = `toast toast-${tone}`;
    toast.innerHTML = String(html`
      ${icon(ICON_BY_TONE[tone])}
      <span class="toast-message">${message}</span>
      ${action ? html`<button class="toast-action" type="button">${action.label}</button>` : ''}
      <button class="toast-close" type="button" aria-label="${this.#closeLabel()}">${icon('x')}</button>
    `);

    const dismiss = () => {
      clearTimeout(timer);
      toast.classList.remove('is-visible');
      toast.addEventListener('transitionend', () => toast.remove(), { once: true });
      setTimeout(() => toast.remove(), 400);
    };
    const timer = setTimeout(dismiss, duration);
    toast.querySelector('.toast-close').addEventListener('click', dismiss);
    toast.querySelector('.toast-action')?.addEventListener('click', () => {
      dismiss();
      action.run();
    });

    this.#host.append(toast);
    while (this.#host.children.length > MAX_VISIBLE) this.#host.firstElementChild.remove();
    requestAnimationFrame(() => toast.classList.add('is-visible'));
  }
}
