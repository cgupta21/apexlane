import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const helpers = fs.readFileSync('src/game/shared/helpers.js', 'utf8');
const catalogue = fs.readFileSync('src/game/config/catalogue.js', 'utf8');
const state = fs.readFileSync('src/game/core/game-state.js', 'utf8');
const physics = fs.readFileSync('src/game/core/physics.js', 'utf8');
const ramps = fs.readFileSync('src/game/world/ramps.js', 'utf8');
const actors = fs.readFileSync('src/game/vehicles/actors.js', 'utf8');
const online = fs.readFileSync('src/game/multiplayer/online.js', 'utf8');
const interactions = fs.readFileSync('src/game/multiplayer/interactions.js', 'utf8');

const stubEl = () => ({
  style: {}, textContent: '', innerHTML: '', value: '',
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  querySelectorAll: () => [], appendChild() {}, remove() {},
  getContext: () => new Proxy({}, { get: (_, prop) => prop === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {} })
});
const stubMesh = function() { return { position: { set() {} }, rotation: {}, userData: {}, add() {}, visible: true }; };

const sandbox = {
  Math, console, performance: { now: () => 0 }, window: {}, navigator: { maxTouchPoints: 0 },
  document: { getElementById: stubEl, createElement: stubEl, querySelectorAll: () => [] },
  $: stubEl,
  thud: () => {}, toast: () => {}, whoosh: () => {}, blip: () => {},
  updateHUD: () => {}, placeActor: () => {}, buildProgressDots: () => {},
  buildCar: stubMesh, makeNameplate: stubMesh, makePickup: stubMesh, buildRampMesh: stubMesh,
  initHeadLightPool: () => {}, spinWheels: () => {}, setPlayerCar: () => {},
  scene: { add() {}, remove() {} },
  THREE: {
    SpotLight: function() { return { position: { set() {} }, target: { position: { set() {} } }, shadow: { camera: {}, mapSize: { set() {} } } }; },
    Vector3: function() { return { set() {} }; },
    Object3D: function() { return { position: { set() {} } }; },
    CanvasTexture: function() {}, MeshBasicMaterial: function() {}, MeshStandardMaterial: function() {},
    PlaneGeometry: function() {}, TorusGeometry: function() {}, BoxGeometry: function() {},
    BufferGeometry: function() { return { setAttribute() {}, setIndex() {}, computeVertexNormals() {} }; },
    BufferAttribute: function() {},
    Group: stubMesh, Mesh: stubMesh, DoubleSide: 0
  },
  trackPoint: (d, x) => ({ x, z: -d, phi: 0 }),
  playerCar: { rotation: { y: 0, x: 0, z: 0 }, position: { set() {} } },
  engineGain: null,
  acc: 0, lastT: 0, frame: { _lastN: null },
  crypto: globalThis.crypto
};
vm.createContext(sandbox);
vm.runInContext(
  [helpers, catalogue, state, physics, ramps, actors, online, interactions].join('\n'),
  sandbox
);

// 1. Expanded vehicle roster (10 vehicles: 6 original + 4 new)
assert.equal(sandbox.CARS.length, 10, 'Expected 10 vehicles in CARS');
const ids = sandbox.CARS.map(c => c.id);
assert.equal(new Set(ids).size, 10, 'All 10 vehicle IDs must be unique');
for (const expectedId of ['valkyrie', 'kuro', 'stratos', 'hellhound']) {
  assert.ok(ids.includes(expectedId), `Missing new vehicle ${expectedId}`);
}

// 2. Single-tap nitro activation, automatic depletion, no infinite boost, overheat & reset
sandbox.state = 'racing';
sandbox.P.speed = 30;
sandbox.P.nitro = 0.5;
sandbox.P.nitroActive = false;
sandbox.P.overheated = false;
sandbox.nitroMode = 'pro';
sandbox.keys.gas = true;
// Single tap activates sustained boost
sandbox.P.nitroActive = true;
sandbox.updatePlayer(1 / 60);
assert.equal(sandbox.P.boosting, true, 'Single tap should start boosting');
// Run 120 frames (2.0s) until depleted (0.5 / 0.3 = 1.67s)
for (let i = 0; i < 120; i++) sandbox.updatePlayer(1 / 60);
assert.equal(sandbox.P.nitroActive, false, 'nitroActive must turn off when depleted');
assert.equal(sandbox.P.boosting, false, 'boosting must stop when depleted');
assert.ok(sandbox.P.nitro <= 0.02, 'nitro should be near zero right after depletion');
// Recharge for 60 frames (1.0s) and verify second tap works
for (let i = 0; i < 60; i++) sandbox.updatePlayer(1 / 60);
assert.ok(sandbox.P.nitro > 0.01, 'nitro should passively recharge');
sandbox.P.nitroActive = true;
sandbox.updatePlayer(1 / 60);
assert.equal(sandbox.P.boosting, true, 'second tap after recharge should boost');

// Overdrive overheat test
sandbox.P.nitro = 1.0;
sandbox.P.heat = 0.9;
sandbox.nitroMode = 'overdrive';
sandbox.P.nitroActive = true;
for (let i = 0; i < 30; i++) sandbox.updatePlayer(1 / 60);
assert.equal(sandbox.P.overheated, true, 'Overdrive should overheat');
assert.equal(sandbox.P.nitroActive, false, 'Overheat must clear nitroActive');

// 3. Bot diversity & removal of civilian traffic in competitive modes
sandbox.resetRace('single');
assert.equal(sandbox.traffic.length, 14, 'Free Run should spawn 14 traffic cars');
assert.equal(sandbox.bots.length, 0, 'Free Run should have 0 bots');

sandbox.resetRace('bots');
assert.equal(sandbox.traffic.length, 0, 'Race vs Bots must have 0 civilian traffic');
assert.equal(sandbox.bots.length, 7, 'Race vs Bots should have 7 bots');
const botIds = sandbox.bots.map(b => b.spec.id);
assert.equal(new Set(botIds).size, 7, 'All 7 bots should use distinct vehicle models');

// 4. Jump-ramp side wall collision vs sloped climb
sandbox.selCar = 0;
sandbox.ramps = [{ entry: 100, x: 0, w: 7.4, len: 16, h: 2.0 }];
// Case A: Vehicle driving into vertical side wall at dist=110 (slopeY = 1.25m > 0.32m), x = 4.2 (outside w/2=3.7)
const sideActor = { dist: 110, x: 4.2, y: 0, vy: 0, airborne: false, onRamp: null, speed: 30, spec: sandbox.CARS[0] };
sandbox.handleVertical(sideActor, 109.5, 1 / 60, false);
assert.ok(sideActor.x > 3.7 + sandbox.CARS[0].w * 0.5, 'Side-wall impact must deflect outside ramp edge');
assert.equal(sideActor.y, 0, 'Side-wall deflection must stay grounded');

// Case B: Centred approach climbs slope
const climbActor = { dist: 108, x: 0, y: 0, vy: 0, airborne: false, onRamp: null, speed: 40, spec: sandbox.CARS[0] };
sandbox.handleVertical(climbActor, 107.3, 1 / 60, false);
assert.ok(climbActor.y > 0, 'Centred approach should climb ramp slope');

console.log('ALL NEON VELOCITY REGRESSION TESTS PASSED.');
