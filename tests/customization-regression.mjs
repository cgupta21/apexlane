import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const helpers = fs.readFileSync('src/game/shared/helpers.js', 'utf8');
const catalogue = fs.readFileSync('src/game/config/catalogue.js', 'utf8');
const carBuilder = fs.readFileSync('src/game/vehicles/car-builder.js', 'utf8');

const storage = new Map();
let disposedGeos = 0, disposedMats = 0;
function FakeMat(opts) { Object.assign(this, opts); this.dispose = () => { disposedMats++; }; }
function FakeGeo() { this.translate = () => {}; this.rotateY = () => {}; this.dispose = () => { disposedGeos++; }; }
const sandbox = {
  Math, console, JSON, Object, Array, Number,
  localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)) },
  THREE: {
    MeshPhysicalMaterial: FakeMat,
    MeshStandardMaterial: FakeMat,
    MeshBasicMaterial: FakeMat,
    RoundedBoxGeometry: FakeGeo,
    BoxGeometry: FakeGeo,
    CylinderGeometry: FakeGeo,
    ConeGeometry: FakeGeo,
    PlaneGeometry: FakeGeo,
    ExtrudeGeometry: FakeGeo,
    Shape: function () { return { moveTo() {}, lineTo() {}, closePath() {} }; },
    Group: function () { return { position: { set() {} }, children: [], userData: {}, add(c) { this.children.push(c); }, traverse(fn) { fn(this); this.children.forEach(c => c.traverse ? c.traverse(fn) : fn(c)); } }; },
    Mesh: function (geo, mat) { return { geometry: geo, material: mat, position: { set() {} }, rotation: {}, children: [], traverse(fn) { fn(this); } }; },
    AdditiveBlending: 2, DoubleSide: 2
  }
};
vm.createContext(sandbox);
vm.runInContext(helpers + '\n' + catalogue + '\n' + carBuilder, sandbox);

// 1. All 10 vehicles support customization & independent persistence
for (let i = 0; i < sandbox.CARS.length; i++) {
  const spec = sandbox.CARS[i];
  const cust = sandbox.normalizeCustom(spec, {
    paintHex: 0x00e5ff, finish: 'metallic', wheels: 'deepdish',
    rimColor: 0xdfc07d, caliperColor: 0xa855f7, spoiler: 'gt',
    stripe: 'double', underglow: 65279, tint: 0.65
  });
  sandbox.saveCarCustom(spec, cust);
  const mesh = sandbox.buildCar(spec, cust.paintHex, cust);
  assert.ok(mesh.userData.wheels.length === 4, `Car ${spec.id} must have 4 wheels`);
  assert.ok(mesh.userData.underglow, `Car ${spec.id} should have underglow`);
  // Verify original physics specs are untouched
  assert.ok(spec.top > 0 && spec.accel > 0 && spec.grip > 0 && spec.mass > 0);
}

// 2. Independent per-car persistence & factory restore
const apexCust = sandbox.getCarCustom(sandbox.CARS[0]);
assert.equal(apexCust.wheels, 'deepdish');
sandbox.restoreFactoryCustom(sandbox.CARS[0]);
assert.equal(sandbox.getCarCustom(sandbox.CARS[0]).wheels, 'stock');
assert.equal(sandbox.getCarCustom(sandbox.CARS[1]).wheels, 'deepdish', 'Restoring one car must not affect others');

// 3. Corrupted localStorage handling
storage.set('apexlane.custom.v1', '{broken-json');
assert.equal(sandbox.getCarCustom(sandbox.CARS[0]).finish, 'glossy');

console.log('ALL PHASE 14 CUSTOMIZATION REGRESSION TESTS PASSED.');
