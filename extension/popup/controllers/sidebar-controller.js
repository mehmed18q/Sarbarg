/**
 * The profile list: selecting, running and reordering profiles by mouse, keyboard and drag.
 * Alt+↑/↓ moves the focused profile, which changes its priority.
 */

/** @typedef {import('./context.js').ControllerContext} ControllerContext */

export class SidebarController {
  #store;
  #commands;
  #renderer;
  #draggedId = null;

  /** @param {ControllerContext} context */
  constructor({ store, commands, renderer }) {
    this.#store = store;
    this.#commands = commands;
    this.#renderer = renderer;
  }

  handlers() {
    return {
      click: {
        'profile.select': (item) => this.#commands.selectProfile(item.dataset.id),
        'profile.toggleRunning': (button) => this.#commands.toggleRunning(button.dataset.id),
        'profile.add': () => this.#addProfile(),
      },
      keydown: { 'profile.item': (item, event) => this.#onItemKey(item, event) },
      dragstart: { profile: (item, event) => this.#onDragStart(item, event) },
      dragover: { profile: (item, event) => this.#onDragOver(item, event) },
      dragleave: { profile: (item) => delete item.dataset.drop },
      drop: { profile: (item, event) => this.#onDrop(item, event) },
      dragend: { profile: () => this.#onDragEnd() },
    };
  }

  #addProfile() {
    if (this.#commands.addProfile()) {
      this.#renderer.focusAfterRender('[data-input="profile.rename"]', { select: true });
    }
  }

  #onItemKey(item, event) {
    if (event.target !== item) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.#commands.selectProfile(item.dataset.id);
    } else if (step && event.altKey) {
      event.preventDefault();
      this.#commands.moveProfile(item.dataset.id, this.#indexOf(item.dataset.id) + step);
      this.#refocus(item.dataset.id);
    } else if (step) {
      event.preventDefault();
      const neighbour = this.#store.state.profiles[this.#indexOf(item.dataset.id) + step];
      if (!neighbour) return;
      this.#commands.selectProfile(neighbour.id);
      this.#refocus(neighbour.id);
    }
  }

  #onDragStart(item, event) {
    this.#draggedId = item.dataset.id;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', item.dataset.id);
    item.classList.add('is-dragging');
  }

  #onDragOver(item, event) {
    if (!this.#draggedId || item.dataset.id === this.#draggedId) return;
    event.preventDefault();
    item.dataset.drop = dropSide(item, event);
  }

  #onDrop(item, event) {
    event.preventDefault();
    const draggedId = this.#draggedId;
    if (!draggedId || item.dataset.id === draggedId) return;
    const from = this.#indexOf(draggedId);
    let to = this.#indexOf(item.dataset.id) + (dropSide(item, event) === 'after' ? 1 : 0);
    if (from < to) to -= 1;
    this.#commands.moveProfile(draggedId, to);
  }

  #onDragEnd() {
    this.#draggedId = null;
    for (const item of document.querySelectorAll('.profile-item')) {
      item.classList.remove('is-dragging');
      delete item.dataset.drop;
    }
  }

  #indexOf(id) {
    return this.#store.state.profiles.findIndex((profile) => profile.id === id);
  }

  #refocus(id) {
    this.#renderer.focusAfterRender(`.profile-item[data-id="${CSS.escape(id)}"]`);
  }
}

/** Whether the pointer is over the upper or lower half of `item`. */
function dropSide(item, event) {
  const box = item.getBoundingClientRect();
  return event.clientY < box.top + box.height / 2 ? 'before' : 'after';
}
