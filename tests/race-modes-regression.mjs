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

const storage = new Map();
const stubEl = () => ({
  style: {}, textContent: '', innerHTML: '', value: '', hidden: false,
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  querySelectorAll: () => [], appendChild() {}, remove() {}, setAttribute() {}, addEventListener() {},
  getContext: () => new Proxy({}, { get: (_, prop) => prop === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {} })
});
const stubMesh = function () { return { position: { set() {} }, scale: { set() {} }, rotation: {}, userData: {}, add() {}, visible: true }; };
const sandbox = {
  Math, console, setTimeout, clearTimeout, Date,
  performance: { now: () => 0, timeOrigin: 0 },
  window: {}, navigator: { maxTouchPoints: 0 },
  localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)) },
  document: { getElementById: stubEl, createElement: stubEl, querySelectorAll: () => [] },
  $: stubEl, thud: () => {}, toast: () => {}, whoosh: () => {}, blip: () => {},
  updateHUD: () => {}, placeActor: () => {}, buildProgressDots: () => {},
  buildCar: stubMesh, makeNameplate: stubMesh, makePickup: stubMesh,
  spinWheels: () => {}, setPlayerCar: () => {}, applyEnv: () => {}, setRoadType: r => { sandbox.roadType = r; },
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
vm.runInContext(sources + '\nwindow.__m={get state(){return state},set state(v){state=v},get mode(){return mode},get bots(){return bots},get traffic(){return traffic},get P(){return P},get raceTime(){return raceTime},set raceTime(v){raceTime=v},get trialDist(){return trialDist},set trialDist(v){trialDist=v},get elimTimer(){return elimTimer},set elimTimer(v){elimTimer=v},get roadType(){return roadType},resetRace,finishRace,eliminateLastRacer,getRecord,saveRecord,updatePlayer,updateBots,activeRaceDist};', sandbox);
const m = sandbox.window.__m;

// 1. All 6 modes initialize with expected bot & traffic counts
m.resetRace('single');
assert.equal(m.bots.length, 0); assert.equal(m.traffic.length, 14);
m.resetRace('bots');
assert.equal(m.bots.length, 7); assert.equal(m.traffic.length, 0);
m.resetRace('timetrial');
assert.equal(m.bots.length, 0); assert.equal(m.traffic.length, 0);
m.resetRace('elimination');
assert.equal(m.bots.length, 7); assert.equal(m.traffic.length, 0);
m.resetRace('drift');
assert.equal(m.bots.length, 0); assert.equal(m.traffic.length, 0);
assert.equal(m.roadType, 'snake', 'Drift Challenge must require Winding Road');

// 2. Time Trial distances & record persistence
m.trialDist = 5000;
assert.equal(m.activeRaceDist(), 5000);
m.resetRace('timetrial');
m.state = 'racing';
m.P.dist = 5005; m.P.finishTime = 62.45;
m.finishRace();
assert.equal(m.P.newRecord, true);
assert.equal(m.getRecord('timetrial'), 62.45);
// Slower run does not overwrite personal best
m.resetRace('timetrial');
m.state = 'racing';
m.P.dist = 5005; m.P.finishTime = 70.1;
m.finishRace();
assert.equal(m.P.newRecord, false);
assert.equal(m.getRecord('timetrial'), 62.45);

// 3. Elimination order, removal, and victory/defeat
m.resetRace('elimination');
m.state = 'racing';
m.P.dist = 500;
m.bots.forEach((b, idx) => { b.dist = 400 + idx * 50; });
m.eliminateLastRacer(); // bot 0 (dist=400) eliminated
assert.equal(m.bots[0].eliminated, true);
assert.equal(m.bots.filter(b => !b.eliminated).length, 6);
// Player in last place gets eliminated -> defeat
m.P.dist = 10;
m.eliminateLastRacer();
assert.equal(m.P.eliminated, true);
assert.equal(m.state, 'finished');

