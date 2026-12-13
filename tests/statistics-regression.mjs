import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const sources = [
  'src/game/shared/helpers.js',
  'src/game/config/catalogue.js',
  'src/game/systems/profile.js',
  'src/game/core/game-state.js',
  'src/game/core/physics.js',
  'src/game/world/ramps.js',
  'src/game/vehicles/actors.js',
  'src/game/multiplayer/online.js'
].map(p => fs.readFileSync(p, 'utf8')).join('\n');

const els = new Map();
function makeClassList() {
  const s = new Set();
  return {
    add: (...a) => a.forEach(x => s.add(x)),
    remove: (...a) => a.forEach(x => s.delete(x)),
    toggle: (x, f) => (f === undefined ? (s.has(x) ? s.delete(x) : s.add(x)) : (f ? s.add(x) : s.delete(x))),
    contains: x => s.has(x)
  };
}
const getEl = id => {
  if (!els.has(id)) {
    els.set(id, {
      id, style: {}, textContent: '', innerHTML: '', value: 'Racer', hidden: false,
      dataset: {}, offsetWidth: 1, classList: makeClassList(),
      querySelectorAll: () => [], appendChild() {}, remove() {}, setAttribute() {}, addEventListener() {},
      getContext: () => new Proxy({}, { get: (_, prop) => prop === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {} })
    });
  }
  return els.get(id);
};
const stubMesh = function () {
  return {
    position: { set() {} }, scale: { set() {} }, rotation: {},
    userData: { dmgZones: { front: { visible: false, scale: { set() {} } }, rear: { visible: false, scale: { set() {} } }, left: { visible: false, scale: { set() {} } }, right: { visible: false, scale: { set() {} } } }, hlMeshes: [{ visible: true }, { visible: true }], tlMeshes: [{ visible: true }, { visible: true }], wingGroup: { rotation: { z: 0 } } },
    add() {}, visible: true
  };
};

const store = new Map([
  ['apexlane.records.v1', JSON.stringify({ 'tt:horizon:straight:apex:3000:pro': 44.5 })],
  ['apexlane.custom.v1', JSON.stringify({ apex: { finish: 'matte' } })],
  ['apexlane.gfx.v1', JSON.stringify({ quality: 'high' })],
  ['apexlane.audio.v1', JSON.stringify({ master: 0.8 })],
  ['apexlane.tilt.v1', JSON.stringify({ mode: 'touch' })],
  ['apexlane.profile.v1', '{corrupted-json']
]);

const sandbox = {
  Math, console, setTimeout, clearTimeout, Date,
  localStorage: {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  },
  performance: { now: () => 0, timeOrigin: 0 },
  window: { matchMedia: () => ({ matches: false }) },
  navigator: { maxTouchPoints: 0 },
  document: { getElementById: getEl, createElement: () => getEl('tmp_' + Math.random()), querySelectorAll: () => [], hidden: false },
  $: getEl, thud: () => {}, toast: () => {}, whoosh: () => {}, blip: () => {},
  updateHUD: () => {}, placeActor: () => {}, buildProgressDots: () => {},
  buildCar: stubMesh, makeNameplate: stubMesh, makePickup: stubMesh,
  spinWheels: () => {}, setPlayerCar: () => {}, applyEnv: () => {}, setRoadType: () => {},
  scene: { add() {}, remove() {} },
  trackPoint: (d, x) => ({ x, z: -d, phi: 0 }),
  trackCurv: () => 0,
  playerCar: stubMesh(),
  engineGain: null, acc: 0, lastT: 0, frame: { _lastN: null, _lastCdText: null }, crypto: globalThis.crypto,
  THREE: {
    SpotLight: function () { return { position: { set() {} }, target: { position: { set() {} } }, shadow: { camera: {}, mapSize: { set() {} } } }; },
    Vector3: function () { return { set() {}, copy() {}, lerp() {} }; },
    Object3D: function () { return { position: { set() {} } }; },
    CanvasTexture: function () {}, MeshBasicMaterial: function () {}, MeshStandardMaterial: function () {},
    PlaneGeometry: function () {}, TorusGeometry: function () {}, BoxGeometry: function () {},
    BufferGeometry: function () { return { setAttribute() {}, setIndex() {}, computeVertexNormals() {} }; },
    BufferAttribute: function () {}, Group: stubMesh, Mesh: stubMesh, DoubleSide: 0
  }
};
vm.createContext(sandbox);
vm.runInContext(sources, sandbox);

// 1. Corrupted storage recovery + legacy record migration
assert.equal(sandbox.ACHIEVEMENTS.length, 20);
assert.equal(sandbox.profile.records['tt:horizon:straight:apex:3000:pro'], 44.5);

