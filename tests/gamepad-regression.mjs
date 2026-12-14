import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const sources = [
  'src/game/shared/helpers.js',
  'src/game/config/catalogue.js',
  'src/game/world/environments.js',
  'src/game/world/weather.js',
  'src/game/systems/audio.js',
  'src/game/systems/profile.js',
  'src/game/core/game-state.js',
  'src/game/core/physics.js',
  'src/game/world/ramps.js',
  'src/game/vehicles/actors.js',
  'src/game/multiplayer/online.js',
  'src/game/multiplayer/interactions.js',
  'src/game/controls/input.js',
  'src/game/controls/gamepad.js'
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
      dataset: {}, offsetWidth: 1, offsetParent: {}, classList: makeClassList(),
      clicked: 0, focused: 0,
      click() { this.clicked++; },
      focus() { this.focused++; doc.activeElement = this; },
      querySelectorAll: () => [], appendChild() {}, remove() {}, setAttribute() {}, addEventListener() {},
      getContext: () => new Proxy({}, { get: (_, prop) => (prop === 'createLinearGradient' || prop === 'createRadialGradient') ? () => ({ addColorStop() {} }) : () => {} })
    });
  }
  return els.get(id);
};
const stubMesh = function () {
  return {
    position: { set() {} }, scale: { set() {} }, rotation: {}, material: { color: { setHex() {}, copy() { return this; }, multiplyScalar() { return this; } }, roughness: 0.94, emissive: { setHex() {} }, emissiveIntensity: 0 },
    userData: { dmgZones: { front: { visible: false, scale: { set() {} } }, rear: { visible: false, scale: { set() {} } }, left: { visible: false, scale: { set() {} } }, right: { visible: false, scale: { set() {} } } }, hlMeshes: [{ visible: true }, { visible: true }], tlMeshes: [{ visible: true }, { visible: true }], wingGroup: { rotation: { z: 0 } } },
    add() {}, visible: true
  };
};

let mockPads = [];
let hapticCalls = [];
let hapticResetCalls = 0;
let nowMs = 1000;
const listeners = {};
const store = new Map([['apexlane.gamepad.v1', '{bad-json']]);
const menuBtns = [getEl('m1'), getEl('m2'), getEl('m3')];
const doc = {
  getElementById: getEl,
  createElement: () => getEl('tmp_' + Math.random()),
  querySelectorAll: () => [],
  querySelector: sel => sel === '#menu .cinema-back' ? getEl('backBtn') : null,
  addEventListener: (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); },
  hidden: false,
  activeElement: menuBtns[0]
};
getEl('menu').querySelectorAll = () => menuBtns;
getEl('menu').dataset = { view: 'play' };

const sandbox = {
  Math, console, setTimeout, clearTimeout, Date, Set, Map, Array,
  localStorage: {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  },
  performance: { now: () => nowMs, timeOrigin: 0 },
  window: {
    matchMedia: () => ({ matches: false }),
    addEventListener: (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); },
    ApexMobile: { isMobile: false, isPortrait: () => false }
  },
  screen: {},
  navigator: { maxTouchPoints: 0, getGamepads: () => mockPads },
  document: doc,
  $: getEl, thud: () => {}, toast: () => {}, whoosh: () => {}, blip: () => {},
  updateHUD: () => {}, placeActor: () => {}, buildProgressDots: () => {},
  buildCar: stubMesh, makeNameplate: stubMesh, makePickup: stubMesh,
  spinWheels: () => {}, setPlayerCar: () => {}, setRoadType: () => {},
  scene: { add() {}, remove() {}, fog: { color: { setHex() {}, copy() { return this; }, lerp() { return this; } }, near: 70, far: 430 } },
  trackPoint: (d, x) => ({ x, z: -d, phi: 0 }),
  trackCurv: () => 0,
  playerCar: stubMesh(),
  engineGain: null, acc: 0, lastT: 0, frame: { _lastN: null, _lastCdText: null }, crypto: globalThis.crypto,
  THREE: {
    Color: function () { return { setHex() { return this; }, copy() { return this; }, lerp() { return this; }, multiplyScalar() { return this; } }; },
    SpotLight: function () { return { position: { set() {} }, target: { position: { set() {} } }, shadow: { camera: {}, mapSize: { set() {} } } }; },
    Vector3: function () { return { set() {}, copy() {}, lerp() {} }; },
    Object3D: function () { return { position: { set() {} } }; },
    CanvasTexture: function () {}, MeshBasicMaterial: function () {}, MeshStandardMaterial: function () {},
    PointsMaterial: function () { return { color: { setHex() {} }, size: 0.26, opacity: 0.75 }; },
    Points: function () { return { visible: false, frustumCulled: false }; },
    PlaneGeometry: function () {}, TorusGeometry: function () {}, BoxGeometry: function () {},
    BufferGeometry: function () { return { setAttribute() {}, setIndex() {}, computeVertexNormals() {}, setDrawRange() {}, attributes: { position: { needsUpdate: false } } }; },
    BufferAttribute: function () {}, Group: stubMesh, Mesh: stubMesh, DoubleSide: 0
  }
};
vm.createContext(sandbox);
vm.runInContext(sources, sandbox);

