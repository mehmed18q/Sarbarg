/**
 * Copies the version in package.json into extension/manifest.json. npm runs it during
 * `npm version <patch|minor|major>`, after raising package.json's version and before committing
 * both files and tagging the release.
 *
 * Browsers only accept one to four dot-separated numbers as an extension version, so pre-release
 * versions such as 1.2.0-beta.1 are refused.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('..', import.meta.url);
const MANIFEST = new URL('extension/manifest.json', ROOT);

/** One to four numbers from 0 to 65535 without leading zeros, as Chrome and Firefox require. */
export const EXTENSION_VERSION = /^(0|[1-9]\d{0,4})(\.(0|[1-9]\d{0,4})){0,3}$/;

export function isExtensionVersion(version) {
  return EXTENSION_VERSION.test(version) && version.split('.').every((part) => Number(part) <= 65535);
}

export async function syncVersion() {
  const { version } = JSON.parse(await readFile(new URL('package.json', ROOT), 'utf8'));
  if (!isExtensionVersion(version)) {
    throw new Error(`"${version}" is not a version browsers accept: use up to four numbers, like 1.2.0.`);
  }
  // Only the version line changes, so the manifest keeps its formatting.
  const manifest = await readFile(MANIFEST, 'utf8');
  await writeFile(MANIFEST, manifest.replace(/("version":\s*")[^"]*"/, `$1${version}"`));
  return version;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(`extension/manifest.json → ${await syncVersion()}`);
}
