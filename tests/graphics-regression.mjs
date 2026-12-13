import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const rendererSrc = fs.readFileSync('src/game/core/renderer.js', 'utf8');
const helpersSrc = fs.readFileSync('src/game/shared/helpers.js', 'utf8');

const storage = new Map();
const stubEl = () => ({ style: {}, hidden: false, clientWidth: 1280, clientHeight: 720, appendChild() {} });
const sandbox = {
  Math, console, JSON, Object, Array, Number,
  performance: { now: () => 1000 },
  window: { devicePixelRatio: 2, ApexMobile: { isMobile: false }, addEventListener() {} },
  localStorage: {
    getItem: k => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, String(v))
  },
  $: stubEl,
  state: 'racing',
  requestAnimationFrame: () => 1,
  THREE: {
    WebGLRenderer: function () {
      return {
        domElement: {},
        shadowMap: { enabled: true, type: 0 },
        setPixelRatio(r) { this._dpr = r; },
        setSize(w, h) { this._w = w; this._h = h; },
        getPixelRatio() { return this._dpr; }
      };
    },
    PCFShadowMap: 1, SRGBColorSpace: 1, ACESFilmicToneMapping: 1, BackSide: 2,
    Scene: function () { return { add() {}, fog: null }; },
    Fog: function () {},
    PerspectiveCamera: function () { return { position: { set() {} }, updateProjectionMatrix() {} }; },
    HemisphereLight: function () { return {}; },
    DirectionalLight: function () {
      return {
        position: { set() {} },
        shadow: { mapSize: { x: 1024, y: 1024, set(w, h) { this.x = w; this.y = h; } }, camera: {}, map: null },
        target: {}
      };
    },
    CanvasTexture: function () { return {}; },
    MeshBasicMaterial: function () { return {}; },
    SphereGeometry: function () { return {}; },
    CircleGeometry: function () { return {}; },
    Mesh: function () { return { position: { set() {} }, lookAt() {} }; }
  },
  document: { getElementById: stubEl, createElement: () => ({ width: 0, height: 0, getContext: () => ({ createLinearGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) }
};
vm.createContext(sandbox);
vm.runInContext(
  '(function(){\n' + helpersSrc + '\n' + rendererSrc +
  '\nwindow.__gfx={get gfxSettings(){return gfxSettings},get gfxActiveTier(){return gfxActiveTier},get gfxRuntime(){return gfxRuntime},gfxAuto,setGfxQuality,resetGfxSettings,sampleAutoGfx};})();',
  sandbox
);
const g = sandbox.window.__gfx;

// 1. Desktop defaults to 'high', unlimited fps (0), showFps false
assert.equal(g.gfxSettings.quality, 'high');
assert.equal(g.gfxSettings.fpsLimit, 0);
assert.equal(g.gfxActiveTier, 'high');

// 2. Preset switching & persistence
g.setGfxQuality('low');
assert.equal(g.gfxActiveTier, 'low');
assert.equal(g.gfxRuntime.shadows, false);
assert.equal(g.gfxRuntime.headlightPool, 2);
assert.equal(JSON.parse(storage.get('apexlane.graphics.v1')).quality, 'low');

g.setGfxQuality('medium');
assert.equal(g.gfxActiveTier, 'medium');
assert.equal(g.gfxRuntime.shadows, true);
assert.equal(g.gfxRuntime.shadowSize, 512);

// 3. Adaptive Auto step-down and hysteresis/cooldown
g.setGfxQuality('auto');
assert.equal(g.gfxActiveTier, 'high');
g.gfxAuto.graceUntil = 5000;
for (let i = 0; i < 45; i++) g.sampleAutoGfx(60, 2000);
assert.equal(g.gfxActiveTier, 'high', 'Must ignore frame spikes during grace period');
g.gfxAuto.graceUntil = 0;
for (let i = 0; i < 45; i++) g.sampleAutoGfx(50, 6000);
assert.equal(g.gfxActiveTier, 'medium', 'Sustained >38ms must step down to medium');
for (let i = 0; i < 45; i++) g.sampleAutoGfx(60, 7000);
assert.equal(g.gfxActiveTier, 'medium', 'Cooldown must prevent rapid oscillation');

// 4. Reset restores desktop defaults
g.resetGfxSettings();
assert.equal(g.gfxSettings.quality, 'high');
assert.equal(g.gfxActiveTier, 'high');

console.log('ALL GRAPHICS REGRESSION TESTS PASSED.');
