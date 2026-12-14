import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { assertCurrentRelease, browserRunner, chromiumOptions, installedPage, manifestOf, observedRelease, releaseFixture, watchInstall } from './helpers/release-fixture.mjs';

if (process.argv.includes('--final-integration')) {
  const { runFinalPwaIntegration } = await import('./helpers/pwa-final-integration.mjs');
  await runFinalPwaIntegration();
  process.exit(0);
}

// 1. Manifest validity & icon availability
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
assert.equal(manifest.name, 'APEXLANE');
assert.equal(manifest.short_name, 'APEXLANE');
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.orientation, 'landscape');
assert.equal(manifest.theme_color, '#10100E');
assert.equal(manifest.background_color, '#10100E');
assert.equal(manifest.start_url, './index.html');
assert.equal(manifest.scope, './');
assert.equal(manifest.icons.length, 4);
for (const ic of manifest.icons) {
  assert.ok(fs.existsSync(ic.src), `missing icon ${ic.src}`);
  assert.ok(fs.statSync(ic.src).size > 500, `empty icon ${ic.src}`);
}
assert.ok(manifest.icons.some(i => i.sizes === '192x192' && i.purpose === 'any'));
assert.ok(manifest.icons.some(i => i.sizes === '512x512' && i.purpose === 'any'));
assert.ok(manifest.icons.some(i => i.sizes === '192x192' && i.purpose === 'maskable'));
assert.ok(manifest.icons.some(i => i.sizes === '512x512' && i.purpose === 'maskable'));

// Verify the build's entire manifest against the bytes it will serve.
const scope = 'https://cgupta21.github.io/apexlane/';
const release = manifestOf(process.cwd());
assert.match(release.revision, /^[a-f0-9]{32}$/);
let totalCacheBytes = 0;
for (const [file, integrity] of Object.entries(release.files)) {
  assert.ok(!/^(src|tests|scripts|\.git)\//.test(file), 'development file leaked into the release');
  const bytes = fs.readFileSync(file);
  totalCacheBytes += bytes.length;
  assert.equal(integrity, 'sha256-' + createHash('sha256').update(bytes).digest('base64'), file);
}
assert.match(fs.readFileSync('index.html', 'utf8'), new RegExp('apexlane-release" content="' + release.revision));
console.log('PWA verified ' + Object.keys(release.files).length + ' assets (' + totalCacheBytes + ' bytes)');

const noticePath = 'THIRD-PARTY-NOTICES.md';
assert.ok(Object.hasOwn(release.files, noticePath));
const notices = fs.readFileSync(noticePath, 'utf8');
const noticeFiles = [...notices.matchAll(/\]\((licenses\/[\w-]+\.txt)\)/g)].map(match=>match[1]).sort();
assert.deepEqual(noticeFiles,[
  'archivo','earcut','eventemitter3','peerjs-js-binarypack','peerjs','sdp','three','webrtc-adapter',
].map(name=>'licenses/'+name+'.txt').sort());
for (const path of noticeFiles) {
  assert.ok(Object.hasOwn(release.files, path), path);
  const license = fs.readFileSync(path, 'utf8');
  assert.match(license, /copyright/i, path);
  assert.match(license, /disclaim|without warranty/i, path);
}
const sha = bytes=>createHash('sha256').update(bytes).digest('hex');
for (const path of ['libs/three.bundle.js','libs/peerjs.min.js','css/fonts.css']) {
  assert.ok(notices.includes('`'+path+'` | `'+sha(fs.readFileSync(path))+'`'), path);
}
const embeddedFonts = [...fs.readFileSync('css/fonts.css','utf8').matchAll(/base64,([\w+/=]+)\)/g)];
assert.equal(embeddedFonts.length,1);
const archivo = Buffer.from(embeddedFonts[0][1],'base64');
assert.equal(archivo.toString('ascii',0,4),'wOF2');
assert.ok(notices.includes('Decoded Archivo WOFF2 in `css/fonts.css` | `'+sha(archivo)+'`'));
console.log('Third-party inventory verified eight license texts and four artifact hashes');

