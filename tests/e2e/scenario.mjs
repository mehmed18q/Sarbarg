/**
 * The end-to-end scenario, the same for every browser: seed profiles into the installed
 * extension, wait until the background has installed the rules, then check what the test server
 * really receives and what pages really get back. Also drives the popup a little, to catch
 * interface errors.
 */
import { normalizeState } from '../../extension/core/model.js';
import { buildRules } from '../../extension/core/rule-builder.js';
import { SERVER_RESPONSE_HEADERS } from './echo-server.mjs';

const EXT = '(globalThis.browser ?? globalThis.chrome)';
const WAIT_TIMEOUT = 10_000;

const header = (name, value, op = 'set') => ({ name, value, op, enabled: true });

/** Profiles that each exercise one feature; ids are fixed so steps can change them. */
function seedState() {
  return {
    settings: { theme: 'light', language: 'en' },
    paused: false,
    profiles: [
      { id: 'p_top', name: 'Wins conflicts', running: true, requestHeaders: [header('X-Priority', 'top')] },
      {
        id: 'p_local',
        name: 'Local only',
        running: true,
        requestHeaders: [
          header('X-Sarbarg', 'hello'),
          header('X-Priority', 'bottom'),
          header('Accept-Language', 'fa-IR'),
          header('X-Remove-Me', '', 'remove'),
        ],
        responseHeaders: [
          header('X-Added', 'yes'),
          header('X-Original', 'changed'),
          header('X-Remove-Me', '', 'remove'),
        ],
        filters: { urls: [{ value: 'localhost', regex: false, enabled: true }] },
      },
      { id: 'p_stopped', name: 'Stopped', running: false, requestHeaders: [header('X-Stopped', '1')] },
      {
        id: 'p_excluded',
        name: 'Not on localhost',
        running: true,
        requestHeaders: [header('X-Excluded', '1')],
        filters: { excludeDomains: ['localhost'] },
      },
      {
        id: 'p_fetch',
        name: 'Fetch POST only',
        running: true,
        requestHeaders: [header('X-Fetch-Post', '1')],
        filters: { resourceTypes: ['xmlhttprequest'], methods: ['post'] },
      },
      {
        id: 'p_regex',
        name: 'Regex',
        running: true,
        requestHeaders: [header('X-Regex', '1')],
        filters: { urls: [{ value: '^http://127\\.0\\.0\\.1:\\d+/echo', regex: true, enabled: true }] },
      },
      { id: 'p_tab', name: 'Tab lock', running: false, requestHeaders: [header('X-Tab', 'locked')] },
    ],
  };
}

/**
 * @param {{ driver: import('./drivers/driver.mjs').BrowserDriver, baseUrl: string, port: number }} options
 * @returns {Promise<{ name: string, passed: boolean, detail?: string }[]>}
 */
export async function runScenario({ driver, baseUrl, port }) {
  const results = [];
  const check = (name, condition, detail = '') => results.push({ name, passed: Boolean(condition), detail });
  const local = `http://localhost:${port}`;
  const loopback = `http://127.0.0.1:${port}`;

  const control = await driver.openPage(`${baseUrl}popup/popup.html?view=page`);
  const access = await control.evaluate(`${EXT}.permissions.contains({ origins: ['<all_urls>'] })`);
  check('extension has access to websites', access);

  let state = seedState();
  await applyState(control, state);
  const echo = await driver.openPage(`${local}/echo`);

  let received = await readEcho(echo);
  check('sets a request header on page loads', received['x-sarbarg'] === 'hello', received['x-sarbarg']);
  check('higher profile wins a conflict', received['x-priority'] === 'top', received['x-priority']);
  check('replaces a browser header', received['accept-language'] === 'fa-IR', received['accept-language']);
  check('stopped profile is not applied', !('x-stopped' in received));
  check('excluded domain is left alone', !('x-excluded' in received));
  check('resource type and method filters hold', !('x-fetch-post' in received));
  check('regex filter does not match localhost', !('x-regex' in received));

  await echo.goto(`${loopback}/echo`);
  received = await readEcho(echo);
  check('URL pattern keeps other hosts out', !('x-sarbarg' in received), received['x-sarbarg']);
  check('profile without excluded domain applies', received['x-excluded'] === '1');
  check('regex filter matches', received['x-regex'] === '1');

  await echo.goto(`${local}/page`);
  const fetched = await echo.evaluate(`fetch('/echo', { method: 'POST', headers: { 'X-Remove-Me': 'from-page' } })
    .then(async (response) => ({ headers: Object.fromEntries(response.headers), body: await response.json() }))`);
  check('fetch POST gets the type and method filtered header', fetched.body.headers['x-fetch-post'] === '1');
  check('removes a request header', !('x-remove-me' in fetched.body.headers), fetched.body.headers['x-remove-me']);
  check('adds a response header', fetched.headers['x-added'] === 'yes', fetched.headers['x-added']);
  check('replaces a response header', fetched.headers['x-original'] === 'changed', fetched.headers['x-original']);
  check('removes a response header', !('x-remove-me' in fetched.headers), fetched.headers['x-remove-me']);
  check('test server really sent that header', SERVER_RESPONSE_HEADERS['X-Remove-Me'] === 'from-server');

  // Tab lock: only the locked tab gets the header.
  const other = await driver.openPage(`${local}/echo?other`);
  await echo.goto(`${local}/echo?locked`);
  const tabs = await control.evaluate(`${EXT}.tabs.query({}).then((tabs) => tabs.map(({ id, url }) => ({ id, url })))`);
  const lockedTab = tabs.find((tab) => tab.url?.endsWith('/echo?locked'));
  state = withProfile(state, 'p_tab', {
    running: true,
    filters: { tab: { id: lockedTab.id, title: 'locked', url: lockedTab.url } },
  });
  await applyState(control, state);
  await echo.goto(`${local}/echo?locked`);
  await other.goto(`${local}/echo?other`);
  check('tab lock applies in the locked tab', (await readEcho(echo))['x-tab'] === 'locked');
  check('tab lock leaves other tabs alone', !('x-tab' in (await readEcho(other))));
  await other.close();

  // Pausing stops everything without touching the profiles' own switches.
  state = { ...state, paused: true };
  await applyState(control, state);
  await echo.goto(`${local}/echo`);
  check('pause stops every profile', !('x-sarbarg' in (await readEcho(echo))));
  state = { ...state, paused: false };
  await applyState(control, state);

  results.push(...(await exercisePopup(control)));
  await echo.close();
  await control.close();
  return results;
}

