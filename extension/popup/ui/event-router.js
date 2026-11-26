/**
 * Routes DOM events to named handlers. Markup declares what an element does through data
 * attributes, so views contain no event code and controllers contain no markup:
 *
 *   data-action="profile.add"     click
 *   data-input="header.name"      input (typing)
 *   data-change="header.op"       change (checkboxes, selects)
 *   data-keydown="header.value"   keydown
 *   data-blur="domain.entry"      focusout
 *   data-paste="header.name"      paste
 *   data-drag="profile"           dragstart, dragover, dragleave, drop, dragend
 *
 * A controller is any object whose `handlers()` returns { [eventType]: { [name]: handler } };
 * a handler receives the element carrying the attribute and the event.
 */

const ATTRIBUTE_BY_EVENT = {
  click: 'action',
  input: 'input',
  change: 'change',
  keydown: 'keydown',
  focusout: 'blur',
  paste: 'paste',
  dragstart: 'drag',
  dragover: 'drag',
  dragleave: 'drag',
  drop: 'drag',
  dragend: 'drag',
};

/**
 * @typedef {(element: HTMLElement, event: Event) => void} Handler
 * @typedef {{ handlers(): Partial<Record<keyof ATTRIBUTE_BY_EVENT, Record<string, Handler>>> }} Controller
 */

export class EventRouter {
  #handlers = new Map();

  /** @param {HTMLElement} root  Events inside it are routed. */
  constructor(root) {
    for (const eventType of Object.keys(ATTRIBUTE_BY_EVENT)) {
      root.addEventListener(eventType, (event) => this.#dispatch(eventType, event));
    }
  }

  /** @param {Controller} controller */
  register(controller) {
    for (const [eventType, handlers] of Object.entries(controller.handlers())) {
      if (!(eventType in ATTRIBUTE_BY_EVENT)) throw new Error(`Unroutable event type: ${eventType}`);
      for (const [name, handler] of Object.entries(handlers)) {
        this.#handlers.set(`${eventType}:${name}`, handler);
      }
    }
    return this;
  }

  #dispatch(eventType, event) {
    const attribute = ATTRIBUTE_BY_EVENT[eventType];
    const element = event.target instanceof Element ? event.target.closest(`[data-${attribute}]`) : null;
    if (!element) return;
    this.#handlers.get(`${eventType}:${element.dataset[attribute]}`)?.(element, event);
  }
}
