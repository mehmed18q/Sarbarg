/*
 * Runs before the page is drawn (a classic script in <head>): applies the last theme and language
 * remembered by ui/appearance.js, and whether this is the toolbar popup or the full-page view, so
 * the first paint already looks right.
 */
(function applyRememberedAppearance() {
  'use strict';
  var root = document.documentElement;
  root.dataset.surface = new URLSearchParams(location.search).get('view') === 'page' ? 'page' : 'popup';
  try {
    var remembered = JSON.parse(localStorage.getItem('sarbarg.appearance') || 'null');
    if (!remembered) return;
    root.dataset.theme = remembered.theme;
    root.lang = remembered.lang;
    root.dir = remembered.dir;
  } catch {
    // Nothing remembered yet, or storage is unavailable: the defaults in the markup apply.
  }
})();
