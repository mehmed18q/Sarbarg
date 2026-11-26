/**
 * Captures the popup with realistic data in several looks (light and dark, English and Persian,
 * each tab) into artifacts/screenshots/, for reviewing the interface and for the README.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const EXT = '(globalThis.browser ?? globalThis.chrome)';
const POPUP_SIZE = { width: 780, height: 560 };

const header = (name, value, op = 'set', enabled = true) => ({ name, value, op, enabled });

const DEMO_STATE = {
  paused: false,
  settings: { theme: 'light', language: 'en' },
  profiles: [
    {
      id: 'p_demo_api',
      name: 'Staging API',
      color: 'blue',
      running: true,
      requestHeaders: [
        header('Authorization', 'Bearer eyJhbGciOiJIUzI1NiJ9.c3RhZ2luZw'),
        header('X-Request-Id', 'sarbarg-debug-42'),
        header('Accept-Language', 'fa-IR,fa;q=0.9'),
        header('X-Debug', '1', 'set', false),
        header('X-Feature-Flags', 'new-checkout', 'set'),
        header('Cookie', '', 'remove'),
        header('Bad Header', 'oops'),
      ],
      responseHeaders: [header('Access-Control-Allow-Origin', '*'), header('X-Frame-Options', '', 'remove')],
      filters: {
        urls: [
          { value: '*.staging.example.com', regex: false, enabled: true },
          { value: 'localhost:3000', regex: false, enabled: true },
          { value: '^https://api\\.example\\.com/v[0-9]+/', regex: true, enabled: false },
        ],
        excludeDomains: ['cdn.example.com', 'analytics.example.com'],
        initiatorDomains: [],
        resourceTypes: ['main_frame', 'xmlhttprequest'],
        methods: [],
      },
    },
    {
      id: 'p_demo_mobile',
      name: 'Mobile user agent',
      color: 'violet',
      running: true,
      requestHeaders: [header('User-Agent', 'Mozilla/5.0 (Linux; Android 14) Mobile')],
    },
    {
      id: 'p_demo_cors',
      name: 'Open CORS',
      color: 'teal',
      running: false,
      responseHeaders: [header('Access-Control-Allow-Origin', '*'), header('Access-Control-Allow-Headers', '*')],
    },
    { id: 'p_demo_new', name: 'Load testing', color: 'orange', running: false },
  ],
};

const SHOTS = [
  { file: 'request-light', theme: 'light', language: 'en', profile: 'p_demo_api', tab: 'request' },
  { file: 'request-dark', theme: 'dark', language: 'en', profile: 'p_demo_api', tab: 'request' },
  { file: 'filters-light', theme: 'light', language: 'en', profile: 'p_demo_api', tab: 'filters' },
  { file: 'filters-dark', theme: 'dark', language: 'en', profile: 'p_demo_api', tab: 'filters' },
  { file: 'empty-light', theme: 'light', language: 'en', profile: 'p_demo_new', tab: 'response' },
  { file: 'persian-light', theme: 'light', language: 'fa', profile: 'p_demo_api', tab: 'request' },
  { file: 'persian-dark', theme: 'dark', language: 'fa', profile: 'p_demo_api', tab: 'filters' },
];

/**
 * @param {import('./drivers/driver.mjs').BrowserDriver} driver
 * @param {string} baseUrl
 * @param {string} outputDir
 * @returns {Promise<string[]>} the files written
 */
export async function captureScreenshots(driver, baseUrl, outputDir) {
  await mkdir(outputDir, { recursive: true });
  const page = await driver.openPage(`${baseUrl}popup/popup.html`);
  const written = [];
  for (const shot of SHOTS) {
    const state = { ...DEMO_STATE, settings: { theme: shot.theme, language: shot.language } };
    await page.evaluate(`${EXT}.storage.local.set({
      sarbarg: ${JSON.stringify(state)},
      'sarbarg.view': ${JSON.stringify({ selectedId: shot.profile, tab: shot.tab })},
    })`);
    await page.goto(`${baseUrl}popup/popup.html`);
    await new Promise((resolve) => setTimeout(resolve, 400));
    const file = join(outputDir, `${driver.name}-${shot.file}.png`);
    await writeFile(file, await page.screenshot(POPUP_SIZE));
    written.push(file);
  }
  await page.close();
  return written;
}
