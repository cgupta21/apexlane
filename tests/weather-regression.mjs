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
      dataset: {}, offsetWidth: 1, classList: makeClassList(),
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

let reducedMotion = false;
const store = new Map([['apexlane.records.v1', JSON.stringify({ 'tt:horizon:straight:apex:3000:pro': 40.1 })]]);
const sandbox = {
  Math, console, setTimeout, clearTimeout, Date,
  localStorage: {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  },
  performance: { now: () => 0, timeOrigin: 0 },
  window: { matchMedia: () => ({ matches: reducedMotion }) },
  navigator: { maxTouchPoints: 0 },
  document: { getElementById: getEl, createElement: () => getEl('tmp_' + Math.random()), querySelectorAll: () => [], hidden: false },
  $: getEl, thud: () => {}, toast: () => {}, whoosh: () => {}, blip: () => {},
  updateHUD: () => {}, placeActor: () => {}, buildProgressDots: () => {},
  buildCar: stubMesh, makeNameplate: stubMesh, makePickup: stubMesh,
  spinWheels: () => {}, setPlayerCar: () => {}, setRoadType: () => {},
  skyMat: { map: null, needsUpdate: false }, skyTexture: () => ({}),
  sun: { color: { setHex() {} }, intensity: 2.4, position: { set() {} } },
  hemi: { color: { setHex() {} }, groundColor: { setHex() {} }, intensity: 1.0 },
  groundMat: { color: { setHex() {} } }, mountMat: { color: { setHex() {} } },
  road: stubMesh(),
  lampHeadMat: { emissive: { setHex() {} }, emissiveIntensity: 0 },
  cloudMat: { color: { setHex() {} }, opacity: 0.3 },
  sunDisc: { material: { color: { setHex() {} } }, position: { y: 86 } },
  headLight: { intensity: 0 }, headMat: { emissiveIntensity: 1.6 },
  renderer: { toneMappingExposure: 1.12 },
  gfxActiveTier: 'high',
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

// 1. Track-specific restrictions
sandbox.trackId = 'horizon';
assert.equal(sandbox.setWeatherMode('snow'), 'clear');
assert.equal(sandbox.setWeatherMode('sand'), 'clear');
assert.equal(sandbox.setWeatherMode('storm'), 'storm');
sandbox.trackId = 'alpine';
assert.equal(sandbox.setWeatherMode('snow'), 'snow');
assert.equal(sandbox.setWeatherMode('storm'), 'clear');
sandbox.trackId = 'canyon';
assert.equal(sandbox.setWeatherMode('sand'), 'sand');
assert.equal(sandbox.setWeatherMode('storm'), 'storm');

// 2. Deterministic dynamic schedule & smooth transitions
const s1 = sandbox.buildWeatherSchedule('canyon', 4242);
const s2 = sandbox.buildWeatherSchedule('canyon', 4242);
assert.deepEqual(s1, s2);
sandbox.trackId = 'horizon';
sandbox.resetWeatherState('dynamic', 999, 'horizon');
assert.equal(sandbox.weatherState.mode, 'dynamic');
sandbox.state = 'paused';
sandbox.stepWeather(2.0);
assert.equal(sandbox.weatherState.elapsed, 0, 'paused time excluded from weather progression');
sandbox.state = 'racing';
sandbox.stepWeather(35.0);
assert.ok(sandbox.weatherState.elapsed >= 35.0);

// 3. Graphics preset particle scaling & bounded essential fog visibility
sandbox.resetWeatherState('storm', 100, 'horizon');
sandbox.gfxActiveTier = 'low';
sandbox.stepWeather(0.1);
sandbox.renderWeather(0.1);
const lowCount = sandbox.weatherState.activeParticles;
assert.ok(sandbox.scene.fog.near >= 22 && sandbox.scene.fog.far >= 145, 'essential visibility preserved on Low');
sandbox.gfxActiveTier = 'high';
sandbox.stepWeather(0.1);
sandbox.renderWeather(0.1);
const highCount = sandbox.weatherState.activeParticles;
assert.ok(highCount > lowCount, 'particle density scales with graphics quality');

// 4. Lightning accessibility & reduced motion
sandbox.weatherState.nextLightningT = 0.01;
sandbox.lightningFlashesEnabled = false;
sandbox.stepWeather(0.05);
assert.equal(sandbox.weatherState.lightningFlash, 0, 'lightning toggle disables flash');
sandbox.lightningFlashesEnabled = true;
reducedMotion = true;
sandbox.weatherState.nextLightningT = 0.01;
sandbox.stepWeather(0.05);
assert.equal(sandbox.weatherState.lightningFlash, 0, 'prefers-reduced-motion disables flash');
reducedMotion = false;

// 5. Unchanged driving physics & personal record preservation across weather
function simStraight(wCond) {
  sandbox.trackId = 'horizon';
  sandbox.setWeatherMode(wCond);
  sandbox.resetRace('timetrial');
  sandbox.skipIntro();
  sandbox.state = 'racing';
  sandbox.keys.gas = true;
  for (let i = 0; i < 120; i++) {
    sandbox.updatePlayer(1 / 120);
    sandbox.stepWeather(1 / 120);
  }
  return { dist: sandbox.P.dist, speed: sandbox.P.speed };
}
const clearRun = simStraight('clear');
const stormRun = simStraight('storm');
const fogRun = simStraight('fog');
assert.equal(clearRun.dist, stormRun.dist);
assert.equal(clearRun.speed, stormRun.speed);
assert.equal(clearRun.dist, fogRun.dist);
assert.equal(sandbox.loadRecords()['tt:horizon:straight:apex:3000:pro'], 40.1, 'existing personal record preserved');

// 6. Multiplayer weather synchronization (host -> guest offer + snapshot)
sandbox.isHost = true;
sandbox.remoteHello = { carIdx: 1, color: 0x1450c8, custom: null };
sandbox.conn = { open: true, send() {} };
sandbox.trackId = 'canyon';
sandbox.setWeatherMode('sand');
assert.equal(sandbox.startOnlineRace(), true);
assert.equal(sandbox.onlineRace.offer.weather, 'sand');
assert.ok(Number.isFinite(sandbox.onlineRace.offer.weatherSeed));

// Guest receives world snapshot with weather state
sandbox.isHost = false;
sandbox.onlineRace.goAt = 100;
sandbox.onlineRace.lastWorldSeq = 0;
sandbox.state = 'racing';
const snapshot = {
  t: 'world', id: sandbox.onlineRace.id, seq: 1, elapsed: 19000,
  w: ['clear', 'sand', 0.65, 18.5, 0, null],
  impacts: [],
  pickups: sandbox.pickups.map(() => 0),
  bots: sandbox.bots.map(() => [0, 0, 0, 0, 10, 0, 0, 0, 0, 0, 0, 0, 0, [0, 0, 0, 0]])
};
sandbox.receiveWorldSnapshot(snapshot, 19100);
assert.equal(sandbox.weatherState.target, 'sand');
assert.equal(sandbox.weatherState.blend, 0.65);
let guestThunder=0;
const originalThunder=sandbox.thunderSfx;
sandbox.thunderSfx=()=>guestThunder++;
const stormSnapshot={...snapshot,seq:2,elapsed:19300,w:['sand','storm',0.7,18.8,1,18.8]};
sandbox.receiveWorldSnapshot(stormSnapshot,19400);
sandbox.receiveWorldSnapshot({...stormSnapshot,seq:3,elapsed:19400,w:['sand','storm',0.73,18.9,1,18.8]},19500);
sandbox.receiveWorldSnapshot(stormSnapshot,19500);
sandbox.stepWeather(1);
assert.equal(guestThunder,1,'repeated and reordered snapshots play one host thunder event');
assert.equal(sandbox.weatherState.elapsed,18.9,'guest simulation does not independently advance weather');
sandbox.thunderSfx=originalThunder;

// 7. Resource cleanup on quitToMenu & thunderSfx mute safety
sandbox.quitToMenu();
assert.equal(sandbox.weatherState.activeParticles, 0);
sandbox.muted = true;
sandbox.thunderSfx(); // should safely no-op


// 8. Run the real frame scheduler at all nine callback/render combinations.
const weatherCode=fs.readFileSync('src/game/world/weather.js','utf8');
const frameCode=fs.readFileSync('src/game/core/game-loop.js','utf8');
function runWeatherClock(hz,cap,weather,seconds){
  let clock=0;
  const thunder=[], noop=()=>{};
  const err={style:{},textContent:''};
  const sim={
    window:{matchMedia:()=>({matches:false})}, document:{hidden:false},
    performance:{now:()=>clock}, requestAnimationFrame:noop,
    state:'racing',mode:'single',raceTime:0,trackId:'canyon',
    P:{speed:20,score:0},eventCd:0,toastTimer:0, GAME_MODES:{single:{endless:true}},
    gfxSettings:{fpsLimit:cap},renderer:{render:noop}, scene:{},camera:{},
    lerp:(a,b,t)=>a+(b-a)*t,$:id=>id==='errbox'?err:null,
    updateRemote:noop,updatePlayer:noop,updateBots:noop,updateTraffic:noop,updatePickups:noop,
    checkCollisions:noop,updateHUD:noop,updateWorld:noop,updateVehicleHeadlights:noop,
    updateFlames:noop,updateSmoke:noop,thunderSfx:()=>thunder.push(sim.weatherState.lastLightningAt)
  };
  vm.createContext(sim);
  vm.runInContext(weatherCode+'\n'+frameCode,sim);
  sim.resetWeatherState(weather,4242,'canyon');
  const snapshots=[];
  for(let i=1;i<=seconds*hz;i++){
    // A tiny positive epsilon absorbs floating-point representation of the exact final tick.
    clock=i*1000/hz+(i%hz===0?0.000001:0);
    sim.frame(clock);
    if(i%hz===0) snapshots.push([sim.weatherState.current,sim.weatherState.target,sim.weatherState.blend]);
  }
  const elapsed=sim.weatherState.elapsed;
  const count=thunder.length;
  sim.state='paused';
  for(let i=1;i<=hz*2;i++){clock=(seconds+i/hz)*1000;sim.frame(clock);}
  assert.equal(sim.weatherState.elapsed,elapsed);
  assert.equal(thunder.length,count);
  assert.equal(err.style.display,undefined,err.textContent);
  return {elapsed,clock:sim.raceTime,snapshots,thunder};
}
for(const [weather,seconds] of [['dynamic',110],['storm',65]]){
  const baseline=runWeatherClock(120,0,weather,seconds);
  assert.ok(Math.abs(baseline.elapsed-seconds)<1e-8,JSON.stringify({weather,time:baseline.elapsed}));
  if(weather==='storm') assert.ok(baseline.thunder.length>=4);
  else assert.ok(new Set(baseline.snapshots.map(row=>row[1])).size>1);
  for(const hz of [30,60,120]) for(const cap of [30,60,0]){
    const run=runWeatherClock(hz,cap,weather,seconds);
    assert.equal(run.elapsed,run.clock,'weather moves with simulation time');
    assert.deepEqual(run,baseline,weather+' '+hz+' Hz / cap '+cap);
  }
  console.log(weather,baseline.elapsed.toFixed(2)+'s',baseline.thunder.length+' thunder events across all 9 schedules');
}
for(const cap of [0,60,30]){
  const result=runWeatherClock(60,cap,'dynamic',10);
  assert.ok(Math.abs(result.elapsed-10)<1e-9);
}

console.log('weather-regression.mjs: ALL PASSED');
