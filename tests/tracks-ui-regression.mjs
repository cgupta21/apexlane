import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const helpers = fs.readFileSync('src/game/shared/helpers.js', 'utf8');
const catalogue = fs.readFileSync('src/game/config/catalogue.js', 'utf8');
const state = fs.readFileSync('src/game/core/game-state.js', 'utf8');
const physics = fs.readFileSync('src/game/core/physics.js', 'utf8');
const ramps = fs.readFileSync('src/game/world/ramps.js', 'utf8');
const actors = fs.readFileSync('src/game/vehicles/actors.js', 'utf8');

const stubEl = () => ({
  style: {}, textContent: '', innerHTML: '', value: '',
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  querySelectorAll: () => [], appendChild() {}, remove() {},
  getContext: () => new Proxy({}, { get: (_, prop) => prop === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {} })
});
const stubMesh = function () { return { position: { set() {} }, rotation: {}, userData: {}, add() {}, visible: true }; };
const sandbox = {
  Math, console, performance: { now: () => 0 }, window: {}, navigator: { maxTouchPoints: 0 },
  document: { getElementById: stubEl, createElement: stubEl, querySelectorAll: () => [] },
  $: stubEl, thud: () => {}, toast: () => {}, whoosh: () => {}, blip: () => {},
  updateHUD: () => {}, placeActor: () => {}, buildProgressDots: () => {},
  buildCar: stubMesh, makeNameplate: stubMesh, makePickup: stubMesh,
  spinWheels: () => {}, setPlayerCar: () => {},
  scene: { add() {}, remove() {} },
  trackPoint: (d, x) => ({ x, z: -d, phi: 0 }),
  playerCar: { rotation: { y: 0, x: 0, z: 0 }, position: { set() {} } },
  remote: { connected: false, mesh: null },
  engineGain: null, acc: 0, lastT: 0, frame: { _lastN: null },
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
vm.runInContext([helpers, catalogue, state, physics, ramps, actors].join('\n'), sandbox);

const trackIds = ['horizon', 'metro', 'canyon', 'alpine'];
for (const tid of trackIds) {
  assert.ok(sandbox.TRACKS[tid], `Missing track ${tid}`);
  sandbox.trackId = tid;
  sandbox.roadType = sandbox.TRACKS[tid].defaultRoad;
  sandbox.resetRace('bots');
  assert.equal(sandbox.bots.length, 7, `Bots should spawn on ${tid}`);
  assert.equal(sandbox.ramps.length, 6, `Ramps should spawn on ${tid}`);
  assert.equal(sandbox.pickups.length, 8, `Pickups should spawn on ${tid}`);
  sandbox.state = 'racing';
  sandbox.P.speed = 65;
  sandbox.keys.gas = true; sandbox.keys.right = true;
  for (let f = 0; f < 90; f++) {
    sandbox.updatePlayer(1 / 60);
    sandbox.updateBots(1 / 60);
    const yaw = sandbox.P.heading + sandbox.P.slip;
    const outer = Math.abs(sandbox.P.x) + sandbox.vehicleHalfExtentX(sandbox.CARS[0].w, sandbox.CARS[0].l, yaw);
    assert.ok(outer <= sandbox.RAIL_INNER + 1e-6, `Guardrail containment failed on ${tid}`);
  }
}
console.log('ALL TRACK & UI REGRESSION TESTS PASSED.');
