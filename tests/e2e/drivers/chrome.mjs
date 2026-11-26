/**
 * Drives Google Chrome through the DevTools protocol over a pipe (--remote-debugging-pipe).
 * Branded Chrome no longer accepts --load-extension, but over a pipe it can still load an
 * unpacked extension (Extensions.loadUnpacked).
 */
import { spawn } from 'node:child_process';

const COMMAND_TIMEOUT = 15_000;

/** @implements {import('./driver.mjs').BrowserDriver} */
export class ChromeDriver {
  name = 'chrome';
  #process;
  #nextId = 1;
  #pending = new Map();
  #waiters = new Set();
  #buffer = '';
  errors = [];

  static async launch({ binary = process.env.CHROME_BIN ?? 'google-chrome', profileDir }) {
    const child = spawn(
      binary,
      [
        '--headless=new',
        '--remote-debugging-pipe',
        '--enable-unsafe-extension-debugging',
        `--user-data-dir=${profileDir}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-gpu',
        '--disable-features=Translate,MediaRouter,OptimizationHints',
        'about:blank',
      ],
      { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] }
    );
    const driver = new ChromeDriver(child);
    await driver.send('Target.setDiscoverTargets', { discover: true });
    return driver;
  }

  constructor(child) {
    this.#process = child;
    child.stdio[4].on('data', (chunk) => this.#receive(chunk));
  }

  /** @returns {Promise<{ baseUrl: string }>} */
  async installExtension(path) {
    const { id } = await this.send('Extensions.loadUnpacked', { path });
    return { baseUrl: `chrome-extension://${id}/` };
  }

  async openPage(url) {
    const { targetId } = await this.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await this.send('Target.attachToTarget', { targetId, flatten: true });
    await this.send('Page.enable', {}, sessionId);
    await this.send('Runtime.enable', {}, sessionId);
    const page = new ChromePage(this, targetId, sessionId);
    await page.goto(url);
    return page;
  }

  async close() {
    this.#process.kill('SIGTERM');
  }

  send(method, params = {}, sessionId) {
    const id = this.#nextId++;
    const message = JSON.stringify({ id, method, params, ...(sessionId && { sessionId }) });
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Chrome: ${method} timed out`)), COMMAND_TIMEOUT);
      this.#pending.set(id, { resolve, reject, timer, method });
      this.#process.stdio[3].write(`${message}\0`);
    });
  }

  /** Resolves with the first event matching `predicate` (register before triggering it). */
  waitForEvent(predicate, timeout = COMMAND_TIMEOUT) {
    return new Promise((resolve, reject) => {
      const waiter = { predicate, resolve };
      this.#waiters.add(waiter);
      setTimeout(() => {
        if (this.#waiters.delete(waiter)) reject(new Error('Chrome: event timed out'));
      }, timeout);
    });
  }

  #receive(chunk) {
    this.#buffer += chunk.toString('utf8');
    let end;
    while ((end = this.#buffer.indexOf('\0')) >= 0) {
      const message = JSON.parse(this.#buffer.slice(0, end));
      this.#buffer = this.#buffer.slice(end + 1);
      this.#handle(message);
    }
  }

  #handle(message) {
    if (message.id) {
      const pending = this.#pending.get(message.id);
      if (!pending) return;
      this.#pending.delete(message.id);
      clearTimeout(pending.timer);
      if (message.error) pending.reject(new Error(`Chrome: ${pending.method}: ${message.error.message}`));
      else pending.resolve(message.result);
      return;
    }
    this.#recordErrors(message);
    for (const waiter of this.#waiters) {
      if (waiter.predicate(message)) {
        this.#waiters.delete(waiter);
        waiter.resolve(message);
      }
    }
  }

  #recordErrors({ method, params }) {
    if (method === 'Runtime.exceptionThrown') {
      this.errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    } else if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
      this.errors.push(params.args.map((arg) => arg.value ?? arg.description).join(' '));
    }
  }
}

/** @implements {import('./driver.mjs').BrowserPage} */
class ChromePage {
  #driver;
  #targetId;
  #sessionId;

  constructor(driver, targetId, sessionId) {
    this.#driver = driver;
    this.#targetId = targetId;
    this.#sessionId = sessionId;
  }

  async goto(url) {
    const loaded = this.#driver.waitForEvent(
      (event) => event.method === 'Page.loadEventFired' && event.sessionId === this.#sessionId
    );
    await this.#driver.send('Page.navigate', { url }, this.#sessionId);
    await loaded;
  }

  /** Evaluates an expression (awaiting promises) and returns its value through JSON. */
  async evaluate(expression) {
    const { result, exceptionDetails } = await this.#driver.send(
      'Runtime.evaluate',
      { expression: `(async () => JSON.stringify(await (${expression})))()`, awaitPromise: true, returnByValue: true },
      this.#sessionId
    );
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value === undefined ? undefined : JSON.parse(result.value);
  }

  async screenshot({ width, height, scale = 2 }) {
    await this.#driver.send(
      'Emulation.setDeviceMetricsOverride',
      { width, height, deviceScaleFactor: scale, mobile: false },
      this.#sessionId
    );
    await new Promise((resolve) => setTimeout(resolve, 300));
    const { data } = await this.#driver.send('Page.captureScreenshot', { format: 'png' }, this.#sessionId);
    return Buffer.from(data, 'base64');
  }

  close() {
    return this.#driver.send('Target.closeTarget', { targetId: this.#targetId });
  }
}
