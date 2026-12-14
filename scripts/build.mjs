// Dependency-free deterministic build. Do not change section order without reviewing shared state.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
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
  "multiplayer/interactions.js",
  "ui/hud.js",
  "core/camera.js",
  "core/game-loop.js",
  "controls/input.js",
  "controls/gamepad.js",
  "controls/tilt-steering.js",
  "ui/game-menu.js",
  "core/boot.js"
];
const readText = path => readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n');
const write = (path, content) => writeFileSync(join(root, path), content);
const sha256 = (content, encoding) => createHash('sha256').update(content).digest(encoding);
const integrity = content => 'sha256-' + sha256(content, 'base64');
const body = sections.map(path => readText('src/game/' + path)).join('');
mkdirSync(join(root, 'js'), {recursive:true});
write('js/game.bundle.js', '\nsetTimeout(function(){\n' + body + '},30);\n');

const releaseMeta = /(<meta name="apexlane-release" content=")[^"]*(")/;
const releaseBlock = /\/\* release:begin \*\/ .*? \/\* release:end \*\//;
const assetTag = /<(?:script|link|img)\b[^>]*>/g;
const assetAttribute = /\b(src|href)="((?:assets\/|css\/|js\/|libs\/)[^"?]+|manifest\.webmanifest)(?:\?rev=[^"]+)?"(?: integrity="sha256-[^"]+")?/;
const htmlSource = readText('index.html').replace(releaseMeta, '$1unbuilt$2')
  .replace(assetTag, tag => tag.replace(assetAttribute, '$1="$2"'));
const workerSource = readText('sw.js');
if (!releaseMeta.test(htmlSource) || !releaseBlock.test(workerSource)) throw new Error('Missing release build marker');
const assets = new Set([
  'assets/branding/monogram.svg', 'THIRD-PARTY-NOTICES.md',
  ...['three','earcut','peerjs','peerjs-js-binarypack','webrtc-adapter','sdp','eventemitter3','archivo']
    .map(name => 'licenses/' + name + '.txt'),
]);
for (const tag of htmlSource.matchAll(assetTag)) {
  const asset = tag[0].match(assetAttribute);
  if (asset) assets.add(asset[2]);
}
for (const icon of JSON.parse(readText('manifest.webmanifest')).icons) assets.add(icon.src);
const files = Object.fromEntries([...assets].sort().map(path => [path, integrity(readFileSync(join(root, path)))]));
const revision = sha256(JSON.stringify([
  htmlSource, workerSource.replace(releaseBlock, ''), files
]), 'hex').slice(0, 32);
const html = htmlSource.replace(releaseMeta, (_, start, end) => start + revision + end)
  .replace(assetTag, tag => tag.replace(assetAttribute, (_, attribute, path) => {
    const sri = /\.(?:js|css)$/.test(path) ? ' integrity="' + files[path] + '"' : '';
    return attribute + '="' + path + '?rev=' + revision + '"' + sri;
  }));
files['index.html'] = integrity(html);
write('index.html', html);
write('sw.js', workerSource.replace(releaseBlock, '/* release:begin */ ' + JSON.stringify({ revision, files }) + ' /* release:end */'));
console.log('Built js/game.bundle.js from ' + sections.length + ' source files. Release ' + revision + '.');
