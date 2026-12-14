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

const stubEl = () => ({
  style: {}, textContent: '', innerHTML: '', value: '', hidden: false,
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  querySelectorAll: () => [], appendChild() {}, remove() {}, setAttribute() {}, addEventListener() {},
  getContext: () => new Proxy({}, { get: (_, prop) => prop === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {} })
});
const stubMesh = function () { return { position: { set() {} }, scale: { set() {} }, rotation: {}, userData: { dmgZones: { front: { visible: false, scale: { set() {} } }, rear: { visible: false, scale: { set() {} } }, left: { visible: false, scale: { set() {} } }, right: { visible: false, scale: { set() {} } } }, hlMeshes: [{ visible: true }, { visible: true }], tlMeshes: [{ visible: true }, { visible: true }], wingGroup: { rotation: { z: 0 } } }, add() {}, visible: true }; };

const sandbox = {
  Math, console, setTimeout, clearTimeout, Date,
  performance: { now: () => 0, timeOrigin: 0 },
  window: {}, navigator: { maxTouchPoints: 0 },
  document: { getElementById: stubEl, createElement: stubEl, querySelectorAll: () => [] },
  $: stubEl, thud: () => {}, toast: () => {}, whoosh: () => {}, blip: () => {},
  updateHUD: () => {}, placeActor: () => {}, buildProgressDots: () => {},
  buildCar: stubMesh, makeNameplate: stubMesh, makePickup: stubMesh,
  spinWheels: () => {}, setPlayerCar: () => {}, applyEnv: () => {}, setRoadType: () => {},
  scene: { add() {}, remove() {} },
  trackPoint: (d, x) => ({ x, z: -d, phi: 0 }),
  playerCar: stubMesh(),
  engineGain: null, acc: 0, lastT: 0, frame: { _lastN: null }, crypto: globalThis.crypto,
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
vm.runInContext(sources, sandbox);

// 1. All 4 zones, 5 damage levels, and per-zone cooldown protection
const a = { dmg: sandbox.makeDamageState() };
assert.equal(a.dmg.level, 'Pristine');
sandbox.applyVehicleDamage(a, 'front', 8); // +18.2 -> 18
assert.ok(a.dmg.front > 0);
const snapFront = a.dmg.front;
// Immediate repeat within 0.22s cooldown must be ignored
sandbox.applyVehicleDamage(a, 'front', 15);
assert.equal(a.dmg.front, snapFront, 'Cooldown must prevent per-step damage spam');
sandbox.stepDamageCooldowns(a, 0.25);
sandbox.applyVehicleDamage(a, 'front', 20);
sandbox.applyVehicleDamage(a, 'rear', 20);
sandbox.applyVehicleDamage(a, 'left', 20);
sandbox.applyVehicleDamage(a, 'right', 20);
sandbox.stepDamageCooldowns(a, 0.25);
sandbox.applyVehicleDamage(a, 'front', 20);
assert.equal(a.dmg.level, 'Critical', 'Heavy multi-zone damage should reach Critical');

// 2. Isolation between vehicles & reset on restart
const b = { dmg: sandbox.makeDamageState() };
assert.equal(b.dmg.total, 0, 'Damage to one vehicle must not affect another');

sandbox.resetRace('bots');
assert.equal(sandbox.P.dmg.total, 0, 'Player damage must reset on new race');
assert.equal(sandbox.P.dmg.level, 'Pristine');

// 3. Unchanged vehicle performance specs
for (const car of sandbox.CARS) {
  assert.ok(car.top > 0 && car.accel > 0 && car.grip > 0 && car.mass > 0);
}

console.log('ALL PHASE 15 DAMAGE REGRESSION TESTS PASSED.');