// 4. Drift Challenge scoring, combo & anti-farming
m.resetRace('drift');
m.state = 'racing';
// Stationary steering must not score drift points
m.P.speed = 0; m.P.heading = 0.4;
m.updatePlayer(1 / 60);
sandbox.stepDriftScore(1 / 60);
assert.equal(m.P.driftBank, 0, 'Stationary steering must not farm drift score');
// Valid high-speed drift through an S-bend accumulates bank & combo, then banks on exit
m.P.speed = 45; m.P.airborne = false; m.P.x = 0;
sandbox.keys.gas = true;
sandbox.keys.drift = true;
for (let i = 0; i < 120; i++) {
  // Hold a sustained intentional slide within the lane of this scoring fixture.
  m.P.x = 0;
  sandbox.keys.right = true;
  m.P.heading = i < 48 ? 0.22 : -0.22;
  m.updatePlayer(1 / 60);
  sandbox.stepDriftScore(1 / 60);
}
assert.ok(m.P.driftBank > 0, 'Valid drift must accumulate bank');
assert.ok(m.P.driftCombo >= 2, 'Sustained drift must build combo');
m.P.heading = 0; m.P.slip = 0;
sandbox.keys.drift = false;
m.updatePlayer(1 / 60);
sandbox.stepDriftScore(1 / 60);
assert.ok(m.P.driftScore > 0 && m.P.driftBank === 0, 'Exiting drift cleanly must bank score');


// The Phase 21A 140-tick ordinary steering reproducer.
m.resetRace('drift');
m.state='racing';
m.P.speed=36;
Object.assign(sandbox.keys,{gas:true,right:true,left:false,drift:false});
for(let i=0;i<240;i++){
  if(i===140) sandbox.keys.right=false;
  m.updatePlayer(1/120);
  sandbox.stepDriftScore(1/120);
}
assert.equal(m.P.driftBank,0);
assert.equal(m.P.driftScore,0);
console.log('Ordinary steering fixture: '+m.P.driftScore+' drift points (baseline 74)');

// Feed real input handlers through isolated keyboard, touch and standard-gamepad fixtures.
const keysListeners=new Map(), windowListeners=new Map(), touchListeners=new Map();
const driftButton={...stubEl(),dataset:{k:'drift'},addEventListener:(key,fn)=>touchListeners.set(key,fn)};
const pad={id:'Test standard pad',index:0,mapping:'standard',connected:true,axes:[0.95,0],
  buttons:Array.from({length:16},()=>({pressed:false,value:0}))};
sandbox.document.addEventListener=(key,fn)=>keysListeners.set(key,fn);
sandbox.document.querySelectorAll=selector=>selector==='.tbtn'?[driftButton]:[];
sandbox.window.addEventListener=(key,fn)=>windowListeners.set(key,fn);
sandbox.screen={orientation:null};
sandbox.initAudio=()=>{};
sandbox.navigator.getGamepads=()=>[pad];
vm.runInContext(['input','gamepad'].map(n=>fs.readFileSync('src/game/controls/'+n+'.js','utf8')).join('\n'),sandbox);

const keyEvent={code:'ShiftLeft',preventDefault(){}};
const touchEvent={button:0,pointerId:1,preventDefault(){}};
function startSlide(name){
  m.resetRace('drift');
  m.state='racing';
  m.P.speed=44;
  if(name==='gamepad'){
    pad.buttons[0]={pressed:true,value:1};
    pad.buttons[7]={pressed:true,value:0.9};
    sandbox.updateGamepad(0);
  }else{
    Object.assign(sandbox.keys,{gas:true,right:true});
    if(name==='keyboard') keysListeners.get('keydown')(keyEvent);
    else touchListeners.get('pointerdown')(touchEvent);
  }
  for(let i=0;i<230;i++){
    m.P.x=0;
    m.P.heading=0;
    m.updatePlayer(1/120);
    sandbox.stepDriftScore(1/120);
  }
  assert.equal(m.P.driftEligible,true,name);
  assert.ok(m.P.driftBank>0&&m.P.driftCombo>=2,name);
}
for(const name of ['keyboard','touch','gamepad']){
  startSlide(name);
  if(name==='keyboard') keysListeners.get('keyup')(keyEvent);
  else if(name==='touch') windowListeners.get('pointerup')(touchEvent);
  else {
    pad.buttons[0]={pressed:false,value:0};
    sandbox.updateGamepad(2000);
  }
  m.updatePlayer(1/120);
  sandbox.stepDriftScore(1/120);
  assert.ok(m.P.driftScore>0&&m.P.driftBank===0&&!m.P.driftEligible,name+' clean bank');
}
for(const invalid of [{airborne:true},{angVel:3},{impactTimer:0.6}]){
  startSlide('keyboard');
  Object.assign(m.P,invalid);
  sandbox.stepDriftScore(1/120);
  assert.equal(m.P.driftBank,0);
  assert.equal(m.P.driftScore,0);
  assert.equal(m.P.driftEligible,false);
}

console.log('ALL PHASE 12 RACE MODES REGRESSION TESTS PASSED.');