/** Clicks through the popup and checks that what it shows and saves is right. */
async function exercisePopup(control) {
  const results = [];
  const check = (name, condition, detail = '') => results.push({ name, passed: Boolean(condition), detail });
  await control.goto(`${await control.evaluate('location.href')}`);
  await waitFor(
    () => control.evaluate(`document.querySelectorAll('.profile-item').length`),
    (count) => count === 7
  );
  check('popup lists every profile', true);

  await control.evaluate(`document.querySelector('[data-action="profile.add"]').click()`);
  const added = await waitFor(
    () => storedState(control),
    (stored) => stored.profiles.length === 8
  ).catch(() => null);
  check('adding a profile saves it', added);

  await control.evaluate(`document.querySelector('.empty-state [data-action="header.add"]').click()`);
  await waitFor(() => control.evaluate(`Boolean(document.querySelector('[data-input="header.name"]'))`), Boolean);
  await control.evaluate(`(() => {
    const type = (selector, text) => {
      const input = document.querySelector(selector);
      input.focus();
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    type('[data-input="header.name"]', 'X-Typed');
    type('[data-input="header.value"]', 'from the popup');
  })()`);
  const typed = await waitFor(
    () => storedState(control),
    (stored) => stored.profiles.at(-1).requestHeaders[0]?.value === 'from the popup'
  ).catch((error) => error.message);
  check('typing in a header row saves it', typed && typeof typed !== 'string', typed);

  const credit = await control.evaluate(`[...document.querySelectorAll('.credit a')].map((link) => link.href)`);
  check(
    'footer links to the repository and the developer',
    credit.includes('https://github.com/mehmed18q/Sarbarg') && credit.includes('https://github.com/mehmed18q'),
    credit.join(' ')
  );

  const version = await control.evaluate(`(() => {
    const link = document.querySelector('.credit a[href$="/CHANGELOG.md"]');
    return { shown: link?.textContent ?? null, manifest: ${EXT}.runtime.getManifest().version };
  })()`);
  check('footer shows the version from the manifest', version.shown === `v${version.manifest}`, version.shown);

  const shown = await control.evaluate(`document.querySelector('[data-input="header.value"]').value`);
  check('typed text survives re-renders', shown === 'from the popup', shown);
  return results;
}

/** Saves `state` the way the popup does and waits until the background has installed its rules. */
async function applyState(control, state) {
  const expectedRules = buildRules(normalizeState(state)).rules.length;
  const before = Date.now();
  await control.evaluate(`${EXT}.storage.local.set({ sarbarg: ${JSON.stringify(state)} })`);
  await waitFor(
    () =>
      control.evaluate(`${EXT}.storage.local.get('sarbarg.status').then((stored) => stored['sarbarg.status'] ?? null)`),
    (status) => status && status.ruleCount === expectedRules && status.updatedAt >= before - 1000
  );
  await new Promise((resolve) => setTimeout(resolve, 150));
}

function storedState(control) {
  return control.evaluate(`${EXT}.storage.local.get('sarbarg').then((stored) => stored.sarbarg)`);
}

async function readEcho(page) {
  await page.goto(await page.evaluate('location.href'));
  const text = await page.evaluate(`(document.querySelector('pre') ?? document.body).textContent`);
  return JSON.parse(text).headers;
}

function withProfile(state, id, changes) {
  return {
    ...state,
    profiles: state.profiles.map((profile) =>
      profile.id === id ? { ...profile, ...changes, filters: { ...profile.filters, ...changes.filters } } : profile
    ),
  };
}

async function waitFor(read, predicate, timeout = WAIT_TIMEOUT) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    last = await read();
    if (predicate(last)) return last;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting; last value: ${JSON.stringify(last)?.slice(0, 300)}`);
}
