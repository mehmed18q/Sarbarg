# Sarbarg

A browser extension for Chrome and Firefox that changes HTTP request and response headers. Changes
live in profiles that you run and stop independently, and filters decide where each profile applies.

> **سربرگ** — افزونهٔ مرورگر برای تغییر هدرهای درخواست و پاسخ در کروم و فایرفاکس: پروفایل‌های
> جداگانه که هر کدام جدا اجرا و متوقف می‌شوند، فیلتر بر اساس نشانی، دامنه، نوع منبع، متد و زبانه،
> ورود پروفایل از ModHeader، پوستهٔ روشن و تیره، و رابط فارسی و انگلیسی.

![Request headers of a profile](docs/screenshots/request-light.png)

| Filters (dark)                                | Persian interface                                        |
| --------------------------------------------- | -------------------------------------------------------- |
| ![Filters](docs/screenshots/filters-dark.png) | ![Persian interface](docs/screenshots/persian-light.png) |

## Features

- **Profiles**, as many as you need. Each has a color and its own run switch. Their order is their
  priority: when two running profiles change the same header, the higher one wins. Reorder by drag
  and drop or with Alt+↑/↓. **Pause all** stops everything without touching the switches.
- **Request and response headers** with three actions: **Set** (replace or add), **Append** and
  **Remove**. Rows can be switched off, names are suggested while you type, and empty lists offer
  quick-start presets. Pasting `Name: value` lines, for example headers copied from developer tools,
  creates one row per header.
- **Filters**, all of which must hold:
  - **URLs**: patterns like `*.example.com`, `localhost:3000` or `https://api.example.com/v1/`, or
    RE2 regular expressions. Any one pattern may match.
  - **Never on these domains** and **Only from pages on** (the page that made the request).
  - **Resource types** (pages, fetch/XHR, scripts…) and **methods** (GET, POST…).
  - **Tab**: limit a profile to one tab. When that tab closes, the profile applies nowhere instead
    of to whichever tab gets its id later.
- **Clear feedback**: every row that is not applied says why (invalid name, appending not allowed
  for that header, overridden by a later row, expression the browser cannot run…). Each profile
  shows its health, and the editor tells you whether it applies to the current tab. The toolbar badge
  counts running profiles in the profile's color, and the icon turns grey when nothing is applied.
- **Import** ModHeader and OpenModHeader exports, and **export** to JSON (all or one profile).
- Light, dark or system theme. English and Persian (right to left). A full-page view in a tab.
- **Private**: no network access, no analytics. Data stays in the browser's extension storage.

## Install

Build first (Node 22.2+, no dependencies needed): `npm run build`. This creates `dist/chrome/`,
`dist/firefox/` and a zip of each.

**Chrome, Edge, Brave and other Chromium browsers** (121+): open `chrome://extensions`, turn on
Developer mode, click **Load unpacked** and choose `dist/chrome` (the `extension` folder works
too, it is the Chrome build).

**Firefox** (128+):

- To try it: open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and
  choose `dist/firefox/manifest.json`. It stays installed until Firefox restarts.
- To keep it: sign `dist/sarbarg-<version>-firefox.zip` on
  [addons.mozilla.org](https://addons.mozilla.org/developers/) ("On your own" is enough for personal
  use), then install the signed `.xpi`.
- If Firefox has not granted access to websites, Sarbarg shows a banner with **Allow access**.

## URL patterns

| Pattern                       | Matches                                    |
| ----------------------------- | ------------------------------------------ |
| `example.com`                 | that host, any scheme, port and path       |
| `*.example.com`               | the domain and all of its subdomains       |
| `localhost:3000`              | one host on one port                       |
| `https://api.example.com/v1/` | every URL that starts with this            |
| `*://*/graphql`               | any host, paths that start with `/graphql` |
| `*.example.*`                 | `*` stands for any characters              |

Switch a pattern to `.*` to write a regular expression instead (RE2 syntax, matched anywhere in
the URL). Hovering a pattern shows the expression it turns into.

## How it works

