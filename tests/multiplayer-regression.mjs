import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = [
  'shared/helpers.js', 'config/catalogue.js', 'vehicles/actors.js', 'systems/profile.js',
  'core/game-state.js', 'core/physics.js', 'multiplayer/online.js', 'multiplayer/interactions.js',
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
    const storage = new Map();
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
      localStorage: {
        getItem: key => storage.get(key) ?? null,
        setItem: (key, value) => storage.set(key, value),
      },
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
  host.P.dist = host.RACE_DIST;
  guest.P.dist = guest.RACE_DIST;
  host.finishRace(); guest.finishRace();
  host.bots.forEach(bot => { bot.finished = true; });
  step(200);
  assert.ok(host.onlineRace.result && guest.onlineRace.result);
  const next = guest.onlineRace.id;
  guest.$('btnAgain').click(); step(130);
  assert.equal(guest.onlineRace.id, next);
  assert.equal(guest.state, 'finished');
  host.$('btnAgain').click(); step(300);
  assert.notEqual(guest.onlineRace.id, next);
  assertGridAgreement({ host, guest });
});

test('the host publishes one ordered result after both drivers and the bots finish', () => {
  const game = clients({ latency: 20 });
  const { host, guest, step, packets } = game;
  game.connect();
  host.startOnlineRace();
  step(5000);
  const raceId = host.onlineRace.id;
  host.P.dist = host.RACE_DIST;
  host.finishRace();
  assert.equal(host.$('finishTitle').textContent, 'Waiting for official results');
  assert.equal(host.$('resultsTable').innerHTML, '');
  assert.equal(host.profile.stats.onlineCompleted, 0);

  host.bots[0].finished = true;
  step(120);
  guest.P.dist = guest.RACE_DIST;
  guest.finishRace();
  step(120);
  assert.equal(guest.profile.stats.onlineCompleted, 0);
  host.bots.forEach(bot => { bot.finished = true; });
  step(120);
  const result = host.onlineRace.result;
  assert.deepEqual(JSON.parse(JSON.stringify(guest.onlineRace.result)), JSON.parse(JSON.stringify(result)));
  assert.deepEqual(Array.from(result.slice(0, 4), row => row.id), ['host', 'bot:0', 'guest', 'bot:1']);
  assert.equal(host.$('resultsTable').innerHTML.replace(' class="me"', ''), guest.$('resultsTable').innerHTML.replace(' class="me"', ''));
  assert.equal(host.profile.history[0].id, 'online:' + raceId);
  assert.equal(guest.profile.history[0].pos, 3);
  assert.equal(host.profile.stats.onlineCompleted, 1);
  assert.equal(guest.profile.stats.onlineCompleted, 1);

  const finalPacket = packets.find(({msg}) => msg.t === 'final-result').msg;
  guest.handleOnlineData(finalPacket);
  guest.handleOnlineData({ ...finalPacket, rows: [] });
  host.handleOnlineData(finalPacket);
  assert.equal(game.packets.filter(({msg}) => msg.t === 'final-result').length, 1);
  assert.equal(guest.profile.history.length, 1);
  host.$('btnAgain').click();
  step(100);
  guest.handleOnlineData(finalPacket);
  assert.notEqual(guest.onlineRace.id, raceId);
  assert.equal(guest.onlineRace.result, null);
  assert.equal(guest.profile.history.length, 1);
});

