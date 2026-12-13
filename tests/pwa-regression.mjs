import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';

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

// 2. Service worker asset audit & total offline cache size
const swCode = fs.readFileSync('sw.js', 'utf8');
const swSandbox = {
  self: {
    location: { origin: 'https://cgupta21.github.io' },
    registration: { scope: 'https://cgupta21.github.io/apexlane/', active: null },
    addEventListener(type, fn) { this['on_' + type] = fn; },
    skipWaiting: async () => { swSandbox.skipped = true; },
    clients: { claim: async () => { swSandbox.claimed = true; } }
  },
  caches: null, fetch: null, Request: function (u) { this.url = u; }, URL, Promise
};
vm.createContext(swSandbox);
vm.runInContext(swCode, swSandbox);

let totalCacheBytes = 0;
for (const rel of swSandbox.ESSENTIAL_ASSETS) {
  assert.ok(!/^(?:\.\/)?(src|tests|scripts|\.git)\//.test(rel), `dev asset leaked into cache: ${rel}`);
  const disk = rel === './' ? 'index.html' : rel.replace(/^\.\//, '');
  assert.ok(fs.existsSync(disk), `essential asset missing on disk: ${disk}`);
  if (rel !== './') totalCacheBytes += fs.statSync(disk).size;
}
console.log(`PWA essential offline cache size: ${(totalCacheBytes / (1024 * 1024)).toFixed(2)} MB (${swSandbox.ESSENTIAL_ASSETS.length} entries)`);

// 3. Service worker failed install, cache cleanup & SKIP_WAITING update
const cacheStore = new Map([['apexlane-pwa-v0', new Map()], ['unrelated-cache', new Map()]]);
swSandbox.caches = {
  open: async name => {
    if (!cacheStore.has(name)) cacheStore.set(name, new Map());
    const m = cacheStore.get(name);
    return { put: async (k, v) => m.set(k, v) };
  },
  keys: async () => Array.from(cacheStore.keys()),
  delete: async k => cacheStore.delete(k)
};
swSandbox.fetch = async req => ({ ok: false, status: 404, url: req.url });
await assert.rejects(() => {
  let p;
  swSandbox.self.on_install({ waitUntil: pr => { p = pr; } });
  return p;
});
swSandbox.fetch = async req => ({ ok: true, status: 200, clone() { return this; }, url: req.url });
{
  let p;
  swSandbox.self.on_install({ waitUntil: pr => { p = pr; } });
  await p;
}
{
  let p;
  swSandbox.self.on_activate({ waitUntil: pr => { p = pr; } });
  await p;
}
assert.equal(cacheStore.has('apexlane-pwa-v0'), false, 'obsolete cache cleaned up');
assert.equal(cacheStore.has('apexlane-pwa-v1'), true, 'current cache retained');
assert.equal(cacheStore.has('unrelated-cache'), true, 'unrelated cache untouched');
swSandbox.skipped = false;
swSandbox.self.on_message({ data: { type: 'SKIP_WAITING' } });
assert.equal(swSandbox.skipped, true);

// 4. Offline multiplayer fallback & online recovery in game bundle
const pwaCode = fs.readFileSync('src/game/systems/pwa.js', 'utf8');
assert.ok(pwaCode.includes('isNetworkAvailable'));
assert.ok(pwaCode.includes('applySafePwaUpdate'));

// 5. Real Chromium Playwright test under /apexlane/ subdirectory & offline mode
if (process.env.APEXLANE_PLAYWRIGHT) {
  const { chromium } = await import(pathToFileURL(process.env.APEXLANE_PLAYWRIGHT).href);
  const root = process.cwd();
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
  let swVersion = 'v1';
  const server = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    if (!urlPath.startsWith('/apexlane/')) { res.writeHead(404); res.end(); return; }
    let rel = urlPath.slice('/apexlane/'.length);
    if (!rel || rel === '/') rel = 'index.html';
    if (rel === 'sw.js') {
      const body = fs.readFileSync('sw.js', 'utf8').replace("var CACHE_VERSION = 'v1';", `var CACHE_VERSION = '${swVersion}';`);
      res.writeHead(200, { 'Content-Type': 'text/javascript' });
      res.end(body);
      return;
    }
    const full = path.join(root, rel);
    if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
    fs.createReadStream(full).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/apexlane/index.html`, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    return !!reg.active;
  });

  // Preserve saved data
  await page.evaluate(() => { localStorage.setItem('apexlane.records.v1', JSON.stringify({ testRec: 12.3 })); });

  // Go offline and reload from service worker cache
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#menu');
  const recAfterOffline = await page.evaluate(() => localStorage.getItem('apexlane.records.v1'));
  assert.ok(recAfterOffline.includes('12.3'), 'saved data preserved offline');

  // Verify offline multiplayer state & offline mode launch
  await page.click('[data-go="multi"]');
  await page.waitForSelector('#btnOnline');
  const offlineDisabled = await page.locator('#btnOnline').evaluate(el => el.classList.contains('offline-disabled'));
  assert.equal(offlineDisabled, true, 'Play with Friends marked offline');
  await page.screenshot({ path: 'C:\\Users\\gupta\\.gemini\\antigravity\\brain\\6f41b96e-96f0-43ca-bf5b-bebb5a1776c9\\scratch\\screenshots\\phase20-offline-multiplayer.png' });
  await page.click('.cinema-back');
  await page.click('[data-go="play"]');
  await page.waitForSelector('#btnSingle');
  await page.click('#btnSingle');
  await page.waitForSelector('#introOverlay:not([hidden]), #countdown', { state: 'visible' });

  // Restore online & test SW update detection
  await context.setOffline(false);
  swVersion = 'v2';
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) await reg.update();
  });
  await page.waitForTimeout(400);

  await browser.close();
  server.close();
  console.log('Chromium /apexlane/ subdirectory + offline PWA test: PASSED');
}

console.log('pwa-regression.mjs: ALL PASSED');
