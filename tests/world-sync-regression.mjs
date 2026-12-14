import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const sources = [
  'src/game/shared/helpers.js',
  'src/game/config/catalogue.js',
  'src/game/core/game-state.js',
  'src/game/core/physics.js',
  'src/game/world/ramps.js',
  'src/game/vehicles/actors.js',
  'src/game/multiplayer/online.js',
  'src/game/multiplayer/interactions.js',
  'src/game/core/game-loop.js'
].map(p => fs.readFileSync(p, 'utf8')).join('\n');

function makeClient(name) {
  let clock = 1000;
  const stubEl = () => ({
    style: {}, textContent: '', innerHTML: '', value: name, disabled: false,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    querySelectorAll: () => [], appendChild() {}, remove() {}, setAttribute() {}, addEventListener() {},
    getContext: () => new Proxy({}, { get: (_, prop) => prop === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {} })
  });
  const stubMesh = function () { return { position: { set() {} }, scale: { set() {} }, rotation: {}, userData: {}, add() {}, visible: true }; };
  const sentBytes = { total: 0, worldPackets: 0 };
  const sandbox = {
    Math, console, setTimeout, clearTimeout, Date,
    performance: { now: () => clock, timeOrigin: 0 },
    window: {}, navigator: { maxTouchPoints: 0 },
    document: { getElementById: stubEl, createElement: stubEl, querySelectorAll: () => [] },
    $: stubEl, thud: () => {}, toast: () => {}, whoosh: () => {}, blip: () => {},
    updateHUD: () => {}, placeActor: () => {}, buildProgressDots: () => {},
    buildCar: stubMesh, makeNameplate: stubMesh, makePickup: stubMesh,
    spinWheels: () => {}, setPlayerCar: () => {}, applyEnv: () => {}, setRoadType: () => {}, setTrack: () => {},
    updateFlames: () => {}, updateSmoke: () => {}, updateVehicleHeadlights: () => {},
    updateWorld: () => {}, renderer: { render() {} },
    scene: { add() {}, remove() {} },
    trackPoint: (d, x) => ({ x, z: -d, phi: 0 }),
    playerCar: { rotation: { y: 0, x: 0, z: 0 }, position: { set() {} } },
    engineGain: null, crypto: globalThis.crypto,
    THREE: {
      SpotLight: function () { return { position: { set() {} }, target: { position: { set() {} } }, shadow: { camera: {}, mapSize: { set() {} } } }; },
      Vector3: function () { return { set() {} }; },
      Object3D: function () { return { position: { set() {} } }; },
      CanvasTexture: function () {}, MeshBasicMaterial: function () {}, MeshStandardMaterial: function () {},
      PlaneGeometry: function () {}, TorusGeometry: function () {}, BoxGeometry: function () {},
      BufferGeometry: function () { return { setAttribute() {}, setIndex() {}, computeVertexNormals() {} }; },
      BufferAttribute: function () {}, Group: stubMesh, Mesh: stubMesh, DoubleSide: 0
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(sources + '\nwindow.__api={get state(){return state},set state(v){state=v},get mode(){return mode},get bots(){return bots},get pickups(){return pickups},get P(){return P},get remote(){return remote},get onlineRace(){return onlineRace},get isHost(){return isHost},set isHost(v){isHost=v},set conn(v){conn=v},myHello,startOnlineRace,handleOnlineData,updateRemote,updateBots,updatePickups,checkCollisions,receiveWorldSnapshot,step:(dt,now)=>{if(state==="racing"){raceTime+=dt;updateRemote(dt,now);if(isHost)updateBots(dt);updatePickups(dt);checkCollisions();}}};', sandbox);
  return { api: sandbox.window.__api, sentBytes, advance: ms => { clock += ms; }, now: () => clock };
}

async function runLatencyScenario(rttMs, dropRate = 0) {
  const host = makeClient('Host');
  const guest = makeClient('Guest');
  host.api.isHost = true;
  guest.api.isHost = false;
  const queueToGuest = [], queueToHost = [];
  let simTime = 0;

  host.api.conn = {
    open: true,
    send(d) {
      const payload = JSON.stringify(d);
      host.sentBytes.total += payload.length;
      if (d.t === 'world') host.sentBytes.worldPackets++;
      if (d.t === 'world' && dropRate > 0 && Math.random() < dropRate) return;
      queueToGuest.push({ at: simTime + rttMs / 2, msg: JSON.parse(payload) });
    }
  };
  guest.api.conn = {
    open: true,
    send(d) {
      const payload = JSON.stringify(d);
      guest.sentBytes.total += payload.length;
      queueToHost.push({ at: simTime + rttMs / 2, msg: JSON.parse(payload) });
    }
  };
  host.api.remote.connected = true;
  guest.api.remote.connected = true;
  host.api.handleOnlineData(guest.api.myHello());
  guest.api.handleOnlineData(host.api.myHello());
  host.api.startOnlineRace();

  const dt = 1 / 60;
  for (let i = 0; i < 360; i++) {
    simTime += dt * 1000;
    host.advance(dt * 1000);
    guest.advance(dt * 1000);
    while (queueToGuest.length && queueToGuest[0].at <= simTime) {
      guest.api.handleOnlineData(queueToGuest.shift().msg);
    }
    while (queueToHost.length && queueToHost[0].at <= simTime) {
      host.api.handleOnlineData(queueToHost.shift().msg);
    }
    if (host.api.onlineRace && host.api.onlineRace.goAt !== null && host.api.state === 'countdown' && simTime >= 3800) {
      host.api.state = 'racing';
      guest.api.state = 'racing';
    }
    host.api.step(dt, host.now());
    guest.api.step(dt, guest.now());
  }

  // Verify bot divergence between host and guest is bounded
  let maxDiv = 0;
  for (let k = 0; k < host.api.bots.length; k++) {
    const div = Math.abs(host.api.bots[k].dist - guest.api.bots[k].dist);
    if (div > maxDiv) maxDiv = div;
  }
  const kbPerSec = (host.sentBytes.total / 6) / 1024;
  console.log(`RTT=${rttMs}ms drop=${dropRate}: worldPkts=${host.sentBytes.worldPackets}, hostKB/s=${kbPerSec.toFixed(2)}, maxBotDiv=${maxDiv.toFixed(2)}m`);
  assert.ok(host.sentBytes.worldPackets >= 20, 'Host must send world snapshots');
  assert.ok(maxDiv < 25, `Bot divergence too high at ${rttMs}ms RTT: ${maxDiv}`);
}

for (const rtt of [0, 100, 250, 500]) {
  await runLatencyScenario(rtt, 0);
}
await runLatencyScenario(250, 0.15);

// Test malformed world snapshot rejection with an otherwise complete snapshot.
const guestOnly = makeClient('GuestCheck');
guestOnly.api.isHost = false;
guestOnly.api.remote.connected = true;
guestOnly.api.handleOnlineData({ t: 'hello', protocol: 2, name: 'Host', carIdx: 0, color: 0xff6a00 });
guestOnly.api.handleOnlineData({
  t: 'start', protocol: 2, round: 1, id: 'race-1', seed: 42, track: 'metro', road: 'straight',
  difficulty: 'pro', nitro: 'pro', sentAt: 1000,
  host: { t: 'hello', carIdx: 0, color: 0xff6a00 },
  guest: { t: 'hello', carIdx: 1, color: 0x1450c8 }
});
guestOnly.api.handleOnlineData({ t: 'countdown', id: 'race-1', goAt: 2000 });
// Malformed world snapshot (NaN) must be ignored
guestOnly.api.receiveWorldSnapshot({
  t: 'world', id: 'race-1', seq: 1, elapsed: 100, w: null, impacts: [],
  pickups: guestOnly.api.pickups.map(() => 0),
  bots: guestOnly.api.bots.map((_, i) => [i ? 10 : NaN, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, [0, 0, 0, 0]]),
}, 2100);
assert.equal(guestOnly.api.onlineRace.lastWorldSeq, 0, 'Malformed world snapshot must be rejected');

console.log('ALL PHASE 11 WORLD SYNC REGRESSION TESTS PASSED.');
