import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, appendFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { basename, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const mime = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
};
export async function browserRunner() {
  if (!process.env.APEXLANE_PLAYWRIGHT) return null;
  return import(pathToFileURL(resolve(process.env.APEXLANE_PLAYWRIGHT)).href);
}

export function chromiumOptions(executablePath) {
  return {
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    ...(executablePath ? { executablePath } : {}),
  };
}

export function manifestOf(dir) {
  const worker = readFileSync(join(dir, 'sw.js'), 'utf8');
  return JSON.parse(worker.match(/\/\* release:begin \*\/ (.*?) \/\* release:end \*\//)[1]);
}

export async function releaseFixture(legacyRef, { productionA = false, nativeProbe } = {}) {
  const workspace = mkdtempSync(join(tmpdir(), 'apexlane-phase21b-'));
  const variants = ['a', 'b'];
  for (const marker of variants) {
    const dir = join(workspace, marker);
    for (const name of ['assets', 'css', 'index.html', 'js', 'libs', 'licenses', 'manifest.webmanifest', 'scripts', 'src', 'sw.js', 'THIRD-PARTY-NOTICES.md']) {
      cpSync(join(root, name), join(dir, name), { recursive: true });
    }
    if (marker === 'a' && productionA) continue;
    const shell = join(dir, 'index.html');
    writeFileSync(shell, readFileSync(shell, 'utf8').replace('</head>', '<meta name="fixture-release" content="' + marker + '"></head>'));
    appendFileSync(join(dir, 'css/base.css'), '\n:root{--fixture-release:' + marker + '}\n');
    const instrumentation = '\nwindow.releaseFixture = {\n' +
      'marker:' + JSON.stringify(marker) + ', status:()=>({state,mode,dist:P.dist,id:onlineRace?.id,goAt:onlineRace?.goAt,' +
      'channel:conn?.dataChannel?.readyState,ice:conn?.peerConnection?.iceConnectionState,result:onlineRace?.result,' +
      'profile:profile.history.filter(h=>h.mode==="online"),error:$("errbox").textContent,status:$("onlineStatus").textContent}),\n' +
      'fastCountdown:()=>{ if(mode!=="online"){skipIntro();if(state==="countdown")countdownT=0.005;} },\n' +
      'nearFinish:()=>{P.dist=RACE_DIST-0.03;P.speed=25;},\n' +
      'placeBotsAtFinish:()=>bots.forEach(b=>{b.dist=RACE_DIST-0.03;b.speed=30;}),\n' +
      'selectCar:index=>{selCar=index;selColor=0;setPlayerCar();},\n' +
      'holdInteraction:()=>{const player=updatePlayer,bot=updateBots,reward=rewardPickup; const awards=[];' +
      'updatePlayer=()=>{};updateBots=()=>{};rewardPickup=()=>{const before=P.score;reward();awards.push([P.nitro,P.score-before])};' +
      'bots.forEach((b,i)=>Object.assign(b,{dist:650+i*30,x:-1.5,speed:0,vx:0}));' +
      'return {pose:pose=>Object.assign(P,pose),bot:(i,pose)=>Object.assign(bots[i],pose),' +
      'pickup:(i,pose)=>Object.assign(pickups[i],pose),' +
      'state:()=>({dist:P.dist,speed:P.speed,nitro:P.nitro,impacts:onlineRace.interactions.appliedImpact,' +
      'guestSeq:onlineRace.lastPosition?.seq,guestDist:onlineRace.lastPosition?.dist,' +
      'damage:bots.map(b=>damageChannels(b)),owners:pickups.map(p=>p.owner),awards}),' +
      'release:()=>{updatePlayer=player;updateBots=bot;rewardPickup=reward;}};}\n' +
      '};\n' + (marker === 'a' && nativeProbe ? '(' + nativeProbe.toString() + ')();\n' : '');
    appendFileSync(join(dir, 'src/game/core/boot.js'), instrumentation);
    const build = spawnSync(process.execPath, ['scripts/build.mjs'], { cwd: dir, encoding: 'utf8', windowsHide: true });
    if (build.status !== 0) throw new Error(build.stderr || build.error?.message || 'Fixture build failed');
    if (marker === 'a' && nativeProbe) {
      const production = readFileSync(join(root, 'js/game.bundle.js'), 'utf8');
      const close = production.lastIndexOf('},30);');
      const measured = readFileSync(join(dir, 'js/game.bundle.js'), 'utf8');
      if (close<0 || measured !== production.slice(0, close) + instrumentation + production.slice(close)) {
        throw new Error('Native WebRTC fixture differs from the production bundle beyond test instrumentation');
      }
    }
  }
  const manifests = Object.fromEntries(variants.map(marker => [marker, manifestOf(join(workspace, marker))]));
  const revisions = Object.fromEntries(variants.map(marker => [marker, manifests[marker].revision]));
  if (legacyRef) {
    const dir = join(workspace, 'legacy');
    cpSync(join(workspace, 'a'), dir, { recursive: true });
    for (const file of ['index.html', 'sw.js', 'js/game.bundle.js']) {
      const old = spawnSync('git', ['show', legacyRef + ':' + file], { cwd: root, windowsHide: true });
      if (old.status !== 0) throw new Error('Could not read legacy fixture: ' + file);
      writeFileSync(join(dir, file), old.stdout);
    }
  }
  let release = 'a', failure = '', offline = false;
  const hits = [];
  let relay;
  const server = createServer((req, res) => {
    if (offline) { req.socket.destroy(); return; }
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/relay/peerjs/id') {
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }).end(randomUUID());
      return;
    }
    if (!url.pathname.startsWith('/apexlane/')) { res.writeHead(404).end(); return; }
    const rel = url.pathname.slice('/apexlane/'.length) || 'index.html';
    const dir = join(workspace, release);
    const file = resolve(dir, rel);
    if (!file.startsWith(dir + sep)) { res.writeHead(404).end(); return; }
    hits.push([release, rel, url.searchParams.get('rev'), failure]);
    if (release === 'b' && url.searchParams.get('rev') === revisions.b && rel === 'css/base.css') {
      if (failure === 'missing') { res.writeHead(404).end(); return; }
      if (failure === 'interrupted') { req.socket.destroy(); return; }
    }
    try {
      const response = release === 'b' && failure === 'skew' && rel === 'css/base.css'
        ? join(workspace, 'a', rel) : file;
      res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(readFileSync(response));
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const port = server.address().port;
  async function stopHttp() {
    if (!server.listening) return;
    const closed = new Promise((ok, fail) => server.close(error => error ? fail(error) : ok()));
    server.closeAllConnections();
    await closed;
  }
  return {
    url: 'http://127.0.0.1:' + port + '/apexlane/',
    manifests, revisions, productionRevision: manifestOf(root).revision, hits,
    startRelay(WebSocketServer) {
      relay = new WebSocketServer({ server, path: '/relay/peerjs', maxPayload: 65536 });
      const peers = new Map(), signalTypes = [];
      relay.on('connection', (socket, request) => {
        const id = new URL(request.url, 'http://localhost').searchParams.get('id');
        peers.set(id, socket);
        socket.on('close', () => peers.delete(id));
        socket.on('message', body => {
          const message = JSON.parse(body.toString());
          if (['OFFER', 'ANSWER', 'CANDIDATE', 'LEAVE'].includes(message.type)) {
            signalTypes.push(message.type);
            peers.get(message.dst)?.send(JSON.stringify({ ...message, src: id }));
          }
        });
        signalTypes.push('OPEN');
        socket.send(JSON.stringify({ type: 'OPEN' }));
      });
      return signalTypes;
    },
    publish(marker, problem = '') { release = marker; failure = problem; },
    setOffline(value) { offline = value; if (value) server.closeAllConnections(); },
    stopHttp,
    async startHttp() {
      await new Promise((ok, fail) => {
        server.once('error', fail);
        server.listen(port, '127.0.0.1', () => {
          server.removeListener('error', fail);
          ok();
        });
      });
    },
    async close() {
      if (relay) {
        for (const client of relay.clients) client.terminate();
        await new Promise(ok => relay.close(ok));
      }
      await stopHttp();
      // The path comes directly from this test's mkdtemp and is never shared with a browser profile.
      if (resolve(workspace) !== workspace || !basename(workspace).startsWith('apexlane-phase21b-') ||
          !workspace.startsWith(resolve(tmpdir()) + sep)) throw new Error('Unexpected fixture path');
      rmSync(workspace, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    },
  };
}

export async function watchInstall(page) {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return new Promise((resolve, reject) => {
      let pending = true, attemptTimer;
      const watched = new Set();
      const timer = setTimeout(() => finish(reject, new Error('Worker install state timed out')), 45000);
      function finish(callback, value) {
        pending = false;
        clearTimeout(timer);
        clearTimeout(attemptTimer);
        registration.removeEventListener('updatefound', observe);
        callback(value);
      }
      function observe() {
        if (!pending) return;
        const worker = registration.installing || registration.waiting;
        if (!worker || watched.has(worker)) return;
        watched.add(worker);
        function changed() {
          if (worker.state === 'installed' || worker.state === 'redundant') {
            worker.removeEventListener('statechange', changed);
            if (pending) finish(resolve, worker.state);
          }
        }
        worker.addEventListener('statechange', changed);
        changed();
      }
      async function request() {
        try {
          await registration.update();
          observe();
          if (pending && !watched.size) attemptTimer = setTimeout(request, 1000);
        } catch (error) {
          if (pending) finish(reject, error);
        }
      }
      registration.addEventListener('updatefound', observe);
      observe();
      if (pending) request();
    });
  });
}

export async function installedPage(context, fixture) {
  const page = await context.newPage();
  await page.goto(fixture.url + 'index.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => !!window.releaseFixture && !!navigator.serviceWorker.controller, null, { timeout: 60000 });
  return page;
}

export async function observedRelease(page) {
  return page.evaluate(() => ({
    revision: document.querySelector('meta[name="apexlane-release"]').content,
    html: document.querySelector('meta[name="fixture-release"]').content,
    css: getComputedStyle(document.documentElement).getPropertyValue('--fixture-release').trim(),
    script: window.releaseFixture.marker,
    started: performance.timeOrigin,
  }));
}

export async function assertCurrentRelease(page, marker, revision) {
  await page.waitForFunction(expected => {
    return document.querySelector('meta[name="apexlane-release"]')?.content === expected.revision &&
      document.querySelector('meta[name="fixture-release"]')?.content === expected.marker &&
      getComputedStyle(document.documentElement).getPropertyValue('--fixture-release').trim() === expected.marker &&
      window.releaseFixture?.marker === expected.marker;
  }, { marker, revision }, { timeout: 45000 });
}
