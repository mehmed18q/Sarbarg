/**
 * Brings live DOM in line with freshly rendered markup while keeping what the user is in the
 * middle of. Elements are reused rather than replaced (matched by data-key, otherwise by position
 * and tag), so focus, caret, scroll position and running transitions survive a re-render, and a
 * field the user is typing in is never overwritten.
 */

/**
 * @param {Element} target  Its children are replaced by `markup`.
 * @param {import('./html.js').SafeHtml} markup
 */
export function patchChildren(target, markup) {
  const template = document.createElement('template');
  template.innerHTML = String(markup);
  syncChildren(target, template.content);
}

function syncChildren(parent, source) {
  const keyed = new Map();
  for (const child of parent.childNodes) {
    const key = keyOf(child);
    if (key) keyed.set(key, child);
  }

  let cursor = parent.firstChild;
  for (const fresh of [...source.childNodes]) {
    const existing = findReusable(fresh, cursor, keyed);
    if (!existing) {
      parent.insertBefore(fresh, cursor);
      continue;
    }
    if (existing === cursor) cursor = cursor.nextSibling;
    else parent.insertBefore(existing, cursor);
    syncNode(existing, fresh);
  }

  while (cursor) {
    const next = cursor.nextSibling;
    cursor.remove();
    cursor = next;
  }
}

function findReusable(fresh, cursor, keyed) {
  const key = keyOf(fresh);
  if (key) {
    const match = keyed.get(key);
    keyed.delete(key);
    return match && isSameKind(match, fresh) ? match : null;
  }
  return cursor && !keyOf(cursor) && isSameKind(cursor, fresh) ? cursor : null;
}

function syncNode(live, fresh) {
  if (live.nodeType !== Node.ELEMENT_NODE) {
    if (live.nodeValue !== fresh.nodeValue) live.nodeValue = fresh.nodeValue;
    return;
  }
  syncAttributes(live, fresh);
  if (live.tagName !== 'TEXTAREA') syncChildren(live, fresh);
  syncFormValue(live, fresh);
}

function syncAttributes(live, fresh) {
  for (const { name } of [...live.attributes]) {
    if (!fresh.hasAttribute(name)) live.removeAttribute(name);
  }
  for (const { name, value } of fresh.attributes) {
    if (live.getAttribute(name) !== value) live.setAttribute(name, value);
  }
}

/** Attributes only set a field's initial value; the live value is a property. */
function syncFormValue(live, fresh) {
  if (live.tagName === 'SELECT') {
    const selected = fresh.querySelector('option[selected]');
    if (selected && live.value !== selected.value) live.value = selected.value;
    return;
  }
  if (live.tagName !== 'INPUT' && live.tagName !== 'TEXTAREA') return;
  if (live.type === 'checkbox' || live.type === 'radio') {
    live.checked = fresh.hasAttribute('checked');
    return;
  }
  const value = fresh.getAttribute('value') ?? fresh.textContent ?? '';
  if (live !== document.activeElement && live.value !== value) live.value = value;
}

function keyOf(node) {
  return node.nodeType === Node.ELEMENT_NODE ? node.getAttribute('data-key') : null;
}

function isSameKind(a, b) {
  return a.nodeType === b.nodeType && a.nodeName === b.nodeName && a.type === b.type;
}
