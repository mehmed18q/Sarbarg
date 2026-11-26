/**
 * Runs the end-to-end scenario in real browsers: builds the extension, installs it, checks that
 * headers really change on the wire, and saves screenshots of the popup.
 *
 *   node tests/e2e/run.mjs                    Chrome and Firefox
 *   node tests/e2e/run.mjs chrome             one browser
 *   node tests/e2e/run.mjs --no-screenshots
 *
 * Browser profiles live under build/e2e/ (inside the home folder, which a snap Firefox can read).
 * CHROME_BIN and FIREFOX_BIN choose other browser binaries.
 */
import { mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../../scripts/build.mjs';
import { ChromeDriver } from './drivers/chrome.mjs';
import { FirefoxDriver } from './drivers/firefox.mjs';
import { startEchoServer } from './echo-server.mjs';
import { runScenario } from './scenario.mjs';
import { captureScreenshots } from './screenshots.mjs';

const ROOT = resolve(fileURLToPath(import.meta.url), '../../..');
const WORK = join(ROOT, 'build', 'e2e');
const SCREENSHOTS = join(ROOT, 'artifacts', 'screenshots');
const FIREFOX_EXTENSION_ID = 'sarbarg@mehmed18q.github.io';

const LAUNCHERS = {
  chrome: (profileDir) => ChromeDriver.launch({ profileDir }),
  firefox: (profileDir) => FirefoxDriver.launch({ profileDir, extensionId: FIREFOX_EXTENSION_ID }),
};

const args = process.argv.slice(2);
const browsers = args.filter((arg) => arg in LAUNCHERS);
const withScreenshots = !args.includes('--no-screenshots');

const outputs = await build(browsers.length ? browsers : undefined);
const server = await startEchoServer();
let failures = 0;

for (const { target, directory } of outputs) {
  const profileDir = join(WORK, `${target}-profile`);
  await rm(profileDir, { recursive: true, force: true });
  await mkdir(profileDir, { recursive: true });

  console.log(`\n${target}`);
  const driver = await LAUNCHERS[target](profileDir);
  try {
    const { baseUrl } = await driver.installExtension(directory);
    const results = await runScenario({ driver, baseUrl, port: server.port });
    for (const { name, passed, detail } of results) {
      console.log(`  ${passed ? '✓' : '✗'} ${name}${passed || !detail ? '' : `  (got: ${detail})`}`);
    }
    failures += results.filter((result) => !result.passed).length;

    if (withScreenshots) {
      const files = await captureScreenshots(driver, baseUrl, SCREENSHOTS);
      console.log(`  screenshots: ${files.length} in ${SCREENSHOTS}`);
    }
    const pageErrors = driver.errors.filter((message) => !/favicon/i.test(message));
    if (pageErrors.length) {
      failures += pageErrors.length;
      console.log(`  ✗ errors logged by extension pages:\n    ${pageErrors.join('\n    ')}`);
    }
  } catch (error) {
    failures++;
    console.log(`  ✗ ${error.stack}`);
  } finally {
    await driver.close();
  }
}

await server.close();
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
