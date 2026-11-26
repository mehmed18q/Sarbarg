/**
 * A floating panel anchored to a button: menus, the color picker, the tab picker, help. Only one
 * is open at a time. It closes on Escape, on a click outside, or when an item is chosen; arrow
 * keys move between items. Items are elements with a data-item attribute.
 */

const GAP = 6;
const MARGIN = 8;

export class Popover {
  #open = null;

  /**
   * Opens a panel under `anchor`, or closes it when it is already open there (a toggle).
   * @param {HTMLElement} anchor
   * @param {import('./html.js').SafeHtml} content
   * @param {{ onSelect?: (item: HTMLElement) => void, className?: string, label?: string }} [options]
   */
  toggle(anchor, content, { onSelect, className = '', label = '' } = {}) {
    const wasOpenHere = this.#open?.anchor === anchor;
    this.close();
    if (wasOpenHere) return;

    const panel = document.createElement('div');
    panel.className = `popover ${className}`.trim();
    panel.setAttribute('role', 'menu');
    if (label) panel.setAttribute('aria-label', label);
    panel.innerHTML = String(content);
    document.body.append(panel);
    placeBelow(panel, anchor);

    const onPointerDown = (event) => {
      if (!panel.contains(event.target) && !anchor.contains(event.target)) this.close();
    };
    const onKeyDown = (event) => this.#onKeyDown(event, panel);
    panel.addEventListener('click', (event) => {
      const item = event.target.closest('[data-item]');
      if (!item || item.disabled) return;
      this.close();
      onSelect?.(item);
    });
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    anchor.setAttribute('aria-expanded', 'true');

    this.#open = {
      anchor,
      panel,
      detach: () => {
        document.removeEventListener('pointerdown', onPointerDown, true);
        document.removeEventListener('keydown', onKeyDown, true);
      },
    };
    items(panel)[0]?.focus({ preventScroll: true });
  }

  close({ restoreFocus = false } = {}) {
    if (!this.#open) return;
    const { anchor, panel, detach } = this.#open;
    this.#open = null;
    detach();
    panel.remove();
    anchor.setAttribute('aria-expanded', 'false');
    if (restoreFocus) anchor.focus();
  }

  #onKeyDown(event, panel) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.close({ restoreFocus: true });
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const choices = items(panel);
    if (choices.length === 0) return;
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const current = choices.indexOf(document.activeElement);
    choices[(current + step + choices.length) % choices.length].focus();
  }
}

function items(panel) {
  return [...panel.querySelectorAll('[data-item]:not([disabled])')];
}

/** Below the anchor, aligned to its end edge, flipped above it when there is no room. */
function placeBelow(panel, anchor) {
  const anchorBox = anchor.getBoundingClientRect();
  const panelBox = panel.getBoundingClientRect();
  const rightToLeft = getComputedStyle(anchor).direction === 'rtl';

  const preferredLeft = rightToLeft ? anchorBox.left : anchorBox.right - panelBox.width;
  const left = clamp(preferredLeft, MARGIN, window.innerWidth - panelBox.width - MARGIN);
  const fitsBelow = anchorBox.bottom + GAP + panelBox.height <= window.innerHeight - MARGIN;
  const top = fitsBelow ? anchorBox.bottom + GAP : Math.max(MARGIN, anchorBox.top - GAP - panelBox.height);

  panel.style.left = `${left}px`;
  panel.style.top = `${top}px`;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}
