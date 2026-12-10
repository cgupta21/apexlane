import fs from 'node:fs';
import vm from 'node:vm';

const helpers = fs.readFileSync('src/game/shared/helpers.js', 'utf8');
const catalogue = fs.readFileSync('src/game/config/catalogue.js', 'utf8');
const state = fs.readFileSync('src/game/core/game-state.js', 'utf8');
const physics = fs.readFileSync('src/game/core/physics.js', 'utf8');

const stubMesh = () => ({ position: { set() {} }, rotation: {}, userData: {} });
const sandbox = {
  Math, console, performance: { now: () => 0 }, window: {}, navigator: { maxTouchPoints: 0 },
  document: { getElementById: () => ({ style: {}, classList: { add() {}, remove() {} }, querySelectorAll: () => [] }) },
  $: () => ({ style: {}, classList: { add() {}, remove() {} }, querySelectorAll: () => [] }),
  thud: () => {}, toast: () => {}, whoosh: () => {}, blip: () => {},
  handleVertical: (o, prevDist, dt) => {
    if (o.airborne) { o.vy -= 22 * dt; o.y += o.vy * dt; if (o.y <= 0) { o.y = 0; o.vy = 0; o.airborne = false; } }
  },
  placeActor: () => {},
  bots: [], traffic: [], ramps: [], pickups: [],
  remote: { connected: false },
  selCar: 0, selColor: 0,
  trackPoint: (d, x) => ({ x, z: -d, phi: 0 }),
  scene: { add() {} },
  buildCar: stubMesh,
  spinWheels: () => {}
};
vm.createContext(sandbox);
vm.runInContext(helpers + '\n' + catalogue + '\n' + state + '\n' + physics, sandbox);

function assertFinite(label, obj, keys) {
  for (const k of keys) {
    if (!Number.isFinite(obj[k])) throw new Error(`${label}.${k} is not finite: ${obj[k]}`);
  }
}

// 1. All 6 vehicles: steering, guardrail containment, straight & winding roads
for (let idx = 0; idx < sandbox.CARS.length; idx++) {
  for (const road of ['straight', 'snake']) {
    sandbox.selCar = idx;
    sandbox.roadType = road;
    sandbox.P.dist = 0; sandbox.P.x = 0; sandbox.P.y = 0; sandbox.P.vy = 0;
    sandbox.P.speed = sandbox.CARS[idx].top; sandbox.P.heading = 0; sandbox.P.slip = 0;
    sandbox.P.angVel = 0; sandbox.P.kbX = 0; sandbox.P.roll = 0; sandbox.P.rollVel = 0;
    sandbox.P.suspY = 0; sandbox.P.suspVy = 0; sandbox.P.impactTimer = 0;
    sandbox.keys.gas = true; sandbox.keys.right = true; sandbox.keys.nitro = true;
    for (let f = 0; f < 120; f++) {
      sandbox.updatePlayer(1 / 60);
      assertFinite(`car[${idx}]/${road}`, sandbox.P, ['x', 'y', 'speed', 'heading', 'suspY', 'pitch', 'roll']);
      const yaw = sandbox.P.heading + sandbox.P.slip;
      const outer = Math.abs(sandbox.P.x) + sandbox.vehicleHalfExtentX(sandbox.CARS[idx].w, sandbox.CARS[idx].l, yaw);
      if (outer > sandbox.RAIL_INNER + 1e-6) {
        throw new Error(`Guardrail penetration for ${sandbox.CARS[idx].id} on ${road}: ${outer}`);
      }
    }
  }
}

// 2. Minor & severe collisions + simultaneous multi-car collision + recovery
sandbox.roadType = 'straight';
sandbox.selCar = 4; // Rally 1240kg
sandbox.P.dist = 200; sandbox.P.x = 0; sandbox.P.speed = 85; sandbox.P.airborne = false; sandbox.P.y = 0;
sandbox.P.angVel = 0; sandbox.P.kbX = 0; sandbox.P.rollVel = 0; sandbox.P.impactTimer = 0;
const botA = { dist: 204.0, x: 0.5, y: 0, speed: 25, vx: 0, spec: sandbox.CARS[5], pers: { aggr: 1 }, mesh: stubMesh() };
const trafB = { dist: 201.0, x: -1.4, y: 0, speed: 20, vx: 0, cruise: 20, spec: sandbox.CARS[2], mesh: stubMesh() };
sandbox.bots = [botA];
sandbox.traffic = [trafB];
sandbox.checkCollisions();
if (!sandbox.P.airborne || sandbox.P.vy <= 0 || sandbox.P.angVel === 0 || (botA.angVel || 0) === 0) {
  throw new Error('Severe multi-car collision missing expected reactions');
}
for (let f = 0; f < 90; f++) {
  sandbox.updatePlayer(1 / 60);
  sandbox.stepActorDynamics(botA, 1 / 60);
  sandbox.stepActorDynamics(trafB, 1 / 60);
}
if (sandbox.P.airborne || sandbox.P.impactTimer > 0) throw new Error('Player did not land/recover within 1.5s');

// 3. 30 / 60 / 120 FPS suspension & weight transfer consistency + performance timing
const t0 = Date.now();
for (const fps of [30, 60, 120]) {
  const dt = 1 / fps;
  sandbox.selCar = 0;
  sandbox.P.speed = 40; sandbox.P.x = 0; sandbox.P.heading = 0; sandbox.P.y = 2.0; sandbox.P.vy = -8.0; sandbox.P.airborne = true;
  sandbox.P.suspY = 0; sandbox.P.suspVy = 0; sandbox.P.pitch = 0; sandbox.P.roll = 0;
  sandbox.keys.gas = true; sandbox.keys.brake = false; sandbox.keys.right = true; sandbox.keys.nitro = false;
  let minSuspY = 0, pitchAccel = 0;
  for (let i = 0; i < fps; i++) {
    sandbox.updatePlayer(dt);
    if (sandbox.P.suspY < minSuspY) minSuspY = sandbox.P.suspY;
    if (i === Math.round(fps * 0.35)) pitchAccel = sandbox.P.pitch;
  }
  const rollRight = sandbox.P.roll;
  sandbox.keys.gas = false; sandbox.keys.brake = true; sandbox.keys.right = false;
  for (let i = 0; i < Math.round(fps * 0.25); i++) sandbox.updatePlayer(dt);
  const pitchBrake = sandbox.P.pitch;
  if (minSuspY >= 0 || pitchAccel >= 0 || pitchBrake <= 0 || rollRight <= 0) {
    throw new Error(`Suspension/weight-transfer sign error at ${fps} FPS`);
  }
}
const elapsedMs = Date.now() - t0;
console.log(`ALL PHASE D REGRESSION TESTS PASSED (${elapsedMs} ms total).`);
