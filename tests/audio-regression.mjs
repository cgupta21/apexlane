import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const helpers = fs.readFileSync('src/game/shared/helpers.js', 'utf8');
const catalogue = fs.readFileSync('src/game/config/catalogue.js', 'utf8');
const audioSrc = fs.readFileSync('src/game/systems/audio.js', 'utf8');

const storage = new Map();
let createdCtx = 0;
let createdNodes = 0;
function makeParam(val = 0) {
  return { value: val, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime(v) { this.value = v; } };
}
function FakeAudioContext() {
  createdCtx++;
  this.state = 'running';
  this.currentTime = 1.0;
  this.sampleRate = 44100;
  this.destination = {};
  this.resume = () => {};
  this.createDynamicsCompressor = () => { createdNodes++; return { threshold: makeParam(), knee: makeParam(), ratio: makeParam(), attack: makeParam(), release: makeParam(), connect() {} }; };
  this.createGain = () => { createdNodes++; return { gain: makeParam(), connect() {} }; };
  this.createOscillator = () => { createdNodes++; return { type: 'sine', frequency: makeParam(), connect() {}, start() {}, stop() {} }; };
  this.createBiquadFilter = () => { createdNodes++; return { type: 'lowpass', frequency: makeParam(), Q: makeParam(), connect() {} }; };
  this.createBuffer = (ch, len) => ({ getChannelData: () => new Float32Array(len) });
  this.createBufferSource = () => { createdNodes++; return { buffer: null, loop: false, connect() {}, start() {}, stop() {} }; };
  this.createStereoPanner = () => { createdNodes++; return { pan: makeParam(), connect() {} }; };
}

const sandbox = {
  Math, console, JSON, Object, Array, Number, Float32Array,
  localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)) },
  window: { AudioContext: FakeAudioContext },
  document: { hidden: false },
  state: 'racing',
  selCar: 0, trackId: 'horizon', mode: 'bots',
  P: { dist: 100, x: 0, speed: 50, heading: 0, slip: 0, airborne: false, boosting: false, drifting: false },
  keys: { gas: true, brake: false },
  bots: [
    { dist: 112, x: -2, speed: 48, spec: null, eliminated: false, mesh: { visible: true } },
    { dist: 125, x: 2, speed: 52, spec: null, eliminated: false, mesh: { visible: true } },
    { dist: 140, x: 0, speed: 55, spec: null, eliminated: false, mesh: { visible: true } },
    { dist: 180, x: 3, speed: 50, spec: null, eliminated: false, mesh: { visible: true } }
  ],
  remote: { connected: false, mesh: null }
};
vm.createContext(sandbox);
vm.runInContext(helpers + '\n' + catalogue + '\n' + audioSrc, sandbox);

// 1. All 10 vehicles have distinct engine profiles
assert.equal(Object.keys(sandbox.ENGINE_PROFILES).length, 10);
for (const car of sandbox.CARS) {
  assert.ok(sandbox.ENGINE_PROFILES[car.id], `Missing engine profile for ${car.id}`);
}

// 2. RPM & virtual gear shift mapping
const r1 = sandbox.computeEngineRpm(20, 82, 6);
const r2 = sandbox.computeEngineRpm(75, 82, 6);
assert.ok(r2.gear > r1.gear, 'Higher speed must shift up virtual gear');
assert.ok(r1.rpm >= 0.18 && r1.rpm <= 1.0 && r2.rpm >= 0.18 && r2.rpm <= 1.0);

// 3. Single AudioContext & bounded node creation across repeated initAudio() & updateAudio()
sandbox.initAudio();
sandbox.initAudio();
assert.equal(createdCtx, 1, 'Must never create duplicate AudioContexts');
const initialNodes = createdNodes;
for (let i = 0; i < 60; i++) sandbox.updateAudio(1 / 60);
assert.equal(createdNodes, initialNodes, 'updateAudio must reuse pooled nodes without per-frame allocation');
assert.equal(sandbox.oppVoices.length, 3, 'Opponent voices must be capped at 3');

// 4. Collision & scrape cooldowns prevent per-frame spam
const beforeThud = createdNodes;
sandbox.thud(1.0);
sandbox.thud(1.0);
assert.equal(createdNodes - beforeThud, 3, 'Second thud within cooldown must be suppressed');

// 5. Volume persistence & reset
sandbox.audioSettings.master = 0.4;
sandbox.saveAudioSettings();
assert.equal(JSON.parse(storage.get('apexlane.audio.v1')).master, 0.4);
sandbox.resetAudioSettings();
assert.equal(sandbox.audioSettings.master, 0.85);

// 6. Missing Web Audio API fallback does not throw
const noAudioSandbox = { Math, console, JSON, Object, Array, Number, localStorage: { getItem: () => null, setItem() {} }, window: {}, document: { hidden: false } };
vm.createContext(noAudioSandbox);
vm.runInContext(helpers + '\n' + catalogue + '\n' + audioSrc, noAudioSandbox);
noAudioSandbox.initAudio();
noAudioSandbox.updateAudio(1 / 60);
noAudioSandbox.thud(1);
noAudioSandbox.blip(440, 0.1);
noAudioSandbox.whoosh(true);
assert.equal(noAudioSandbox.audioCtx, null);

console.log('ALL PHASE 13 AUDIO REGRESSION TESTS PASSED.');