test('malformed and stale results cannot finalize a round, and the host timeout records a DNF once', () => {
  const game = clients();
  const { host, guest, step } = game;
  game.connect();
  host.startOnlineRace();
  step(5000);
  host.P.dist = host.RACE_DIST;
  host.finishRace();
  const ordered = ['host', ...host.bots.map(bot => 'bot:' + bot.id), 'guest'];
  const validShape = ordered.map((id, index) => ({
    id, pos: index + 1, status: index === 0 ? 'finished' : 'dnf', timeMs: index === 0 ? 1 : null,
  }));
  const duplicate = validShape.map(row => ({ ...row }));
  duplicate[1].id = duplicate[0].id;
  const nonFinite = validShape.map(row => ({ ...row }));
  nonFinite[0].timeMs = Infinity;
  const inconsistent = validShape.map(row => ({ ...row }));
  inconsistent[7].timeMs = 800;
  for (const rows of [[], duplicate, nonFinite, inconsistent]) {
    guest.handleOnlineData({ t: 'final-result', id: guest.onlineRace.id, rows });
    assert.equal(guest.onlineRace.result, null);
  }
  guest.handleOnlineData({ t: 'final-result', id: 'earlier-round', rows: validShape });
  assert.equal(guest.onlineRace.result, null);
  host.onlineRace.finishDeadline = host.performance.now() + 20;
  step(80);
  assert.equal(guest.onlineRace.result.find(row => row.id === 'guest').status, 'dnf');
  assert.equal(guest.profile.history.length, 1);
  assert.equal(guest.profile.history[0].time, null);
  assert.equal(guest.profile.stats.onlineCompleted, 0);
  assert.equal(guest.profile.stats.racesCompleted, 0);
});

