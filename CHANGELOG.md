# Changelog

## 1.0.0 — 2026-11-26

First release.

- Profiles with their own color and run switch. List order is priority, changed by drag and drop
  or Alt+↑/↓. Pause all stops every profile at once.
- Request and response headers with Set, Append and Remove. Rows can be switched off; name
  suggestions, quick-start presets, and pasting `Name: value` lines.
- Filters: URL patterns or RE2 regular expressions, excluded domains, initiator domains, resource
  types, methods, and locking a profile to a tab.
- Every row and profile says why it is not applied. The editor shows whether the profile applies
  to the current tab. The toolbar badge counts running profiles in the profile's color.
- Import from ModHeader and OpenModHeader; export all profiles or one.
- Light, dark and system themes; English and Persian interface; full-page view.
- Footer with the version (linking to this changelog) and links to the repository and the
  developer on GitHub.
- Chrome 121+ and Firefox 128+, tested end to end in both.
