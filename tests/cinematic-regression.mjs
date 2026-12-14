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
  'src/game/multiplayer/interactions.js'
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
      dataset: {}, offsetWidth: 1,
      classList: makeClassList(),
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

const store = new Map();
let reducedMotion = false;
const sandbox = {
  Math, console, setTimeout, clearTimeout, Date,
  localStorage: {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v))
  },
  performance: { now: () => 0, timeOrigin: 0 },
  window: { matchMedia: () => ({ matches: reducedMotion }) },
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

// 1. Cinematic settings & reduced-motion accessibility
assert.equal(sandbox.cinematicMode, 'full');
assert.equal(sandbox.effectiveCinematicMode(), 'full');
sandbox.saveCinematicMode('short');
assert.equal(sandbox.cinematicMode, 'short');
assert.equal(store.get('apexlane.cinematic.v1'), 'short');
reducedMotion = true;
assert.equal(sandbox.effectiveCinematicMode(), 'off');
reducedMotion = false;
sandbox.saveCinematicMode('full');

// 2. Offline race intro lifecycle across modes
sandbox.resetRace('bots');
assert.equal(sandbox.state, 'intro');
assert.equal(sandbox.introDur, 4.0);
assert.equal(getEl('introOverlay').hidden, false);
assert.equal(getEl('hud').classList.contains('intro-active'), true);
assert.equal(sandbox.skipIntro(), true);
assert.equal(sandbox.state, 'countdown');
assert.equal(getEl('introOverlay').hidden, true);
assert.equal(getEl('hud').classList.contains('intro-active'), false);

// Free Run uses shorter reveal & omits finish cinematic
sandbox.resetRace('single');
assert.equal(sandbox.state, 'intro');
assert.equal(sandbox.introDur, 1.8);
sandbox.skipIntro();
sandbox.state = 'racing';
sandbox.P.dist = 500;
sandbox.raceTime = 12.5;
sandbox.finishRace();
assert.equal(sandbox.state, 'finished');
assert.equal(sandbox.finishCamT, 0);
assert.equal(getEl('finishSheet').classList.contains('open'), true);

// Short mode
sandbox.saveCinematicMode('short');
sandbox.resetRace('timetrial');
assert.equal(sandbox.state, 'intro');
assert.equal(sandbox.introDur, 2.0);
sandbox.skipIntro();
sandbox.state = 'racing';
sandbox.P.finished = true;
sandbox.P.finishTime = 41.2;
sandbox.raceTime = 41.2;
sandbox.finishRace();
assert.equal(sandbox.state, 'finished');
assert.ok(sandbox.finishCamT > 0);
assert.equal(getEl('finishBanner').hidden, false);
assert.equal(getEl('finishSheet').classList.contains('open'), false);
assert.equal(sandbox.skipFinishCam(), true);
assert.equal(getEl('finishBanner').hidden, true);
assert.equal(getEl('finishSheet').classList.contains('open'), true);

// Off mode skips intro and finish cinematics
sandbox.saveCinematicMode('off');
sandbox.resetRace('elimination');
assert.equal(sandbox.state, 'countdown');
sandbox.state = 'racing';
sandbox.finishRace();
assert.equal(sandbox.finishCamT, 0);
assert.equal(getEl('finishSheet').classList.contains('open'), true);

// 3. Online multiplayer preserves countdown state & goAt when skipping intro
sandbox.saveCinematicMode('full');
sandbox.isHost = true;
const offer = {
  seed: 12345, track: 'horizon', road: 'straight', env: 'sunset', diff: 'pro', nitro: 'pro',
  hostCar: 0, hostColor: 0xff6a00, hostName: 'Host', hostCustom: null,
  guestCar: 1, guestColor: 0x1450c8, guestName: 'Guest', guestCustom: null,
  grid: [
    { dist: 0, x: -2.2 }, { dist: -4, x: 2.2 },
    { dist: -8, x: -2.2 }, { dist: -12, x: 2.2 },
    { dist: -16, x: -2.2 }, { dist: -20, x: 2.2 },
    { dist: -24, x: -2.2 }, { dist: -28, x: 2.2 }
  ]
};
sandbox.onlineRace = { offer, grid: offer.grid, goAt: null };
sandbox.resetRace('online', sandbox.onlineRace);
assert.equal(sandbox.state, 'countdown');
sandbox.onlineRace.goAt = 5000;
assert.equal(sandbox.skipIntro(), true);
assert.equal(sandbox.state, 'countdown');
assert.equal(sandbox.onlineRace.goAt, 5000);
assert.equal(getEl('introOverlay').hidden, true);

// 4. Camera source sanity check (camera bounds & camMode restoration)
const camSrc = fs.readFileSync('src/game/core/camera.js', 'utf8');
assert.ok(camSrc.includes("state==='intro'||onlineIntro"), 'intro camera path present');
assert.ok(camSrc.includes("state==='finished'&&finishCamT>0"), 'finish camera path present');
assert.ok(camSrc.includes('ROAD_HALF-0.6'), 'camera clamped inside guardrails');

console.log('cinematic-regression.mjs: ALL PASSED');