test('a guest waiting at the finish gets no career result if the host disconnects', () => {
  const game = clients();
  const { host, guest, step } = game;
  game.connect();
  host.startOnlineRace();
  step(5000);
  guest.P.dist = guest.RACE_DIST;
  guest.finishRace();
  step(100);
  game.pair[0].close();
  assert.equal(guest.state, 'menu');
  assert.match(guest.$('onlineStatus').textContent, /No official result was recorded/);
  assert.equal(guest.profile.history.length, 0);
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
    dmg: [0,0,0,0], ack: 0, boosting: false, airborne: false, finished: false,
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

function interactionFixture(options) {
  const game = clients(options);
  game.connect();
  game.host.startOnlineRace();
  game.step(6800);
  for (const client of [game.host, game.guest]) {
    assert.equal(client.state, 'racing');
    // Freeze pose integration at the contact boundary and keep real protocol and frame scheduling.
    client.updatePlayer = () => {};
    client.updateBots = () => {};
    client.bots.forEach((b, i) => Object.assign(b, {dist:600+i*25,x:-1.5,speed:0,vx:0}));
  }
  return game;
}
const near = (value, expected) => assert.ok(Math.abs(value-expected) < 1e-8, value+' versus '+expected);
const impactsOf = packets => packets.filter(({msg})=>msg.t==='world').flatMap(({msg})=>msg.impacts);

for (const rtt of [0,100,250,500]) {
  test('paired rear impact at '+rtt+' ms RTT with jitter and dropped snapshots', () => {
    let lostImpact = false;
    const {host,guest,step,packets} = interactionFixture({
      latency:rtt/2,
      extraDelay:(_,d)=>d.t==='world'&&d.seq%4===0?45:0,
      drop:(_,d)=>{
        if(d.t!=='world') return false;
        if(d.impacts.length&&!lostImpact){lostImpact=true;return true;}
        return d.seq%7===0;
      }
    });
    Object.assign(host.P,{dist:100,x:0,speed:40});
    Object.assign(guest.P,{dist:104,x:0,speed:20});
    step(1850);
    assert.equal(host.CARS[host.selCar].mass,1380);
    assert.equal(guest.CARS[guest.selCar].mass,2450);
    assert.equal(lostImpact,true);
    near(guest.P.speed-host.P.speed,5.6);
    near(host.P.speed*1380+guest.P.speed*2450,104200);
    assert.ok(host.P.dist<100&&guest.P.dist>104);
    assert.equal(host.onlineRace.interactions.pendingImpacts.length,0);
    const impact=impactsOf(packets).find(row=>row[10]>0);
    assert.ok(impact);
    guest.applyRaceImpacts([impact,impact]);
    near(guest.P.speed-host.P.speed,5.6);
    console.log('rear contact',rtt,'ms',host.P.speed.toFixed(5),guest.P.speed.toFixed(5));
  });
}

test('side impulse and continuous overlap preserve one paired change', () => {
  const {host,guest,step,packets}=interactionFixture({latency:50});
  Object.assign(host.P,{dist:155,x:-0.8,speed:30,kbX:10});
  Object.assign(guest.P,{dist:155,x:0.8,speed:30,kbX:-2});
  step(1000);
  near(guest.P.kbX-host.P.kbX,3.36);
  near(host.P.kbX*1380+guest.P.kbX*2450,8900);
  near(host.P.speed,30); near(guest.P.speed,30);
  Object.assign(host.P,{x:-0.8}); Object.assign(guest.P,{x:0.8});
  step(450);
  assert.equal(new Set(impactsOf(packets).filter(row=>row[10]>0).map(row=>row[0])).size,1);
  near(guest.P.kbX-host.P.kbX,3.36);
});

test('simultaneous host and guest bot contacts replicate directional damage and reset', () => {
  const {host,guest,step,pair}=interactionFixture({latency:125});
  const seen=[[],[]];
  [host,guest].forEach((c,i)=>{c.updateCarDamageVisuals=(mesh,d)=>seen[i].push([mesh,d.rear]);});
  Object.assign(host.P,{dist:260,x:0,speed:55});
  Object.assign(guest.P,{dist:350,x:0,speed:60});
  Object.assign(host.bots[0],{dist:264,x:0,speed:10});
  Object.assign(host.bots[1],{dist:354,x:0,speed:10});
  step(1250);
  for(const [i,bot] of host.bots.slice(0,2).entries()){
    assert.ok(bot.dmg.rear>0);
    assert.equal(bot.dmg.front,0);
    assert.deepEqual(Array.from(host.damageChannels(bot)),Array.from(guest.damageChannels(guest.bots[i])));
    assert.ok(seen[0].some(([mesh,rear])=>mesh===bot.mesh&&rear>0));
    assert.ok(seen[1].some(([mesh,rear])=>mesh===guest.bots[i].mesh&&rear>0));
  }
  const damage=host.bots[1].dmg.total;
  pair[0].emit('data',host.onlineRace.lastPosition);
  pair[0].emit('data',{t:'bot-hit',id:host.onlineRace.id,botId:1,dvZ:22,dvX:0,angVel:0});
  step(400);
  assert.equal(host.bots[1].dmg.total,damage);
  host.startOnlineRace();
  step(4500);
  for(const client of [host,guest]) assert.deepEqual(Array.from(client.damageChannels(client.bots[1])),[0,0,0,0]);
});

test('benign guest side contact stays below the bot damage threshold', () => {
  const {host,guest,step}=interactionFixture();
  Object.assign(guest.P,{dist:64,x:-0.85,speed:26,kbX:0.7});
  Object.assign(host.bots[0],{dist:64,x:0.85,speed:26});
  step(500);
  assert.ok(guest.onlineRace.interactions.appliedImpact>0);
  assert.deepEqual(Array.from(host.damageChannels(host.bots[0])),[0,0,0,0]);
});

for (const winner of [1,2]) {
  test('competing claim rewards driver '+winner+' exactly once', () => {
    const {host,guest,step,packets,pair}=interactionFixture({latency:125});
    const rewards=[[],[]];
    [host,guest].forEach((c,i)=>{
      const original=c.rewardPickup;
      c.rewardPickup=()=>{const before=c.P.score;original();rewards[i].push([c.P.nitro,c.P.score-before]);};
      Object.assign(c.pickups[0],{x:0,dist:100});
      Object.assign(c.P,{x:0,nitro:0.2,speed:20});
    });
    // Both approach before the contested sample so a fixture teleport is not treated as a claim.
    host.P.dist=92; guest.P.dist=108;
    step(260);
    guest.P.dist=103;
    if(winner===2) step(165);
    host.P.dist=97;
    step(1100);
    assert.equal(host.pickups[0].owner,winner);
    assert.equal(guest.pickups[0].owner,winner);
    assert.equal(rewards[winner-1].length,1);
    near(rewards[winner-1][0][0],0.62);
    near(rewards[winner-1][0][1],120);
    assert.deepEqual(rewards[2-winner],[]);
    const won=packets.filter(({msg})=>msg.t==='world'&&msg.pickups[0]===winner).at(-1).msg;
    pair[1].emit('data',won);
    pair[1].emit('data',{...won,seq:won.seq-100,pickups:won.pickups.map(()=>0)});
    step(30);
    assert.equal(rewards[winner-1].length,1);
    host.startOnlineRace(); step(4500);
    pair[1].emit('data',won);
    assert.equal(guest.pickups[0].owner,0);
    assert.equal(rewards[winner-1].length,1);
  });
}

test('an occupied buffer suppresses new snapshots while retaining a bounded impact until acknowledgement', () => {
  const {host,guest,step,pair,packets}=interactionFixture();
  pair[0].dataChannel={bufferedAmount:65537};
  Object.assign(host.P,{dist:100,x:0,speed:40});
  Object.assign(guest.P,{dist:104,x:0,speed:20});
  const before=packets.filter(({msg})=>msg.t==='world').length;
  for(let i=0;i<16;i++){
    guest.P.x=2.45; step(180);
    Object.assign(host.P,{dist:100,x:0,speed:40});
    guest.P.x=0; step(180);
  }
  assert.equal(packets.filter(({msg})=>msg.t==='world').length,before);
  assert.equal(guest.onlineRace.interactions.appliedImpact,0);
  assert.equal(host.onlineRace.interactions.pendingImpacts.length,host.CONTACT_QUEUE_LIMIT);
  const originalGuestDist=guest.P.dist;
  pair[0].dataChannel.bufferedAmount=0;
  step(1200);
  assert.ok(Math.abs(guest.P.dist-originalGuestDist)<=1.35+1e-9);
  assert.ok(guest.onlineRace.interactions.appliedImpact>0);
  assert.equal(host.onlineRace.interactions.pendingImpacts.length,0);
});

test('one guest sample can resolve front and side contacts against two bots', () => {
  const {host,guest,step,packets}=interactionFixture({latency:125});
  Object.assign(guest.P,{dist:160,x:0,speed:45,kbX:10});
  Object.assign(host.bots[0],{dist:164,x:0,speed:18});
  Object.assign(host.bots[1],{dist:160,x:1.65,speed:45,vx:0});
  step(1200);
  const events=impactsOf(packets).filter(row=>row[10]>0);
  assert.ok(events.some(row=>row[1]===1&&row[5]<0));
  assert.ok(events.some(row=>row[1]===2&&row[4]<0));
  assert.ok(host.bots[0].dmg.rear>0&&host.bots[1].dmg.left>0);
  assert.deepEqual(Array.from(guest.damageChannels(guest.bots[1])),Array.from(host.damageChannels(host.bots[1])));
});

test('race telemetry accepts only the bounded schema and rate for an active round', () => {
  const {host,guest,step}=interactionFixture();
  step(300);
  const baseline=host.onlineRace.lastSeq;
  const pose={...host.onlineRace.lastPosition,elapsed:host.performance.now()-host.onlineRace.goAt};
  const now=host.performance.now();
  host.receivePosition({...pose,seq:baseline+1,extra:true},now);
  host.receivePosition({...pose,seq:baseline+2,ack:1},now);
  assert.equal(host.onlineRace.lastSeq,baseline);
  for(let i=3;i<50;i++) host.receivePosition({...pose,seq:baseline+i},now);
  assert.ok(host.onlineRace.lastSeq>baseline);
  assert.ok(host.onlineRace.lastSeq<=baseline+10,'validation work is bounded by the receive burst budget');
  assert.equal(host.onlineRace.interactions.nextImpact,0);
  assert.equal(guest.onlineRace.interactions.appliedImpact,0);
});