// 2. Driving time excludes intro/countdown/paused, counts racing only
sandbox.resetRace('bots');
sandbox.state = 'intro';
sandbox.profileStepDriving(1.5);
sandbox.state = 'countdown';
sandbox.profileStepDriving(2.0);
sandbox.state = 'paused';
sandbox.profileStepDriving(3.0);
assert.equal(sandbox.profile.stats.drivingTimeS, 0);
sandbox.state = 'racing';
sandbox.P.speed = 85; // 306 km/h -> Speed Demon
sandbox.profileStepDriving(1.25);
assert.equal(sandbox.profile.stats.drivingTimeS, 1.25);
assert.ok(sandbox.profile.stats.topSpeedKmh >= 305);
assert.ok(sandbox.profile.achievements.speed_demon > 0);

// 3. Duplicate race completion prevention
sandbox.P.dist = 3000;
sandbox.P.finished = true;
sandbox.P.finishTime = 38.0;
sandbox.raceTime = 38.0;
sandbox.finishRace();
const afterFirst = sandbox.profile.stats.racesCompleted;
assert.equal(afterFirst, 1);
assert.equal(sandbox.recordRaceFinish({ mode: 'bots', pos: 1, total: 8, distM: 3000, time: 38.0 }), false);
assert.equal(sandbox.profile.stats.racesCompleted, afterFirst);
assert.ok(sandbox.profile.achievements.first_finish > 0);
assert.ok(sandbox.profile.achievements.first_victory > 0);
assert.ok(sandbox.profile.achievements.clean_driver > 0);

// 4. Online duplicate prevention via raceId & no profile leak
const offer = {
  raceId: 'race-xyz-1', seed: 99, track: 'alpine', road: 'straight', env: 'day', diff: 'legend', nitro: 'overdrive',
  hostCar: 0, hostColor: 0xff6a00, hostName: 'H', hostCustom: null,
  guestCar: 1, guestColor: 0x1450c8, guestName: 'G', guestCustom: null,
  grid: Array.from({ length: 8 }, (_, i) => ({ dist: -i * 4, x: i % 2 ? 2.2 : -2.2 }))
};
sandbox.isHost = true;
sandbox.onlineRace = { offer, grid: offer.grid, goAt: null };
sandbox.resetRace('online', sandbox.onlineRace);
sandbox.state = 'racing';
sandbox.P.dist = 3000; sandbox.P.finished = true; sandbox.P.finishTime = 40.0; sandbox.raceTime = 40.0;
sandbox.finishRace();
assert.equal(sandbox.profile.stats.onlineCompleted, 1);
assert.ok(sandbox.profile.achievements.friendly_rival > 0);
// Replaying same raceId must not duplicate
sandbox.resetRace('online', sandbox.onlineRace);
sandbox.state = 'racing';
sandbox.finishRace();
assert.equal(sandbox.profile.stats.onlineCompleted, 1);

// 5. History cap at 100 & all 20 achievements + APEX LEGEND
for (let i = 0; i < 105; i++) {
  sandbox.selCar = i % sandbox.CARS.length;
  sandbox.trackId = ['horizon', 'metro', 'canyon', 'alpine'][i % 4];
  sandbox.difficulty = 'legend';
  sandbox.nitroMode = 'overdrive';
  sandbox.resetRace(i % 2 === 0 ? 'bots' : 'elimination');
  sandbox.state = 'racing';
  sandbox.P.dist = 5000; sandbox.P.finished = true; sandbox.P.finishTime = 35; sandbox.raceTime = 35;
  sandbox.finishRace();
}
assert.equal(sandbox.profile.history.length, 100);
for (let j = 0; j < 100; j++) sandbox.profileRecordNitro();
for (let j = 0; j < 50; j++) sandbox.profileRecordJump();
// Free Run qualification + Time Trial improvement + Drift King
sandbox.resetRace('single'); sandbox.state = 'racing'; sandbox.P.dist = 600; sandbox.finishRace();
sandbox.selCar = 0; sandbox.trackId = 'horizon'; sandbox.roadType = 'straight'; sandbox.nitroMode = 'pro'; sandbox.trialDist = 3000;
sandbox.resetRace('timetrial'); sandbox.state = 'racing'; sandbox.P.finishTime = 30; sandbox.finishRace();
sandbox.resetRace('drift'); sandbox.state = 'racing'; sandbox.P.driftScore = 12000; sandbox.finishRace();

assert.equal(Object.keys(sandbox.profile.achievements).length, 20, 'all 20 achievements unlocked including APEX LEGEND');

// 6. Export, validated Import, and Career Reset independence
const exported = sandbox.exportProfileJSON();
assert.equal(sandbox.importProfileJSON('{"bad":true}').ok, false);
sandbox.resetProfileCareer();
assert.equal(sandbox.profile.stats.racesCompleted, 0);
assert.equal(sandbox.profile.history.length, 0);
assert.ok(store.has('apexlane.custom.v1'), 'customization preserved on career reset');
assert.ok(store.has('apexlane.gfx.v1'), 'graphics preserved on career reset');
assert.ok(store.has('apexlane.audio.v1'), 'audio preserved on career reset');
assert.ok(store.has('apexlane.tilt.v1'), 'controls preserved on career reset');
assert.equal(sandbox.importProfileJSON(exported).ok, true);
assert.equal(Object.keys(sandbox.profile.achievements).length, 20);

console.log('statistics-regression.mjs: ALL PASSED');
