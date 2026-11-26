/**
 * Builds the extension for each browser into dist/<browser>/ and packs it as
 * dist/sarbarg-<version>-<browser>.zip. The source folder is already the Chrome build, so it can
 * also be loaded unpacked as it is; Firefox gets its own manifest.
 *
 *   node scripts/build.mjs               both browsers
 *   node scripts/build.mjs firefox       one browser
 *
 * Before packing, the build checks that every file the manifest, the popup page and the JavaScript
 * imports refer to exists, since there is no bundler to notice a broken path.
 */
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createZip } from './lib/zip.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = join(ROOT, 'extension');
const DIST = join(ROOT, 'dist');

/** Firefox needs a stable id to keep storage across updates; it must never change once published. */
const FIREFOX_ID = 'sarbarg@mehmed18q.github.io';
const FIREFOX_MIN_VERSION = '128.0';

/** How each browser's manifest differs from the source (Chrome) manifest. */
const MANIFEST_TARGETS = {
  chrome: (manifest) => manifest,
  firefox: ({ minimum_chrome_version: _chromeOnly, background, ...manifest }) => ({
    ...manifest,
    background: { scripts: [background.service_worker], type: background.type },
    browser_specific_settings: {
      gecko: {
        id: FIREFOX_ID,
        strict_min_version: FIREFOX_MIN_VERSION,
        data_collection_permissions: { required: ['none'] },
      },
    },
  }),
};

export async function build(targets = Object.keys(MANIFEST_TARGETS)) {
  const manifest = JSON.parse(await readFile(join(SOURCE, 'manifest.json'), 'utf8'));
  const files = await listFiles(SOURCE);
  await checkReferences(manifest, files);

  const outputs = [];
  for (const target of targets) {
    const transform = MANIFEST_TARGETS[target];
    if (!transform)
      throw new Error(`Unknown target "${target}". Choose from: ${Object.keys(MANIFEST_TARGETS).join(', ')}`);

    const directory = join(DIST, target);
    await rm(directory, { recursive: true, force: true });
    await mkdir(directory, { recursive: true });
    await cp(SOURCE, directory, { recursive: true });
    const targetManifest = `${JSON.stringify(transform(structuredClone(manifest)), null, 2)}\n`;
    await writeFile(join(directory, 'manifest.json'), targetManifest);

    const archive = join(DIST, `sarbarg-${manifest.version}-${target}.zip`);
    await writeFile(archive, await zipDirectory(directory));
    outputs.push({ target, directory, archive });
  }
  return outputs;
}

async function listFiles(directory) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(directory, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
}

async function zipDirectory(directory) {
  const names = await listFiles(directory);
  const entries = await Promise.all(names.map(async (name) => ({ name, data: await readFile(join(directory, name)) })));
  return createZip(entries);
}

/** Fails the build when a referenced file is missing. */
async function checkReferences(manifest, files) {
  const existing = new Set(files);
  const missing = [];
  const expect = (path, from) => {
    if (!existing.has(path)) missing.push(`${path} (referenced by ${from})`);
  };

  const manifestPaths = [
    manifest.background.service_worker,
    manifest.action.default_popup,
    ...Object.values(manifest.action.default_icon),
    ...Object.values(manifest.icons),
  ];
  for (const path of manifestPaths) expect(path, 'manifest.json');

  for (const file of files.filter((name) => name.endsWith('.html'))) {
    const markup = await readFile(join(SOURCE, file), 'utf8');
    for (const [, path] of markup.matchAll(/(?:src|href)="([^"#?]+)"/g)) expect(join(dirname(file), path), file);
  }
  for (const file of files.filter((name) => name.endsWith('.js'))) {
    const code = await readFile(join(SOURCE, file), 'utf8');
    for (const [, path] of code.matchAll(/(?:^|\n)\s*(?:import|export)\b[^'"]*?from\s+'(\.[^']+)'/g)) {
      expect(join(dirname(file), path), file);
    }
  }
  for (const file of files.filter((name) => name.endsWith('.css'))) {
    const css = await readFile(join(SOURCE, file), 'utf8');
    for (const [, path] of css.matchAll(/url\('(\.[^']+)'\)/g)) expect(join(dirname(file), path), file);
  }

  if (missing.length) throw new Error(`Missing files:\n  ${missing.join('\n  ')}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const requested = process.argv.slice(2);
  const outputs = await build(requested.length ? requested : undefined);
  for (const { target, directory, archive } of outputs) {
    console.log(`${target.padEnd(8)} ${relative(ROOT, directory)}/  →  ${relative(ROOT, archive)}`);
  }
}