const oldCache = 'apexlane-release:' + scope + ':' + '0'.repeat(32);
const ownCache = 'apexlane-release:' + scope + ':' + release.revision;
const foreignCache = 'apexlane-release:https://cgupta21.github.io/other/:' + '0'.repeat(32);
const oldEntries = new Map([['sentinel', true]]);
const cacheStore = new Map([[oldCache, oldEntries], [foreignCache, new Map()], ['unrelated-cache', new Map()]]);
const listeners = new Map();
let clients = [], skipCount = 0, claimed = false;
const worker = vm.createContext({
  self: {
    location: { origin: new URL(scope).origin },
    registration: { scope, active: null },
    addEventListener: (name, fn) => listeners.set(name, fn),
    skipWaiting: async () => { skipCount++; },
    clients: { claim: async () => { claimed = true; }, matchAll: async () => clients },
  },
  URL, Request, Response, MessageChannel, setTimeout, clearTimeout,
  caches: {
    open: async name => {
      if (!cacheStore.has(name)) cacheStore.set(name, new Map());
      const entries = cacheStore.get(name);
      return { put: async (key, value) => entries.set(key, value), match: async key => entries.get(key) };
    },
    keys: async () => [...cacheStore.keys()],
    match: async (key, options) => cacheStore.get(options.cacheName)?.get(key),
    delete: async key => cacheStore.delete(key),
  },
  fetch: async () => new Response('', { status: 404 }),
});
vm.runInContext(fs.readFileSync('sw.js', 'utf8'), worker);
function workerEvent(type, props = {}) {
  let pending;
  listeners.get(type)({ ...props, waitUntil: work => { pending = work; }, respondWith: work => { pending = work; } });
  return pending;
}
const sender = { url: scope + 'index.html' };
const message = type => workerEvent('message', { source: sender, data: { type, revision: release.revision } });

await assert.rejects(() => workerEvent('install'));
assert.equal(cacheStore.has(ownCache), false);
assert.equal(cacheStore.get(oldCache), oldEntries, 'failed install retains the previous release');
worker.fetch = async req => {
  const url = new URL(req.url);
  assert.equal(url.searchParams.get('rev'), release.revision);
  const file = url.pathname.slice('/apexlane/'.length);
  assert.equal(req.integrity, release.files[file]);
  return new Response(fs.readFileSync(file));
};
await workerEvent('install');
await workerEvent('activate');
assert.equal(claimed, true);
assert.equal(cacheStore.has(ownCache), true);
assert.equal(cacheStore.has(oldCache), true, 'claim does not evict an in-use release');
const nav = await workerEvent('fetch', { request: { method: 'GET', url: scope, mode: 'navigate' } });
assert.deepEqual(Buffer.from(await nav.arrayBuffer()), fs.readFileSync('index.html'), 'root navigation serves its own shell');

const raceTab = {
  ...sender, id: 'racing-tab',
  postMessage(data, ports) {
    if (data.type === 'APEX_RELEASE_PROBE') ports[0].postMessage({ revision: '0'.repeat(32), safe: false });
  },
};
clients = [raceTab];
await message('APEX_APPLY_UPDATE');
assert.equal(skipCount, 0, 'the waiting worker does not activate across a protected client');
await message('APEX_RELEASE_READY');
assert.equal(cacheStore.has(oldCache), true);
clients = [];
await Promise.all([message('APEX_APPLY_UPDATE'), message('APEX_APPLY_UPDATE')]);
assert.equal(skipCount, 1, 'the same waiting update activates once after the client closes');
await message('APEX_RELEASE_READY');
assert.equal(cacheStore.has(oldCache), false, 'obsolete cache is cleaned once safe');
assert.equal(cacheStore.has(ownCache), true);
assert.equal(cacheStore.has(foreignCache), true, 'another app scope is untouched');
assert.equal(cacheStore.has('unrelated-cache'), true, 'unrelated cache is untouched');

const pwaCode = fs.readFileSync('src/game/systems/pwa.js', 'utf8');
assert.ok(pwaCode.includes('isNetworkAvailable'));
assert.ok(pwaCode.includes('applySafePwaUpdate'));
const pageEvents = new Map();
let reloads = 0;
const oldController = { postMessage() {} }, newController = { postMessage() {} };
const registration = { addEventListener() {}, active: oldController, waiting: null };
const serviceWorker = {
  controller: oldController,
  register: async () => registration,
  addEventListener: (event, handler) => pageEvents.set(event, handler),
};
const toast = { hidden: true }, multiplayerButton = {
  classList: { toggle() {} }, setAttribute() {}, querySelector: () => null,
};
const client = vm.createContext({
  window: { isSecureContext: true, addEventListener() {} }, navigator: { serviceWorker, onLine: true },
  state: 'menu', finishCamT: 0, onlineRace: null, conn: null, peer: null, isHost: false, profileSaveIssue: '',
  document: { querySelector: () => ({ content: release.revision }), addEventListener() {} },
  location: { hostname: 'localhost', reload() { reloads++; } },
  $: id => ({ updateToast: toast, btnOnline: multiplayerButton, finishSheet: { classList: { contains: () => true } } }[id]),
  setTimeout, clearTimeout,
});
vm.runInContext(pwaCode, client);
client.initPwa();
await Promise.resolve();
for (const state of ['intro', 'countdown', 'racing', 'paused']) {
  client.state = state;
  assert.equal(client.pwaRaceProtected(), true, state);
}
client.state = 'finished';
client.finishCamT = 1;
assert.equal(client.pwaRaceProtected(), true, 'finish presentation');
client.finishCamT = 0;
client.onlineRace = { id: 'active-room' };
assert.equal(client.pwaRaceProtected(), true, 'online session');
client.onlineRace = null;
client.profileSaveIssue = 'pending write';
assert.equal(client.pwaRaceProtected(), true, 'unsaved career');
client.profileSaveIssue = '';
client.state = 'paused';
serviceWorker.controller = newController;
pageEvents.get('controllerchange')();
pageEvents.get('controllerchange')();
assert.equal(reloads, 0, 'a late protection change has a local reload guard');
client.state = 'menu';
client.showUpdateBannerIfSafe();
client.showUpdateBannerIfSafe();
assert.equal(reloads, 1, 'reloads once at the next safe point');

