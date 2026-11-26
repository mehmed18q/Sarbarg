import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { REQUEST_METHODS } from '../../extension/core/constants.js';
import { Commands } from '../../extension/popup/state/commands.js';
import { PopupStore } from '../../extension/popup/state/popup-store.js';
import { MemoryRepository } from './fakes.js';

const NAMES = { newProfile: (position) => `Profile ${position}`, copyOf: (name) => `${name} copy` };

async function setUp() {
  const repository = new MemoryRepository();
  const store = await PopupStore.open(repository, { profileName: 'Profile 1' });
  return { repository, store, commands: new Commands(store, () => NAMES) };
}

describe('Commands', () => {
  it('adds a profile in an unused color, selects it and saves', async () => {
    const { repository, store, commands } = await setUp();
    const profile = commands.addProfile();
    assert.equal(profile.name, 'Profile 2');
    assert.notEqual(profile.color, store.state.profiles[0].color);
    assert.equal(store.selectedProfile, profile);
    assert.equal(repository.state.profiles.length, 2);
  });

  it('duplicates below the original, stopped', async () => {
    const { store, commands } = await setUp();
    const [original] = store.state.profiles;
    commands.addHeader('requestHeaders', { name: 'X-A', value: '1' });
    commands.duplicateProfile(original.id);
    const copy = store.state.profiles[1];
    assert.equal(copy.name, 'Profile 1 copy');
    assert.equal(copy.running, false);
    assert.equal(copy.requestHeaders[0].name, 'X-A');
    assert.notEqual(copy.requestHeaders[0].id, original.requestHeaders[0].id);
  });

  it('undoes a deletion, including the selection', async () => {
    const { store, commands } = await setUp();
    const second = commands.addProfile();
    const undo = commands.deleteProfile(second.id);
    assert.equal(store.state.profiles.length, 1);
    undo();
    assert.equal(store.state.profiles.length, 2);
    assert.equal(store.selectedProfile.id, second.id);
  });

  it('always keeps one profile', async () => {
    const { store, commands } = await setUp();
    commands.deleteProfile(store.state.profiles[0].id);
    assert.equal(store.state.profiles.length, 1);
  });

  it('reorders profiles', async () => {
    const { store, commands } = await setUp();
    const second = commands.addProfile();
    commands.moveProfile(second.id, 0);
    assert.equal(store.state.profiles[0], second);
  });

  it('treats an empty choice as "all" and stores choosing everything as all', async () => {
    const { store, commands } = await setUp();
    const filters = () => store.selectedProfile.filters;
    commands.toggleChoice('methods', 'post', REQUEST_METHODS);
    assert.deepEqual(filters().methods, ['post']);
    commands.toggleChoice('methods', 'post', REQUEST_METHODS);
    assert.deepEqual(filters().methods, []);
    for (const method of REQUEST_METHODS) commands.toggleChoice('methods', method, REQUEST_METHODS);
    assert.deepEqual(filters().methods, []);
  });

  it('accepts only real domains', async () => {
    const { store, commands } = await setUp();
    assert.equal(commands.addDomain('excludeDomains', 'https://CDN.example.com/x'), true);
    assert.equal(commands.addDomain('excludeDomains', 'cdn.example.com'), true);
    assert.equal(commands.addDomain('excludeDomains', 'not a domain'), false);
    assert.deepEqual(store.selectedProfile.filters.excludeDomains, ['cdn.example.com']);
  });

  it('inserts a header after a given row', async () => {
    const { store, commands } = await setUp();
    const first = commands.addHeader('requestHeaders', { name: 'A' });
    commands.addHeader('requestHeaders', { name: 'C' });
    commands.addHeader('requestHeaders', { name: 'B' }, { after: first });
    assert.deepEqual(
      store.selectedProfile.requestHeaders.map((entry) => entry.name),
      ['A', 'B', 'C']
    );
  });
});
