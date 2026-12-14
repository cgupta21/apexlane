import assert from 'node:assert/strict';
import { assertCurrentRelease, browserRunner, releaseFixture, watchInstall } from './release-fixture.mjs';

const productionRevision = 'd550b9e8c1a7876b73674b6abfbefc02';
const modes = [
  ['Free Run', 'btnSingle'], ['Classic Race', 'btnBots'], ['Time Trial', 'btnTimeTrial'],
  ['Elimination', 'btnElimination'], ['Drift Challenge', 'btnDriftChallenge'],
];

async function verifyCache(page, manifest) {
  assert.equal(Object.keys(manifest.files).length, 36);
  const observed = await page.evaluate(async ({revision, files}) => {
    const {scope} = await navigator.serviceWorker.ready;
    const cache = await caches.open('apexlane-release:' + scope + ':' + revision);
    const marker = await cache.match(new URL('./.apexlane-release-ready', scope));
    const keys = await cache.keys();
    const mismatches = [];
    for (const [path, expected] of Object.entries(files)) {
      const response = await cache.match(new URL('./' + path + '?rev=' + revision, scope));
      if (!response?.ok) { mismatches.push(path + ' missing'); continue; }
      const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
      if ('sha256-' + btoa(String.fromCharCode(...new Uint8Array(digest))) !== expected) mismatches.push(path);
    }
    return {marker:await marker?.text(), count:keys.length, mismatches};
  }, manifest);
  assert.deepEqual(observed, {marker:manifest.revision, count:37, mismatches:[]});
}

async function ready(page, revision) {
  await page.waitForFunction(revision => !!navigator.serviceWorker.controller &&
    !!document.querySelector('#game canvas') && typeof Peer === 'function' &&
    document.querySelector('meta[name="apexlane-release"]')?.content === revision, revision);
  assert.equal(await page.locator('#errbox').isVisible(), false);
}

async function readCareer(page) {
  return page.evaluate(() => {
    const profile = JSON.parse(localStorage.getItem('apexlane.profile.v1'));
    return {starts:profile.stats.racesStarted, history:profile.history,
      graphics:JSON.parse(localStorage.getItem('apexlane.graphics.v1')),
      cinematic:localStorage.getItem('apexlane.cinematic.v1')};
  });
}

async function startRace(page, id, drive) {
  await page.click('.cinema-nav [data-go="play"]');
  await page.click('#' + id);
  await page.locator('#countdown').waitFor({state:'visible'});
  await page.locator('#countdown').waitFor({state:'hidden'});
  await page.locator('#hud.on #btnPause').waitFor();
  if (drive) {
    await page.keyboard.down('w');
    try { await page.waitForFunction(() => Number(document.querySelector('#speedNum').textContent) > 0); }
    finally { await page.keyboard.up('w'); }
  }
}

async function pause(page) {
  await page.click('#btnPause');
  await page.locator('#pauseSheet.open').waitFor();
}

async function tab(context, fixture) {
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.goto(fixture.url, {waitUntil:'load', timeout:20000});
  return page;
}

