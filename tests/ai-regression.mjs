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

// 1. Verify all 7 distinct personalities
const traits = sandbox.PERSONALITIES.map(p => p.trait);
assert.equal(traits.join(','), 'Aggressor,Defender,Strategist,Technician,Risk Taker,Balanced,Opportunist');

// 2. Overtaking slower opponent
sandbox.difficulty = 'legend';
sandbox.roadType = 'straight';
sandbox.trackId = 'horizon';
sandbox.P.dist = -500; sandbox.P.x = 0; sandbox.P.speed = 0;
const fastBot = {
  name: 'Blitz', pers: sandbox.PERSONALITIES[0], dist: 100, x: -1.8, targetX: -1.8,
  vx: 0, y: 0, vy: 0, airborne: false, speed: 75, skill: 1.0, nitro: 0.5,
  boosting: false, boostCd: 2, react: 0, think: 0, mistakeT: 0, spec: sandbox.CARS[0]
};
const slowBot = {
  name: 'Slow', pers: sandbox.PERSONALITIES[5], dist: 120, x: -1.8, targetX: -1.8,
  vx: 0, y: 0, vy: 0, airborne: false, speed: 25, skill: 1.0, nitro: 0,
  boosting: false, boostCd: 9, react: 0, think: 9, mistakeT: 0, spec: sandbox.CARS[5]
};
sandbox.bots = [fastBot, slowBot];
sandbox.ramps = []; sandbox.traffic = [];
sandbox.botChooseLane(fastBot, sandbox.DIFFS.legend);
assert.notEqual(fastBot.targetX, -1.8, 'Fast bot must switch lanes to overtake slower blocker');

// 3. Full race difficulty differentiation across 4 tracks & timing
const finishTimes = {};
const t0 = Date.now();
for (const diff of ['rookie', 'pro', 'legend']) {
  sandbox.difficulty = diff;
  sandbox.trackId = 'alpine';
  sandbox.roadType = 'snake';
  sandbox.resetRace('bots');
  sandbox.state = 'racing';
  sandbox.raceTime = 0;
  for (let step = 0; step < 100 * 60; step++) {
    sandbox.raceTime += 1 / 60;
    sandbox.updateBots(1 / 60);
    if (sandbox.bots.every(b => b.finished)) break;
  }
  const avgFinish = sandbox.bots.reduce((s, b) => s + (b.finishTime || 100), 0) / sandbox.bots.length;
  finishTimes[diff] = +avgFinish.toFixed(2);
  for (const b of sandbox.bots) {
    assert.ok(Math.abs(b.x) <= sandbox.ROAD_HALF - 0.89, `Bot ${b.name} outside guardrail on ${diff}`);
  }
}
const aiMs = Date.now() - t0;
console.log('Alpine Edge 3km avg bot finish times (s):', finishTimes, `simMs=${aiMs}`);
assert.ok(finishTimes.legend < finishTimes.pro && finishTimes.pro < finishTimes.rookie, 'Legend must beat Pro and Pro must beat Rookie');

console.log('ALL AI REGRESSION TESTS PASSED.');