const runner = await browserRunner();
if (runner) {
  const engine = process.env.APEXLANE_ENGINE || 'chromium';
  const legacyRef = engine === 'chromium' ? process.env.APEXLANE_LEGACY_REF : undefined;
  const fixture = await releaseFixture(legacyRef);
  let browser;
  try {
    assert.notEqual(fixture.revisions.a, fixture.revisions.b, 'real asset changes produce a new revision');
    browser = await runner[engine].launch(engine === 'chromium' ? chromiumOptions(process.env.APEXLANE_CHROME) : { headless: true });
    const context = await browser.newContext({ viewport: { width: 844, height: 470 }, reducedMotion: 'reduce' });
    const menu = await installedPage(context, fixture);
    await assertCurrentRelease(menu, 'a', fixture.revisions.a);
    await menu.evaluate(() => {
      localStorage.setItem('apexlane.records.v1', JSON.stringify({ testRec: 12.3 }));
      return caches.open('unrelated-test-cache');
    });

    fixture.setOffline(true);
    await context.setOffline(true);
    await menu.reload({ waitUntil: 'load' });
    await assertCurrentRelease(menu, 'a', fixture.revisions.a);
    assert.match(await menu.evaluate(() => localStorage.getItem('apexlane.records.v1')), /12\.3/);
    await menu.click('.cinema-nav [data-go="multi"]');
    assert.equal(await menu.locator('#btnOnline').getAttribute('aria-disabled'), 'true');
    await menu.screenshot();
    await menu.click('.cinema-back');
    fixture.setOffline(false);
    await context.setOffline(false);

    for (const failure of ['missing', 'skew', 'interrupted']) {
      fixture.publish('b', failure);
      assert.equal(await watchInstall(menu), 'redundant', failure);
      assert.equal(await menu.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting), false);
      await assertCurrentRelease(menu, 'a', fixture.revisions.a);
    }

    fixture.publish('a');
    const race = await installedPage(context, fixture);
    await race.bringToFront();
    await race.click('.cinema-nav [data-go="play"]');
    await race.click('#btnSingle');
    await race.locator('#countdown').waitFor({ state: 'visible' });
    await race.evaluate(() => window.releaseFixture.fastCountdown());
    await race.waitForFunction(() => window.releaseFixture.status().state === 'racing');
    await race.click('#btnPause');
    await race.waitForFunction(() => window.releaseFixture.status().state === 'paused');
    const before = await observedRelease(race);

    fixture.publish('b');
    assert.equal(await watchInstall(menu), 'installed');
    const reopened = await installedPage(context, fixture);
    await assertCurrentRelease(reopened, 'a', fixture.revisions.a);
    await menu.locator('#updateToast').waitFor({state:'visible'});
    await reopened.locator('#updateToast').waitFor({state:'visible'});
    // Two independent menu tabs request the same update, then the first closes.
    await Promise.all([menu, reopened].map(page => page.evaluate(() => document.querySelector('#btnApplyUpdate').click())));
    await reopened.waitForFunction(() => document.querySelector('#pwaUpdateStatus').textContent.includes('queued'));
    await menu.close();
    assert.equal((await observedRelease(race)).started, before.started);
    assert.equal(await race.evaluate(() => window.releaseFixture.status().state), 'paused');
    assert.equal(await race.evaluate(async () => (await navigator.serviceWorker.getRegistration()).waiting.state), 'installed');

    await race.bringToFront();
    await race.click('#btnResume');
    await race.waitForFunction(() => window.releaseFixture.status().state === 'racing');
    assert.equal(await race.locator('#updateToast').isVisible(), false);
    assert.equal((await observedRelease(race)).started, before.started);
    await race.click('#btnPause');
    await race.click('#btnQuit');
    await assertCurrentRelease(reopened, 'b', fixture.revisions.b);
    await assertCurrentRelease(race, 'b', fixture.revisions.b);
    assert.notEqual((await observedRelease(race)).started, before.started);
    await reopened.waitForFunction(async old => !(await caches.keys()).some(key => key.endsWith(old)), fixture.revisions.a);
    assert.ok(await reopened.evaluate(async () => (await caches.keys()).includes('unrelated-test-cache')));

    fixture.setOffline(true);
    await context.setOffline(true);
    await reopened.reload({ waitUntil: 'load' });
    await assertCurrentRelease(reopened, 'b', fixture.revisions.b);
    assert.match(await reopened.evaluate(() => localStorage.getItem('apexlane.records.v1')), /12\.3/);
    if (engine === 'chromium') {
      fixture.setOffline(false);
      await context.setOffline(false);
      await reopened.click('.cinema-nav [data-go="profile"]');
      const beforeSave = await reopened.evaluate(() => localStorage.getItem('apexlane.profile.v1'));
      await reopened.evaluate(() => {
        const setItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (key === 'apexlane.profile.v1' || key === 'apexlane.records.v1') {
            throw new DOMException('Fixture storage quota', 'QuotaExceededError');
          }
          return setItem.call(this, key, value);
        };
        window.restoreCareerWrites = () => { Storage.prototype.setItem = setItem; };
      });
      await reopened.locator('#profileImportFile').setInputFiles({
        name: 'nine-races.json', mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({ version: 1, stats: { racesStarted: 9 } })),
      });
      await reopened.waitForFunction(() => document.querySelector('#profileIOStatus').textContent === 'Profile imported for this session.');
      assert.equal(await reopened.evaluate(() => localStorage.getItem('apexlane.profile.v1')), beforeSave);
      await reopened.locator('#profileSaveStatus').waitFor();
      const exportEvent = reopened.waitForEvent('download');
      await reopened.click('#btnProfileExport');
      const exported = await exportEvent;
      const backup = JSON.parse(fs.readFileSync(await exported.path(), 'utf8'));
      assert.equal(backup.stats.racesStarted, 9);
      await exported.delete();
      await reopened.evaluate(() => window.restoreCareerWrites());
      await reopened.click('#btnProfileRetry');
      assert.equal(await reopened.locator('#profileIOStatus').textContent(), 'Career progress saved.');
      await reopened.reload({waitUntil:'load'});
      await assertCurrentRelease(reopened, 'b', fixture.revisions.b);
      assert.equal(await reopened.evaluate(() => JSON.parse(localStorage.getItem('apexlane.profile.v1')).stats.racesStarted), 9);
      console.log('Chromium quota reproduction: session-only import, export of nine starts, retry, and durable reload PASSED');
    }
    if (legacyRef) {
      fixture.publish('legacy');
      const legacy = await browser.newContext({ viewport: { width: 844, height: 470 } });
      const original = await legacy.newPage();
      await original.goto(fixture.url + 'index.html');
      await original.waitForFunction(() => !!navigator.serviceWorker.controller && !!document.querySelector('#game canvas'));
      fixture.publish('b', 'missing');
      assert.equal(await watchInstall(original), 'redundant');
      const reopenedLegacy = await legacy.newPage();
      await reopenedLegacy.goto(fixture.url + 'index.html');
      await reopenedLegacy.waitForFunction(() => !document.querySelector('meta[name="apexlane-release"]') &&
        !!document.querySelector('#game canvas'), null, { timeout: 40000 });
      assert.equal(await reopenedLegacy.locator('#errbox').isVisible(), false);
      fixture.publish('b');
      assert.equal(await watchInstall(original), 'installed');
      await Promise.all([reopenedLegacy.close(), original.close()]);
      const migrated = await legacy.newPage();
      await migrated.goto(fixture.url + 'index.html');
      await assertCurrentRelease(migrated, 'b', fixture.revisions.b);
      await migrated.waitForFunction(() => !!navigator.serviceWorker.controller);
      await legacy.close();
      console.log('Chromium legacy worker: failed update retained the original shell, then native activation upgraded after tabs closed');
    }
    console.log(engine + ' /apexlane/ A → B, missing/skew/interrupted installs, multi-tab pause/resume, and offline reload: PASSED');
  } finally {
    await browser?.close();
    await fixture.close();
  }
}
console.log('pwa-regression.mjs: ALL PASSED');