export async function runFinalPwaIntegration() {
  const runner = await browserRunner();
  assert.ok(runner, 'set APEXLANE_PLAYWRIGHT to the installed browser runner');
  const fixture = await releaseFixture(undefined, {productionA:true});
  let browser;
  try {
    assert.equal(fixture.revisions.a, productionRevision);
    assert.notEqual(fixture.revisions.b, fixture.revisions.a);
    browser = await runner.chromium.launch({headless:true, args:['--enable-unsafe-swiftshader'],
      executablePath:process.env.APEXLANE_CHROME, timeout:20000});
    const context = await browser.newContext({viewport:{width:800,height:460}, reducedMotion:'reduce'});
    const errors = [];
    context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
    const menu = await tab(context, fixture);
    await ready(menu, productionRevision);
    await verifyCache(menu, fixture.manifests.a);
    const renderer = await menu.locator('#game canvas').evaluate(canvas => {
      const gl = canvas.getContext('webgl2'), debug = gl.getExtension('WEBGL_debug_renderer_info');
      return gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL || gl.RENDERER);
    });
    console.log('Chromium', browser.version(), renderer, 'production revision', productionRevision);
    console.log('PASS production cache revision and all 36 asset hashes');

    await menu.click('.cinema-nav [data-go="settings"]');
    await menu.click('[data-stab="graphics"]');
    await menu.click('[data-gfxq="low"]');
    await menu.click('[data-gfxfps="30"]');
    await menu.click('[data-cin="off"]');
    await menu.click('.cinema-back');
    await menu.evaluate(() => caches.open('unrelated-test-cache'));

    await fixture.stopHttp();
    await assert.rejects(fetch(fixture.url, {signal:AbortSignal.timeout(3500)}));
    await context.setOffline(true);
    await menu.reload({waitUntil:'load'});
    await ready(menu, productionRevision);
    console.log('PASS complete offline reload with the HTTP listener closed');
    for (const [name, id] of modes) {
      await startRace(menu, id, true);
      await pause(menu);
      if (id === 'btnSingle') {
        await menu.click('#btnEndRun');
        await menu.locator('#finishSheet.open').waitFor();
        await menu.click('#btnFinishMenu');
      } else await menu.click('#btnQuit');
      await menu.locator('.cinema-nav').waitFor();
      console.log('PASS offline mode', name);
    }
    const beforeUpgrade = await readCareer(menu);
    assert.equal(beforeUpgrade.starts, modes.length);
    assert.deepEqual(beforeUpgrade.history.map(row => [row.mode, row.status]), [['single', 'finished']]);
    assert.equal(beforeUpgrade.graphics.quality, 'low');
    assert.equal(beforeUpgrade.graphics.fpsLimit, 30);
    assert.equal(beforeUpgrade.cinematic, 'off');
    await menu.click('.cinema-nav [data-go="multi"]');
    assert.equal(await menu.locator('#btnOnline').getAttribute('aria-disabled'), 'true');
    await menu.locator('#btnOnline').click({force:true});
    await menu.click('#btnHost');
    assert.match(await menu.locator('#onlineStatus').textContent(), /offline.*create/);
    await menu.fill('#joinCode', 'ABC234');
    await menu.click('#btnJoin');
    assert.match(await menu.locator('#onlineStatus').textContent(), /offline.*join/);
    await menu.click('#btnOnlineClose');
    await fixture.startHttp();
    await context.setOffline(false);
    await menu.waitForFunction(() => document.querySelector('#btnOnline').getAttribute('aria-disabled') === 'false');
    await menu.click('#btnOnline');
    assert.equal(await menu.locator('#onlineSheet').isVisible(), true);
    assert.equal(await menu.locator('#onlineStatus').textContent(), '');
    await menu.click('#btnOnlineClose');
    await menu.click('.cinema-back');
    console.log('PASS offline host/join guard and online room UI recovery');

    const menuEpoch = () => menu.evaluate(() => performance.timeOrigin);
    const originalMenu = await menuEpoch();
    fixture.publish('b', 'missing');
    assert.equal(await watchInstall(menu), 'redundant');
    assert.equal(await menu.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting), false);
    assert.equal(await menu.evaluate(async revision => (await caches.keys()).some(key => key.endsWith(revision)), fixture.revisions.b), false);
    await ready(menu, productionRevision);
    assert.equal(await menuEpoch(), originalMenu);
    assert.deepEqual(await readCareer(menu), beforeUpgrade);
    console.log('PASS failed install keeps the production controller, page and saved data');

    fixture.publish('a');
    const race = await tab(context, fixture);
    await ready(race, productionRevision);
    const originalRace = await race.evaluate(() => {
      window.updateProbes = [];
      navigator.serviceWorker.addEventListener('message', event => {
        if (event.data?.type !== 'APEX_RELEASE_PROBE') return;
        window.updateProbes.push(document.querySelector('#pauseSheet.open') ? 'paused' : 'active');
      });
      return performance.timeOrigin;
    });
    const navigations = { menu:0, race:0 };
    for (const [name, page] of [['menu', menu], ['race', race]]) {
      page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations[name]++; });
    }
    await startRace(race, 'btnSingle', false);
    fixture.publish('b');
    assert.equal(await watchInstall(menu), 'installed');
    await menu.locator('#btnApplyUpdate').waitFor();
    await menu.evaluate(() => document.querySelector('#btnApplyUpdate').click());
    await menu.waitForFunction(() => document.querySelector('#pwaUpdateStatus').textContent.includes('queued'));
    await race.bringToFront();
    await race.waitForFunction(() => window.updateProbes.includes('active'));
    await ready(race, productionRevision);
    assert.deepEqual(navigations, {menu:0, race:0});
    console.log('PASS cross-tab update deferred during active Free Run');
    await pause(race);
    await race.waitForFunction(() => window.updateProbes.includes('paused'));
    assert.equal(await race.evaluate(() => performance.timeOrigin), originalRace);
    assert.equal(await menuEpoch(), originalMenu);
    assert.equal(await race.evaluate(async () => (await navigator.serviceWorker.getRegistration()).waiting?.state), 'installed');
    console.log('PASS worker probes and preserves the paused race');
    await race.click('#btnResume');
    await race.locator('#pauseSheet').waitFor({state:'hidden'});
    await ready(race, productionRevision);
    assert.deepEqual(navigations, {menu:0, race:0});
    await pause(race);
    await race.click('#btnQuit');
    await assertCurrentRelease(menu, 'b', fixture.revisions.b);
    await assertCurrentRelease(race, 'b', fixture.revisions.b);
    assert.deepEqual(navigations, {menu:1, race:1});
    await race.waitForFunction(async old => !(await caches.keys()).some(key => key.endsWith(old)), productionRevision);
    assert.equal(await race.evaluate(async () => (await caches.keys()).includes('unrelated-test-cache')), true);
    await verifyCache(race, fixture.manifests.b);
    console.log('PASS one activation and reload per tab, matching HTML/CSS/JS, obsolete cache evicted', fixture.revisions.b);

    await menu.close();
    await fixture.stopHttp();
    await context.setOffline(true);
    await race.reload({waitUntil:'load'});
    await assertCurrentRelease(race, 'b', fixture.revisions.b);
    await ready(race, fixture.revisions.b);
    assert.deepEqual(await readCareer(race), {...beforeUpgrade, starts:beforeUpgrade.starts + 1});
    assert.deepEqual(errors, []);
    console.log('PASS post-update offline reload preserves graphics, cinematic preferences and career starts');
  } finally {
    try { await browser?.close(); }
    finally { await fixture.close(); }
  }
}
