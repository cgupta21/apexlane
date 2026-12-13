import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = [
  'shared/helpers.js', 'config/catalogue.js', 'vehicles/actors.js',
  'core/game-state.js', 'core/physics.js', 'multiplayer/online.js',
  'core/game-loop.js', 'ui/game-menu.js',
].map(file => readFileSync(new URL('../src/game/' + file, import.meta.url), 'utf8')).join('\n');

function clients({ latency = 0, extraDelay = () => 0, drop = () => false, hostCar = 0, guestCar = 5 } = {}) {
  let now = 0;
  let nextTimer = 0;
  let timers = new Map();
  let random = 10;
  const packets = [];
  function schedule(fn, delay) {
    const id = ++nextTimer;
    timers.set(id, { at: now + delay, fn });
    return id;
  }
  function makeClient(isHost, car, offset) {
    const elements = new Map();
    const noop = () => {};
    function element() {
      const classes = new Set();
      const events = new EventEmitter();
      return {
        style: {}, value: isHost ? 'Host' : 'Guest',
        classList: {
          add: c => classes.add(c), remove: c => classes.delete(c),
          contains: c => classes.has(c),
        },
        addEventListener: (...args) => events.on(...args.slice(0, 2)),
        click: () => events.emit('click'),
        querySelectorAll: () => [], appendChild: noop,
        setAttribute: noop,
      };
    }
    class Mesh {
      constructor() {
        this.position = { set: noop };
        this.rotation = {};
        this.scale = { set: noop };
        this.userData = {};
      }
      add() {}
    }
    const document = {
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, element());
        return elements.get(id);
      },
      createElement: element, querySelectorAll: () => [], addEventListener: noop,
    };
    const ctx = vm.createContext({
      console, document, window: { addEventListener: noop }, navigator: {},
      THREE: { SpotLight: Mesh, Vector3: Mesh, Object3D: Mesh },
      scene: { add: noop, remove: noop }, renderer: { render: noop }, camera: {},
      performance: { now: () => now + offset },
      setTimeout: schedule, clearTimeout: id => timers.delete(id),
      crypto: { getRandomValues: array => array.map(() => ++random) },
      requestAnimationFrame: noop, initAudio: noop, blip: noop, thud: noop, whoosh: noop,
      engineGain: null, spawnRamps: noop, handleVertical: noop, updateHUD: noop,
      updateFlames: noop, updateSmoke: noop, updateVehicleHeadlights: noop, updateWorld: noop,
      buildCar: () => new Mesh(), makePickup: () => new Mesh(), makeNameplate: () => new Mesh(),
    });
    vm.runInContext(source, ctx);
    ctx.updateVehicleHeadlights = noop;
    ctx.updateWorld = noop;
    ctx.isHost = isHost;
    ctx.selCar = car;
    ctx.roomCodeStr = 'ABC234';
    return ctx;
  }
  const host = makeClient(true, hostCar, 325);
  const guest = makeClient(false, guestCar, 7450);
  const pair = [new EventEmitter(), new EventEmitter()];
  for (let i = 0; i < pair.length; i++) {
    const connection = pair[i], friend = pair[1 - i];
    connection.open = false;
    connection.send = msg => {
      packets.push({ from: i, msg });
      if (!drop(i, msg)) schedule(() => {
        if (connection.open && friend.open) friend.emit('data', msg);
      }, latency + extraDelay(i, msg));
    };
    connection.close = () => {
      if (!connection.open) return;
      connection.open = friend.open = false;
      connection.emit('close');
      friend.emit('close');
    };
  }
  function step(ms) {
    const end = now + ms;
    while (now < end) {
      now = Math.min(end, now + 10);
      let due;
      while ((due = Array.from(timers).find(([, timer]) => timer.at <= now))) {
        timers.delete(due[0]);
        due[1].fn();
      }
      for (const ctx of [host, guest]) {
        ctx.frame(ctx.performance.now());
        assert.equal(ctx.$('errbox').style.display, undefined, ctx.$('errbox').textContent);
      }
    }
  }
  function connect() {
    host.wireConn(pair[0]); guest.wireConn(pair[1]);
    for (const conn of pair) conn.open = true;
    for (const conn of pair) conn.emit('open');
    step(latency + 10);
  }
  return { host, guest, step, connect, pair, packets };
}

const stateOf = (car) => [car.dist, car.x, car.speed, car.y, car.pitch];
const opts = (car) => [car.dist, car.x, car.speed, car.skill, car.react, car.targetX, car.think,
  car.nitro, car.boostCd, car.changeT, car.aware, car.cruise, car.spin, car.spec?.id];