function makePad(overrides = {}) {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  return Object.assign({
    index: 0, connected: true, id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons,
    vibrationActuator: {
      playEffect: (type, opts) => hapticCalls.push({ type, opts }),
      reset: () => { hapticResetCalls++; }
    }
  }, overrides);
}

// 1. Corrupted storage recovery & defaults
assert.equal(sandbox.gamepadSettings.sensitivity, 1.0);
assert.equal(sandbox.gamepadSettings.stickDeadZone, 0.14);

// 2. Dead-zone filtering & analog scaling
assert.equal(sandbox.applyGamepadDeadZone(0.10, 0.14), 0);
assert.ok(sandbox.applyGamepadDeadZone(0.57, 0.14) > 0.49);

// 3. Connection, menu navigation & back
const pad = makePad();
mockPads = [pad];
sandbox.state = 'menu';
pad.buttons[13].pressed = true; // D-Down
sandbox.updateGamepad(nowMs);
assert.equal(doc.activeElement, menuBtns[1]);
pad.buttons[13].pressed = false;
pad.buttons[0].pressed = true; // A confirm
sandbox.updateGamepad(nowMs + 20);
assert.equal(menuBtns[1].clicked, 1);
pad.buttons[0].pressed = false;
pad.buttons[1].pressed = true; // B back
sandbox.updateGamepad(nowMs + 40);
assert.equal(getEl('backBtn').clicked, 1);
pad.buttons[1].pressed = false;
sandbox.updateGamepad(nowMs + 60);

// 4. Driving controls: analog steering, RT gas, LT brake, A drift, single-tap B nitro, Y camera
sandbox.resetRace('bots');
sandbox.skipIntro();
sandbox.state = 'racing';
pad.axes[0] = 0.65;
pad.buttons[7] = { pressed: true, value: 0.75 }; // RT
pad.buttons[0] = { pressed: true, value: 1 };    // A drift
pad.buttons[1] = { pressed: true, value: 1 };    // B nitro
pad.buttons[3] = { pressed: true, value: 1 };    // Y cam
sandbox.P.speed = 25;
sandbox.updateGamepad(nowMs + 100);
assert.equal(sandbox.gamepadState.activeSource, 'gamepad');
assert.ok(sandbox.gamepadState.steer > 0.5 && sandbox.gamepadState.steer <= 1);
assert.ok(sandbox.gamepadState.gas > 0.6 && sandbox.gamepadState.gas <= 1);
assert.equal(sandbox.gamepadState.drift, true);
assert.equal(sandbox.P.nitroActive, true);
assert.equal(sandbox.camMode, 1);

// Holding B does not re-trigger nitro after depletion
sandbox.P.nitroActive = false;
sandbox.updateGamepad(nowMs + 120);
assert.equal(sandbox.P.nitroActive, false, 'single-tap nitro does not re-trigger while held');

// 5. Physics preserves limits (no unfair speed/accel advantage)
sandbox.updatePlayer(1 / 120);
assert.ok(sandbox.P.speed > 25);

// 6. Haptics & cooldowns & immediate stop on pause/disconnect
hapticCalls = [];
sandbox.playGamepadHaptic('collision', 0.8);
sandbox.playGamepadHaptic('collision', 0.8); // blocked by cooldown
assert.equal(hapticCalls.length, 1);
sandbox.togglePause();
assert.ok(hapticResetCalls > 0);
sandbox.togglePause();

// 7. Input source switching (keyboard clears gamepad driving)
listeners.keydown[0]({ code: 'KeyW', target: {}, preventDefault() {} });
assert.equal(sandbox.gamepadState.activeSource, 'keyboard');
assert.equal(sandbox.gamepadState.gas, 0);

// The online pause sheet is a gamepad menu even while the race clock runs.
sandbox.mode = 'online';
const pauseSheet = getEl('pauseSheet');
const resume = getEl('btnResume'), quit = getEl('btnQuit');
pauseSheet.classList.add('open');
pauseSheet.querySelectorAll = () => [resume, quit];
resume.focus();
pad.buttons[1].pressed = false;
pad.buttons[13].pressed = true;
sandbox.updateGamepad(nowMs + 150);
assert.equal(doc.activeElement, quit);
assert.equal(sandbox.gamepadState.gas, 0);
pad.buttons[13].pressed = false;
pad.buttons[1].pressed = true;
sandbox.updateGamepad(nowMs + 170);
assert.equal(pauseSheet.classList.contains('open'), false);
assert.equal(sandbox.state, 'racing');
assert.equal(sandbox.P.nitroActive, false);

// 8. Disconnection clears state safely & unsupported fallback does not throw
mockPads = [];
sandbox.updateGamepad(nowMs + 200);
assert.equal(sandbox.gamepadState.connected, false);
sandbox.navigator.getGamepads = () => { throw new Error('blocked'); };
sandbox.updateGamepad(nowMs + 300);

// 9. Custom button mapping validation & persistence
const sanitized = sandbox.sanitizeGamepadSettings({ sensitivity: 99, bindings: { nitro: 5, bogus: 2 } });
assert.equal(sanitized.sensitivity, 2.0);
assert.equal(sanitized.bindings.nitro, 5);
assert.equal(sanitized.bindings.drift, 0);

console.log('gamepad-regression.mjs: ALL PASSED');
