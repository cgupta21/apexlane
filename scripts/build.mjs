// Dependency-free deterministic build. Do not change section order without reviewing shared state.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const sections = [
  "shared/helpers.js",
  "config/catalogue.js",
  "core/renderer.js",
  "world/roads.js",
  "world/scenery.js",
  "vehicles/car-builder.js",
  "world/environments.js",
  "world/weather.js",
  "vehicles/actors.js",
  "world/ramps.js",
  "systems/audio.js",
  "systems/profile.js",
  "systems/pwa.js",
  "core/game-state.js",
  "core/physics.js",
  "multiplayer/online.js",
  "ui/hud.js",
  "core/camera.js",
  "core/game-loop.js",
  "controls/input.js",
  "controls/gamepad.js",
  "controls/tilt-steering.js",
  "ui/game-menu.js",
  "core/boot.js"
];
const body = sections.map(path => readFileSync(join(root, 'src/game', path), 'utf8')).join('');
mkdirSync(join(root, 'js'), {recursive:true});
writeFileSync(join(root, 'js/game.bundle.js'), '\nsetTimeout(function(){\n' + body + '},30);\n');
console.log('Built js/game.bundle.js from ' + sections.length + ' source files.');