const capture = (c, name) => Array.from(c[name], opts);
const assertGridAgreement = ({ host, guest }) => {
  assert.equal(host.onlineRace.id, guest.onlineRace.id);
  assert.deepEqual(stateOf(host.P), stateOf(guest.remote));
  assert.deepEqual(stateOf(guest.P), stateOf(host.remote));
  assert.equal(host.P.dist, guest.P.dist);
  assert.equal(host.P.x, -guest.P.x);
  for (const group of ['bots', 'traffic', 'pickups']) {
    assert.deepEqual(capture(host, group), capture(guest, group), group);
  }
};

test('all 36 combinations on all three difficulties have clearance on each road', () => {
  const game = clients();
  game.connect();
  const { host, guest, step } = game;
  for (const road of ['straight', 'snake']) {
    for (const difficulty of ['rookie', 'pro', 'legend']) {
      for (let mine = 0; mine < host.CARS.length; mine++) {
        for (let theirs = 0; theirs < guest.CARS.length; theirs++) {
          host.roadType = road;
          host.difficulty = difficulty;
          host.selCar = mine;
          host.remoteHello = { carIdx: theirs, color: guest.CARS[theirs].colors[0] };
          host.state = 'finished';
          assert.equal(host.startOnlineRace(), true);
          step(40);
          assertGridAgreement(game);
          const all = [{ dist: host.P.dist, x: host.P.x, spec: host.CARS[mine] },
            { dist: host.remote.dist, x: host.remote.x, spec: host.CARS[theirs] }, ...host.bots];
          assert.equal(all.length, 8);
          for (const [i, a] of all.entries()) {
            assert.ok(Math.abs(a.x) + a.spec.w / 2 < host.ROAD_HALF);
            for (const b of all.slice(i + 1)) {
              assert.ok(Math.abs(a.dist - b.dist) >= (a.spec.l + b.spec.l) / 2 + 2.9
                || Math.abs(a.x - b.x) >= (a.spec.w + b.spec.w) / 2 + 2);
            }
          }
        }
      }
    }
  }
});

for (const road of ['straight', 'snake']) {
  test(road + ': ready barrier, frozen countdown, and forward launch at 240 ms RTT', () => {
    const game = clients({ latency: 120 });
    const { host, guest, step, connect, packets } = game;
    assert.equal(host.startOnlineRace(), false);
    connect();
    host.roadType = road; host.difficulty = 'rookie'; host.nitroMode = 'overdrive';
    guest.roadType = road === 'straight' ? 'snake' : 'straight';
    guest.difficulty = 'legend'; guest.nitroMode = 'street';
    host.P.contactCd = guest.P.contactCd = 42;
    host.acc = guest.acc = 12;
    host.$('btnStartOnline').click();
    assert.equal(host.onlineRace.goAt, null);
    step(100);
    assert.equal(guest.onlineRace, null);
    step(1200);
    assertGridAgreement(game);
    assert.equal(guest.roadType, road);
    assert.equal(guest.difficulty, 'rookie');
    assert.equal(guest.nitroMode, 'overdrive');
    assert.equal(guest.P.nitro, 0.9);
    assert.equal(host.onlineRace.goAt - 325, guest.onlineRace.goAt - 7450);
    host.keys.gas = guest.keys.gas = true;
    const baseline = [stateOf(host.P), stateOf(guest.P), capture(host, 'bots')];
    step(host.onlineRace.goAt - host.performance.now() - 40);
    assert.deepEqual([stateOf(host.P), stateOf(guest.P), capture(host, 'bots')], baseline);
    for (const c of [host, guest]) {
      assert.equal(c.state, 'countdown');
      assert.equal(c.raceTime, 0); assert.equal(c.acc, 0);
      assert.equal(c.P.contactCd, 0); assert.equal(c.P.kbX, 0);
    }
    assert.ok(packets.some(({ from, msg }) => from === 0 && msg.phase === 'grid'));
    assert.ok(packets.some(({ from, msg }) => from === 1 && msg.phase === 'grid'));
    step(100);
    for (const c of [host, guest]) {
      assert.equal(c.state, 'racing');
      assert.ok(c.P.dist > 0 && c.P.speed > 0);
      assert.equal(c.P.contactCd, 0); assert.equal(c.P.kbX, 0);
      assert.equal(c.P.angVel, 0); assert.equal(c.P.impactTimer, 0);
    }
    step(250); // Allow the first moving snapshot to traverse the 120 ms link.
    for (const c of [host, guest]) assert.ok(c.remote.speed > 0);
  });
}

test('later clock samples correct a delayed readiness message', () => {
  const game = clients({ latency: 80, extraDelay: (_, msg) => msg.t === 'ready' ? 700 : 0 });
  game.connect(); game.host.startOnlineRace(); game.step(1800);
  assert.equal(game.host.onlineRace.clock.rtt, 160);
  assert.equal(game.host.onlineRace.goAt - 325, game.guest.onlineRace.goAt - 7450);
});

