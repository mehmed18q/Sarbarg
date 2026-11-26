/**
 * Applies the theme and language to the document and follows the system theme when the setting
 * says so. The result is remembered for boot.js, which applies it before the first paint of the
 * next opening, so the popup never flashes the wrong theme.
 */

export const APPEARANCE_CACHE_KEY = 'sarbarg.appearance';

export class Appearance {
  #systemDark = matchMedia('(prefers-color-scheme: dark)');

  /** @param {() => void} onSystemThemeChange */
  constructor(onSystemThemeChange) {
    this.#systemDark.addEventListener('change', onSystemThemeChange);
  }

  /**
   * @param {import('../../core/types.js').Settings} settings
   * @param {import('../../i18n/translator.js').Translator} translator
   */
  apply(settings, translator) {
    const theme = settings.theme === 'system' ? (this.#systemDark.matches ? 'dark' : 'light') : settings.theme;
    const root = document.documentElement;
    const applied = { theme, lang: translator.language, dir: translator.direction };
    if (root.dataset.theme === applied.theme && root.lang === applied.lang && root.dir === applied.dir) return;

    root.dataset.theme = applied.theme;
    root.lang = applied.lang;
    root.dir = applied.dir;
    document.title = translator.t('app.name');
    remember(applied);
  }
}

function remember(appearance) {
  try {
    localStorage.setItem(APPEARANCE_CACHE_KEY, JSON.stringify(appearance));
  } catch {
    // Storage can be unavailable (private windows); the next opening then starts from defaults.
  }
}
