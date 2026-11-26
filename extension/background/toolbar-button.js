/**
 * Presents the sync outcome on the toolbar button: the number of running profiles as a badge (in
 * the profile's own color when only one runs, red when something needs attention), a colored icon
 * while rules are active and a grey one otherwise, and a tooltip that says the same in words.
 */
import { PROFILE_COLORS } from '../core/constants.js';
import { countProblems } from '../core/issues.js';

const BADGE_COLORS = { several: '#2f6fe4', problem: '#d23f36', text: '#ffffff' };

const ICON_SIZES = [16, 32];
const iconSet = (variant) => Object.fromEntries(ICON_SIZES.map((size) => [size, `/icons/${variant}-${size}.png`]));
const ICONS = { active: iconSet('active'), idle: iconSet('idle') };

export class ToolbarButton {
  #action;
  #translatorFor;

  /**
   * @param {object} action  The `action` namespace of the WebExtension API.
   * @param {(languageSetting: string) => import('../i18n/translator.js').Translator} translatorFor
   */
  constructor(action, translatorFor) {
    this.#action = action;
    this.#translatorFor = translatorFor;
  }

  /**
   * @param {import('../core/types.js').State} state
   * @param {import('../core/types.js').SyncStatus} status
   */
  async show(state, status) {
    const { t, number } = this.#translatorFor(state.settings.language);
    const live = state.paused ? [] : state.profiles.filter((profile) => profile.running);
    const hasProblems = Object.values(status.issues).some((issues) => countProblems(issues) > 0);

    await Promise.all([
      this.#action.setIcon({ path: status.ruleCount > 0 ? ICONS.active : ICONS.idle }),
      this.#action.setBadgeText({ text: live.length ? number(live.length) : '' }),
      this.#action.setBadgeBackgroundColor({ color: badgeColor(live, hasProblems) }),
      this.#action.setBadgeTextColor?.({ color: BADGE_COLORS.text }),
      this.#action.setTitle({ title: tooltip(state, live, hasProblems, t) }),
    ]);
  }
}

function badgeColor(live, hasProblems) {
  if (hasProblems) return BADGE_COLORS.problem;
  return live.length === 1 ? PROFILE_COLORS[live[0].color] : BADGE_COLORS.several;
}

function tooltip(state, live, hasProblems, t) {
  let summary;
  if (state.paused) summary = t('toolbar.paused');
  else if (live.length === 0) summary = t('toolbar.idle');
  else if (live.length === 1) summary = t('toolbar.runningOne', { name: live[0].name || t('profile.untitled') });
  else summary = t('toolbar.running', { count: live.length });
  const warning = hasProblems ? ` · ${t('toolbar.problems')}` : '';
  return `${t('app.name')} — ${summary}${warning}`;
}