test('guest Restart and Race Again cannot reset the race, host can', () => {
  const { host, guest, connect, step } = clients({ latency: 60 });
  connect(); host.startOnlineRace(); step(5000);
  const old = guest.onlineRace.id;
  const before = guest.raceTime;
  guest.$('btnRestart').click(); step(130);
  assert.equal(guest.onlineRace.id, old);
  assert.ok(guest.raceTime > before);
  host.$('btnRestart').click(); step(300);
  assert.notEqual(guest.onlineRace.id, old);
  assert.equal(host.onlineRace.id, guest.onlineRace.id);
  assert.equal(guest.raceTime, 0);
  step(5000);
  host.finishRace(); guest.finishRace();
  const next = guest.onlineRace.id;
  guest.$('btnAgain').click(); step(130);
  assert.equal(guest.onlineRace.id, next);
  assert.equal(guest.state, 'finished');
  host.$('btnAgain').click(); step(300);
  assert.notEqual(guest.onlineRace.id, next);
  assertGridAgreement({ host, guest });
});

test('no launch without confirmation that the guest armed its countdown', () => {
  const { host, guest, connect, step } = clients({
    latency: 40, drop: (_, packet) => packet.t === 'countdown-ack',
  });
  connect(); host.startOnlineRace(); step(4500);
  assert.equal(host.onlineRace, null);
  assert.equal(guest.onlineRace, null);
  assert.equal(host.state, 'menu');
  assert.equal(guest.state, 'menu');
});

test('closed channel aborts the round and stale callbacks cannot reinitialize it', () => {
  const { host, guest, connect, pair, step } = clients();
  connect(); host.startOnlineRace(); step(4500);
  const previous = host.onlineRace.offer;
  pair[1].close();
  pair[0].emit('data', previous);
  assert.equal(host.onlineRace, null);
  assert.equal(guest.onlineRace, null);
  assert.equal(host.remote.connected, false);
  assert.equal(guest.$('joinCode').value, 'ABC234');
  assert.equal(host.$('btnStartOnline').disabled, true);
  // A replacement connection can occupy the host's vacant slot.
  guest.destroyPeer(); connect(); host.startOnlineRace(); step(50);
  assert.notEqual(guest.onlineRace.id, previous.id);
  assertGridAgreement({ host, guest });
});

test('stale, malformed, and reordered packets cannot affect physics, valid collisions still do', () => {
  const { host, guest, connect, step, pair } = clients({ drop: (_, msg) => msg.t === 'pos' });
  connect(); host.startOnlineRace(); step(4500);
  const now = host.performance.now();
  const sample = {
    t: 'pos', id: host.onlineRace.id, seq: 2, phase: 'race',
    elapsed: now - host.onlineRace.goAt, dist: 104, x: 0.45, y: 0,
    speed: 7, pitch: 0.2, roll: -0.3, yaw: 0.35, steer: 0.1, vx: 0, time: 0,
  };
  Object.assign(host.P, { dist: 100, x: 0, speed: 45 });
  host.bots = []; host.traffic = [];
  const recv = msg => pair[0].emit('data', msg);
  recv({ ...sample, id: 'previous-round', seq: 10 });
  recv({ ...sample, elapsed: sample.elapsed - 1000, seq: 11 });
  recv({ ...sample, speed: Infinity, seq: 12 });
  assert.equal(host.onlineRace.lastPosition, null);
  host.checkCollisions();
  assert.equal(host.P.dist, 100);
  assert.equal(host.P.speed, 45);
  recv(sample);
  recv({ ...sample, seq: 1, dist: 70 });
  recv({ ...sample, seq: 2, dist: 70 });
  host.updateRemote(0.01, now);
  assert.equal(host.remote.dist, 104);
  assert.equal(host.remote.leanY, sample.yaw);
  assert.equal(host.remote.pitch, sample.pitch);
  assert.equal(host.remote.roll, sample.roll);
  assert.equal(host.remote.steerAngle, sample.steer);
  host.checkCollisions();
  assert.ok(host.P.dist < 100 && host.P.speed < 45);
  assert.ok(host.P.airborne && host.P.angVel !== 0 && host.P.kbX !== 0);
  guest.lastT = guest.performance.now();
  step(800);
  assert.equal(host.remoteRaceLive(host.performance.now()), false);
  assert.ok(!host.onlineRace.tracking);
});

test('single-player positions remain centered with the original seven-bot grid in bot mode', () => {
  const { host } = clients();
  host.resetRace('single');
  assert.equal(host.P.dist, 0);
  assert.equal(host.P.x, 0);
  assert.equal(host.bots.length, 0);
  host.resetRace('bots');
  assert.equal(host.P.dist, 0);
  assert.equal(host.P.x, 0);
  assert.equal(host.bots.length, 7);
  assert.equal(host.bots[0].dist, 13);
  assert.equal(host.bots[0].x, -3.6);
});