Sarbarg uses `declarativeNetRequest`, the Manifest V3 API that both browsers support. The
background turns running profiles into rules: one rule per URL pattern, with a priority taken from
the profile's position. Rules of tab-locked profiles are session rules, because only session rules
may name tabs. All other rules are dynamic rules, which survive restarts. The browser applies the rules
itself, so pages are not slowed down and the extension never sees request contents.

Browsers set a few limits. Chrome only allows appending to some request headers (`Accept`,
`Cookie`, `User-Agent` and a few more), and some pages, such as browser settings and extension
stores, cannot be changed by any extension. Sarbarg points these out instead of failing quietly.

## Development

```bash
npm install            # only needed for lint and format (ESLint, Prettier)
npm test               # unit tests (node:test)
npm run test:browsers  # end-to-end in real Chrome and Firefox, plus screenshots
npm run check          # lint, format check and unit tests
npm run build          # dist/chrome, dist/firefox and their zips
npm run icons          # redraw extension/icons/*.png
```

The browser tests install the built extension in headless Chrome (DevTools protocol over a pipe)
and Firefox (WebDriver BiDi). They check what a local test server actually receives and what
pages actually get back, then save screenshots of the popup in `artifacts/screenshots/`.
`CHROME_BIN` and `FIREFOX_BIN` select other browser binaries.

### Versions

The version lives in `package.json` and `extension/manifest.json`, and a unit test fails when they
differ. The popup's footer shows it and links to the [changelog](CHANGELOG.md). To release, commit
the new version's section in `CHANGELOG.md`, then:

```bash
npm version patch      # or minor / major: updates both files, commits and tags v1.0.1
npm run build          # dist/sarbarg-1.0.1-chrome.zip and dist/sarbarg-1.0.1-firefox.zip
```

Browsers accept only one to four numbers (`1.2.0`), so pre-release versions like `1.2.0-beta.1`
are refused.

### Structure

```
extension/
  core/         The domain, free of browser APIs: data model, header and URL compilation,
                the rule builder, import/export formats. Runs in Node as is.
  platform/     Adapters over the WebExtension API: storage repository, rule stores, tabs.
  background/   The service worker: RuleSynchronizer, ToolbarButton, TabLockKeeper and the
                composition root (main.js) that wires them to browser events.
  popup/        state/ (store, commands, view model), views/ (pure templates), controllers/
                (events → commands), ui/ (DOM patching, popover, toasts, icons) and services/.
  i18n/         English and Persian text.
scripts/        build, icon generation and version sync (Node, no dependencies).
tests/unit/     node:test, with in-memory fakes for the browser-backed services.
tests/e2e/      real-browser scenario and the Chrome and Firefox drivers.
```

A change flows one way: a **controller** turns a DOM event into a **command**. The command changes
the **store**, which saves through the **repository** to `storage.local`. The background's
**RuleSynchronizer** sees the change, **builds rules** and installs them through the **rule stores**.
It then publishes a status (rule count and issues), which the popup and the toolbar button show.

Design choices:

- **Dependencies are injected.** Classes receive their collaborators in the constructor, and only
  the composition roots (`background/main.js`, `popup/main.js`, `popup/popup-app.js`) know which
  concrete ones exist. Only `platform/` touches browser APIs. This is why the synchronizer and the
  commands are tested with in-memory fakes.
- **Extension points are lists.** Import formats (`core/transfer/importer.js`), filter cards
  (`views/filters-view.js`), editor panels and banners are each a list of entries. Adding one means
  adding an entry, without changing the others.
- **Views are pure.** A view turns a view model into HTML through the `html` template tag, which
  escapes every value, so header values and imported files can never inject markup. The DOM patcher
  applies each render in place, so focus, caret and scroll survive.
- **One source of truth.** The stored state is normalized the same way everywhere (ids, defaults,
  limits). Data written in another shape is normalized and saved once, so the popup and the
  background always agree.

---

© 2026 · Development by [Sadeq Kiomarsi](https://github.com/mehmed18q) ·
[github.com/mehmed18q/Sarbarg](https://github.com/mehmed18q/Sarbarg)
