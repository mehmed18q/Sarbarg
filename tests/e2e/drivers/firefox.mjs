/**
 * Drives Firefox through WebDriver BiDi, which Firefox serves itself (no geckodriver needed) and
 * which can install a temporary extension (webExtension.install). Opening and scripting extension
 * pages needs "system access", granted by MOZ_REMOTE_ALLOW_SYSTEM_ACCESS. The extension's internal
 * UUID is fixed through a preference, so its pages have a known address.
 */
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const COMMAND_TIMEOUT = 20_000;
const STARTUP_TIMEOUT = 30_000;

/** @implements {import('./driver.mjs').BrowserDriver} */
export class FirefoxDriver {
  name = 'firefox';
  errors = [];
  #process;
  #socket;
  #extensionUuid;
  #nextId = 1;
  #pending = new Map();

  /**
   * @param {{ binary?: string, profileDir: string, extensionId: string }} options
   *   The profile must be inside the home folder when Firefox is a snap.
   */
  static async launch({ binary = process.env.FIREFOX_BIN ?? 'firefox', profileDir, extensionId }) {
    const extensionUuid = randomUUID();
    await mkdir(profileDir, { recursive: true });
    await writeFile(join(profileDir, 'user.js'), preferences({ [extensionId]: extensionUuid }));

    const child = spawn(binary, ['--headless', '--remote-debugging-port=0', '--profile', profileDir, '--no-remote'], {
      stdio: ['ignore', 'ignore', 'pipe'],
      env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' },
    });
    const socket = new WebSocket(`${await waitForEndpoint(child)}/session`);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', () => reject(new Error('Firefox: WebSocket failed')), { once: true });
    });

    const driver = new FirefoxDriver(child, socket, extensionUuid);
    await driver.send('session.new', { capabilities: {} });
    await driver.send('session.subscribe', { events: ['log.entryAdded'] });
    return driver;
  }

  constructor(child, socket, extensionUuid) {
    this.#process = child;
    this.#socket = socket;
    this.#extensionUuid = extensionUuid;
    socket.addEventListener('message', (event) => this.#handle(JSON.parse(event.data)));
  }

  async installExtension(path) {
    await this.send('webExtension.install', { extensionData: { type: 'path', path } });
    return { baseUrl: `moz-extension://${this.#extensionUuid}/` };
  }

  async openPage(url) {
    const { context } = await this.send('browsingContext.create', { type: 'tab' });
    const page = new FirefoxPage(this, context);
    await page.goto(url);
    return page;
  }

  async close() {
    try {
      await this.send('browser.close', {});
    } catch {
      // Closing ends the connection, which may reject the command itself.
    }
    this.#process.kill('SIGTERM');
  }

  send(method, params) {
    const id = this.#nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Firefox: ${method} timed out`)), COMMAND_TIMEOUT);
      this.#pending.set(id, { resolve, reject, timer, method });
      this.#socket.send(JSON.stringify({ id, method, params }));
    });
  }

  #handle(message) {
    if (message.type === 'event') {
      if (message.method === 'log.entryAdded' && message.params.level === 'error')
        this.errors.push(message.params.text);
      return;
    }
    const pending = this.#pending.get(message.id);
    if (!pending) return;
    this.#pending.delete(message.id);
    clearTimeout(pending.timer);
    if (message.type === 'error')
      pending.reject(new Error(`Firefox: ${pending.method}: ${message.error}: ${message.message}`));
    else pending.resolve(message.result);
  }
}

/** @implements {import('./driver.mjs').BrowserPage} */
class FirefoxPage {
  #driver;
  #context;

  constructor(driver, context) {
    this.#driver = driver;
    this.#context = context;
  }

  goto(url) {
    return this.#driver.send('browsingContext.navigate', { context: this.#context, url, wait: 'complete' });
  }

  async evaluate(expression) {
    const response = await this.#driver.send('script.evaluate', {
      expression: `(async () => JSON.stringify(await (${expression})))()`,
      target: { context: this.#context },
      awaitPromise: true,
    });
    if (response.type === 'exception') throw new Error(response.exceptionDetails.text);
    const { value } = response.result;
    return value === undefined ? undefined : JSON.parse(value);
  }

  /** Extension pages may not be resized, so the top-left area is cut out at the window's scale. */
  async screenshot({ width, height }) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const { data } = await this.#driver.send('browsingContext.captureScreenshot', {
      context: this.#context,
      clip: { type: 'box', x: 0, y: 0, width, height },
    });
    return Buffer.from(data, 'base64');
  }

  close() {
    return this.#driver.send('browsingContext.close', { context: this.#context });
  }
}

function preferences(extensionUuids) {
  const values = {
    'browser.shell.checkDefaultBrowser': false,
    'browser.startup.homepage_override.mstone': 'ignore',
    'browser.aboutwelcome.enabled': false,
    'datareporting.policy.dataSubmissionEnabled': false,
    'toolkit.telemetry.reportingpolicy.firstRun': false,
    'devtools.jsonview.enabled': false,
    'remote.prefs.recommended': true,
    'extensions.webextensions.uuids': JSON.stringify(extensionUuids),
  };
  return Object.entries(values)
    .map(([name, value]) => `user_pref(${JSON.stringify(name)}, ${JSON.stringify(value)});`)
    .join('\n');
}

/** Firefox prints the BiDi address on stderr once it listens. */
function waitForEndpoint(child) {
  return new Promise((resolve, reject) => {
    let output = '';
    const timer = setTimeout(() => reject(new Error(`Firefox did not start:\n${output}`)), STARTUP_TIMEOUT);
    child.stderr.on('data', (chunk) => {
      output += chunk;
      const match = /WebDriver BiDi listening on (ws:\/\/\S+)/.exec(output);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
    child.on('exit', (code) => reject(new Error(`Firefox exited (${code}):\n${output}`)));
  });
}
