import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import { isExtensionVersion } from '../../scripts/sync-version.mjs';

const readJson = async (path) => JSON.parse(await readFile(new URL(`../../${path}`, import.meta.url), 'utf8'));

describe('version', () => {
  it('is the same in package.json and the manifest', async () => {
    const [{ version: packageVersion }, { version: manifestVersion }] = await Promise.all([
      readJson('package.json'),
      readJson('extension/manifest.json'),
    ]);
    assert.equal(manifestVersion, packageVersion, 'run `node scripts/sync-version.mjs` to copy it into the manifest');
  });

  it('is one browsers accept', async () => {
    const { version } = await readJson('extension/manifest.json');
    assert.ok(isExtensionVersion(version), version);
  });

  it('accepts only one to four numbers up to 65535', () => {
    for (const version of ['1', '1.0', '1.2.3', '1.2.3.4', '0.0.1', '65535.0.0']) {
      assert.ok(isExtensionVersion(version), version);
    }
    for (const version of ['', 'v1.0.0', '1.0.0-beta.1', '1.2.3.4.5', '01.0.0', '1..0', '65536.0.0']) {
      assert.ok(!isExtensionVersion(version), version);
    }
  });
});
