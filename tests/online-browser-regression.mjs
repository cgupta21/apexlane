import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { observeNativeRace } from './helpers/native-race-probe.mjs';
import {
  assertCurrentRelease, browserRunner, chromiumOptions, installedPage,
  observedRelease, releaseFixture, watchInstall,
} from './helpers/release-fixture.mjs';

const runner = await browserRunner();
const chromePath = process.env.APEXLANE_CHROME;
const edgePath = process.env.APEXLANE_EDGE;
const expectedRelease = process.env.APEXLANE_EXPECTED_RELEASE;
if (!runner || !chromePath || !edgePath) {
  console.log('online-browser-regression.mjs: SKIPPED (set APEXLANE_PLAYWRIGHT, APEXLANE_CHROME and APEXLANE_EDGE)');
} else {
  const fixture = await releaseFixture(undefined, {nativeProbe:observeNativeRace});
  let chrome, edge, edgeProcess, edgeProfile;
  try {
    if(expectedRelease) assert.equal(fixture.productionRevision,expectedRelease);
    console.log('Native WebRTC production base',fixture.productionRevision,'instrumented release',fixture.revisions.a);
    // Reuse the WebSocket server already shipped with this test runner.
    const require = createRequire(import.meta.url);
    const runnerDir = dirname(resolve(process.env.APEXLANE_PLAYWRIGHT));
    const coreDir = require(join(runnerDir, 'package.json')).name === 'playwright-core'
      ? runnerDir : dirname(require.resolve('playwright-core/package.json', { paths: [runnerDir] }));
    const { wsServer } = require(join(coreDir, 'lib/utilsBundle.js'));
    const signalTypes = fixture.startRelay(wsServer);
    const chromeOptions = chromiumOptions(chromePath);
    chromeOptions.args = ['--enable-unsafe-swiftshader','--disable-features=WebRtcHideLocalIpsWithMdns','--allow-loopback-in-peer-connection'];
    chrome = await runner.chromium.launch(chromeOptions);
    edgeProfile = await mkdtemp(join(tmpdir(), 'apexlane-edge-'));
    edgeProcess = spawn(edgePath, [
      '--headless=new', '--no-sandbox', '--remote-debugging-port=0',
      '--user-data-dir=' + edgeProfile, '--no-first-run', '--no-default-browser-check',
      '--disable-background-networking', '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding', '--enable-unsafe-swiftshader',
      '--disable-features=WebRtcHideLocalIpsWithMdns', '--allow-loopback-in-peer-connection', 'about:blank',
    ], { windowsHide: true, stdio: 'ignore' });
    let port;
    for (let attempt = 0; attempt < 100 && !port; attempt++) {
      const file = await readFile(join(edgeProfile, 'DevToolsActivePort'), 'utf8').catch(() => '');
      port = Number(file.split('\n')[0]);
      if (!port) await delay(100);
    }
    assert.ok(port, 'Edge exposed its temporary CDP endpoint');
    edge = await runner.chromium.connectOverCDP('http://127.0.0.1:' + port);
    const options = { viewport: { width: 760, height: 430 }, reducedMotion: 'reduce' };
    const hostContext = await chrome.newContext(options), guestContext = edge.contexts()[0];
    for (const context of [hostContext, guestContext]) {
      await context.addInitScript(() => {
        localStorage.setItem('apexlane.graphics.v1', JSON.stringify({ quality: 'low', fpsLimit: 30 }));
      });
    }

    const menu = await installedPage(hostContext, fixture);
    const [host, guest] = await Promise.all([installedPage(hostContext, fixture), guestContext.newPage()]);
    await guest.setViewportSize(options.viewport);
    await guest.emulateMedia({reducedMotion:'reduce'});
    await guest.goto(fixture.url + 'index.html', {waitUntil:'domcontentloaded',timeout:60000});
    await guest.waitForFunction(() => !!window.releaseFixture);
    const drivers=[
      {name:'Host21E',car:0,host:true,custom:{paintHex:0x2457ac,finish:'matte',spoiler:'ducktail'}},
      {name:'Guest21E',car:5,host:false,custom:{paintHex:0xbb5727,finish:'metallic',stripe:'double'}},
    ];
    for (const [page, driver] of [[host,drivers[0]], [guest,drivers[1]]]) {
      await page.waitForFunction(() => typeof Peer === 'function');
      await page.evaluate(driver => window.releaseFixture.configureNative(driver),driver);
      await page.evaluate(() => {
        const PeerClient = window.Peer;
        window.Peer = class extends PeerClient {
          constructor(id) {
            const settings = {
              host: location.hostname, port: +location.port, path: '/relay/',
              secure: false, config: { iceServers: [] },
            };
            if (id) super(id, settings);
            else super(settings);
          }
        };
      });
      await page.click('.cinema-nav [data-go="multi"]');
      await page.click('#btnOnline');
      await page.fill('#playerName', driver.name);
    }
    await host.click('#btnHost');
    await host.waitForFunction(() => /^[A-Z2-9]{6}$/.test(document.querySelector('#roomCode').textContent));
    const code = await host.locator('#roomCode').textContent();
    await guest.fill('#joinCode', code);
    await guest.click('#btnJoin');
    await Promise.all([host.bringToFront(),guest.bringToFront()]);
    try{
      await guest.waitForFunction(code => document.querySelector('#roomCode').textContent===code,code);
      await host.waitForFunction(() => !document.querySelector('#btnStartOnline').disabled);
      assert.equal(await guest.locator('#btnStartOnline').isDisabled(),true);
      console.log('PASS room joined, host start enabled and guest start disabled',code);
      await host.click('#btnStartOnline');
    }catch(error){
      console.error('Local signaling', signalTypes.join(', '),
        await host.locator('#onlineStatus').textContent(), await guest.locator('#onlineStatus').textContent());
      throw error;
    }
    const status = page => page.evaluate(() => window.releaseFixture.status());
    try {
      await Promise.all([host,guest].map(page=>page.waitForFunction(() =>
        window.releaseFixture.status().state === 'racing', null, { timeout: 45000 })));
    } catch(error) {
      console.error('Race startup', JSON.stringify(await Promise.all([status(host),status(guest)])));
      throw error;
    }
    const original = await observedRelease(host);
    const first = await status(host);
    assert.equal(first.id, (await status(guest)).id);
    assert.equal(first.channel, 'open');
    assert.equal((await status(guest)).channel, 'open');
    assert.ok(['connected', 'completed'].includes(first.ice));
    assert.ok(['connected', 'completed'].includes((await status(guest)).ice));

    const native = page=>page.evaluate(()=>window.releaseFixture.nativeState());
    const guestSample=await guest.waitForFunction(()=>{
      const sample=window.releaseFixture.nativeState();
      return sample.world?.seq>0&&sample.world.elapsed===sample.worldApplied&&sample;
    });
    const guestRace=await guestSample.jsonValue(), hostRace=await native(host);
    await guestSample.dispose();
    assert.equal(hostRace.id,first.id);
    assert.equal(guestRace.id,first.id);
    assert.deepEqual(hostRace.grid,guestRace.grid);
    assert.deepEqual(hostRace.start.local,hostRace.grid[0]);
    assert.deepEqual(guestRace.start.peer,hostRace.grid[0]);
    assert.deepEqual(guestRace.start.local,hostRace.grid[1]);
    assert.deepEqual(hostRace.start.peer,hostRace.grid[1]);
    assert.deepEqual(hostRace.start.bots,hostRace.grid.slice(2));
    assert.deepEqual(guestRace.start.bots,hostRace.start.bots);
    assert.deepEqual(hostRace.start.sent,['countdown']);
    assert.deepEqual(guestRace.start.sent,['ready','countdown-ack']);
    for(const [index,race] of [hostRace,guestRace].entries()){
      assert.deepEqual(race.start.countdown.filter(label=>label!=='Ready…'&&label!=='4'),['3','2','1','GO']);
      assert.equal(race.track,'metro');
      assert.equal(race.road,hostRace.road);
      assert.equal(race.localCar,drivers[index].car);
      assert.equal(race.peerCar,drivers[1-index].car);
      for(const [key,value] of Object.entries(drivers[index].custom)) assert.equal(race.localCustom[key],value);
      assert.deepEqual(race.peerCustom,index===0?guestRace.localCustom:hostRace.localCustom);
      assert.equal(race.peerMesh,true);
      assert.deepEqual(race.weather,hostRace.weather);
      assert.equal(race.weather.mode,'dynamic');
      assert.equal(race.channel.native,true);
      assert.equal(race.channel.state,'open');
    }
    const goDelta=Math.abs(hostRace.start.frameGo-guestRace.start.frameGo);
    const scheduledDelta=Math.abs(hostRace.start.scheduledGo-guestRace.start.scheduledGo);
    assert.ok(goDelta<=250,'frame GO delta '+goDelta+' ms');
    assert.ok(scheduledDelta<=150,'scheduled GO delta '+scheduledDelta+' ms');
    const sentWorld=await host.evaluate(seq=>window.releaseFixture.sentWorld(seq),guestRace.world.seq);
    assert.deepEqual(guestRace.world,sentWorld);
    assert.deepEqual(guestRace.worldSpeeds,guestRace.world.bots.map(row=>row[4]));
    assert.equal(guestRace.weatherElapsed,guestRace.world.w[3]);
    const stats=await Promise.all([host,guest].map(page=>page.evaluate(()=>window.releaseFixture.transportStats())));
    for(const item of stats){
      assert.equal(item.pair,'succeeded');
      assert.equal(item.local,'host');
      assert.equal(item.remote,'host');
      assert.ok(item.messagesSent>0&&item.messagesReceived>0);
    }
    console.log('PASS native channel, grid, countdown, configuration and authoritative world',JSON.stringify({
      browsers:[chrome.version(),edge.version()],stats,
      renderers:await Promise.all([host,guest].map(page=>page.evaluate(()=>window.releaseFixture.rendererInfo()))),
      id:first.id,grid:hostRace.grid,goDelta,scheduledDelta,clock:hostRace.hostClock,
      track:hostRace.track,road:hostRace.road,drivers:drivers.map(({car,custom})=>({car,custom})),
      weather:hostRace.weather,world:{seq:guestRace.world.seq,elapsed:guestRace.world.elapsed,
        speeds:guestRace.worldSpeeds,weatherElapsed:guestRace.weatherElapsed},
    }));

    fixture.publish('b');
    assert.equal(await watchInstall(menu), 'installed');
    await menu.locator('#btnApplyUpdate').waitFor({state:'visible'});
    await menu.evaluate(()=>document.querySelector('#btnApplyUpdate').click());
    await menu.waitForFunction(() => document.querySelector('#pwaUpdateStatus').textContent.includes('queued'));
    assert.equal((await observedRelease(host)).started, original.started);
    assert.equal((await status(host)).state, 'racing');
    assert.equal((await status(host)).id, first.id);
    console.log('PASS waiting PWA update queued during the native round',fixture.revisions.b);

    // Hold poses at the contact boundary. The production frame still sends, validates,
    // allocates and applies events through the shipped RTC data channel.
    for (const p of [host, guest]) {
      await p.evaluate(() => { window.contactFixture=window.releaseFixture.holdInteraction(); });
    }
    const readContact = p=>p.evaluate(()=>window.contactFixture.state());
    const pose = (p,value)=>p.evaluate(args=>window.contactFixture.pose(args),value);
    await Promise.all([pose(host,{dist:100,x:0,y:0,speed:40}),pose(guest,{dist:104,x:0,y:0,speed:20})]);
    await guest.waitForFunction(()=>window.contactFixture.state().impacts>=1);
    const rearHost=await readContact(host), rearGuest=await readContact(guest);
    assert.ok(Math.abs(rearGuest.speed-rearHost.speed-5.6)<1e-7);
    assert.ok(Math.abs(rearHost.speed*1380+rearGuest.speed*2450-104200)<1e-6);
    assert.ok(rearHost.dist<100&&rearGuest.dist>104);

    await host.evaluate(()=>window.contactFixture.bot(0,{dist:354,x:0,y:0,speed:10}));
    await pose(guest,{dist:350,x:0,y:0,speed:60,airborne:false,vy:0,kbX:0,heading:0,slip:0});
    await guest.waitForFunction(()=>window.contactFixture.state().damage[0][1]>0);
    const botHost=await readContact(host), botGuest=await readContact(guest);
    assert.deepEqual(botHost.damage[0],botGuest.damage[0]);
    assert.deepEqual(botGuest.damage[0],[0,botGuest.damage[0][1],0,0]);

    for (const p of [host,guest]) {
      await p.evaluate(()=>window.contactFixture.pickup(0,{dist:500,x:0}));
    }
    await Promise.all([
      pose(host,{dist:492,x:0,y:0,speed:20,nitro:0.20}),
      pose(guest,{dist:508,x:0,y:0,speed:20,nitro:0.20,airborne:false,vy:0}),
    ]);
    await host.waitForFunction(()=>window.contactFixture.state().guestDist===508);
    await Promise.all([pose(host,{dist:497}),pose(guest,{dist:503})]);
    await guest.waitForFunction(()=>window.contactFixture.state().owners[0]>0);
    const pickupHost=await readContact(host), pickupGuest=await readContact(guest);
    assert.equal(pickupHost.owners[0],pickupGuest.owners[0]);
    assert.deepEqual([pickupHost.awards.length,pickupGuest.awards.length],
      pickupHost.owners[0]===1?[1,0]:[0,1]);
    const [award] = pickupHost.awards.concat(pickupGuest.awards);
    assert.ok(Math.abs(award[0]-0.62)<1e-8);
    assert.ok(Math.abs(award[1]-120)<1e-8);
    console.log('Chrome–Edge native interactions',JSON.stringify({
      speeds:[rearHost.speed,rearGuest.speed], botRear:botHost.damage[0][1], pickupOwner:pickupHost.owners[0],award
    }));
    for(const p of [host,guest]) await p.evaluate(()=>window.contactFixture.release());

    await host.evaluate(() => window.releaseFixture.nearFinish());
    await host.waitForFunction(() => document.querySelector('#finishTitle').textContent === 'Waiting for official results');
    assert.equal((await status(host)).profile.length, 0);
    assert.equal((await status(guest)).state, 'racing');
    await guest.evaluate(() => window.releaseFixture.nearFinish());
    await guest.waitForFunction(() => document.querySelector('#finishTitle').textContent === 'Waiting for official results');
    await host.evaluate(() => window.releaseFixture.placeBotsAtFinish());
    for (const page of [host, guest]) {
      await page.waitForFunction(() => window.releaseFixture.status().result?.length === 8);
      await page.locator('#finishSheet.open').waitFor();
    }
    const afterHost = await status(host), afterGuest = await status(guest);
    assert.deepEqual(afterHost.result, afterGuest.result);
    assert.deepEqual(await host.locator('#resultsTable tr').allTextContents(), await guest.locator('#resultsTable tr').allTextContents());
    assert.deepEqual(afterHost.result.slice(0, 2).map(r => r.id), ['host', 'guest']);
    assert.equal(afterHost.profile.length, 1);
    assert.equal(afterGuest.profile.length, 1);
    assert.equal(afterHost.profile[0].id, 'online:' + first.id);
    assert.equal(afterGuest.profile[0].id, 'online:' + first.id);
    assert.equal(afterHost.profile[0].pos, 1);
    assert.equal(afterGuest.profile[0].pos, 2);
    console.log('Chrome–Edge native WebRTC standings', JSON.stringify(afterHost.result));

    await host.click('#btnAgain');
    for (const page of [host, guest]) {
      await page.waitForFunction(id => {
        const race = window.releaseFixture.status();
        return race.id && race.id !== id && race.state === 'racing';
      }, first.id, { timeout: 45000 });
    }
    assert.equal((await status(host)).id, (await status(guest)).id);
    console.log('PASS synchronized restart', (await status(host)).id);
    assert.equal((await observedRelease(host)).started, original.started);
    for(const p of [host,guest]){
      const reset=await readContact(p);
      assert.equal(reset.impacts,0);
      assert.ok(reset.owners.every(owner=>owner===0));
      assert.ok(reset.damage.flat().every(zone=>zone===0));
    }
    await guest.evaluate(() => window.releaseFixture.nearFinish());
    await guest.waitForFunction(() => document.querySelector('#finishTitle').textContent === 'Waiting for official results');
    await host.click('#btnPause');
    await host.click('#btnQuit');
    await guest.waitForFunction(() => document.querySelector('#onlineStatus').textContent.includes('No official result was recorded'));
    assert.equal((await status(guest)).profile.length, 1);
    await assertCurrentRelease(menu, 'b', fixture.revisions.b);
    await assertCurrentRelease(host, 'b', fixture.revisions.b);
    assert.notEqual((await observedRelease(host)).started, original.started);
    console.log('online-browser-regression.mjs: active update deferred, shared results, restart and disconnect PASSED');
  } finally {
    try {
      if (edge?.isConnected()) {
        // Closing the CDP connection alone leaves Edge and its profile locks active.
        await edge.newBrowserCDPSession().then(session => session.send('Browser.close')).catch(() => {});
      }
      await Promise.all([chrome?.close(), edge?.close()]);
      if (edgeProcess && edgeProcess.exitCode === null && edgeProcess.signalCode === null) {
        const exited = new Promise(done => edgeProcess.once('exit', done));
        await Promise.race([exited, delay(3000)]);
        if (edgeProcess.exitCode === null && edgeProcess.signalCode === null) {
          edgeProcess.kill();
          await Promise.race([exited, delay(3000)]);
        }
      }
      if (edgeProfile && edgeProfile.startsWith(resolve(tmpdir()) + sep) && basename(edgeProfile).startsWith('apexlane-edge-')) {
        await rm(edgeProfile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
      }
    } finally {
      await fixture.close();
    }
  }
}
