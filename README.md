<p align="center">
  <img src="assets/branding/logo-horizontal.svg" alt="APEXLANE" width="320">
</p>

<p align="center">
  Browser-based 3D highway racing built with Three.js. Race AI rivals, chase personal bests, or share a room code for head-to-head play.
</p>

<p align="center">
  <a href="https://cgupta21.github.io/apexlane/"><strong>Play APEXLANE →</strong></a>
</p>

---

## Features

### Vehicles

| Vehicle | Class |
| --- | --- |
| Apex GT | Supercar · V8 |
| Vortex S | Hypercar · V12 |
| Chevelle 454 | Muscle · Big block V8 |
| Phantom EV | Electric GT · Dual motor |
| Rally Hatch R | Rally hatch · AWD turbo |
| Titan Pickup | Pickup · V8 truck |
| Valkyrie ZR | Hypercar · Twin-turbo V10 |
| Kuro RS | Sports Coupe · Flat-6 |
| Stratos GT3 | Track GT · Aero V8 |
| Hellhound V8 | Super Muscle · Supercharged V8 |

Each vehicle has its own handling, performance and dimensions.

### Tracks and race modes

**Horizon Highway** runs along a coastal expressway, **Metro Rush** through skyscrapers and overpasses, **Crimson Canyon** through desert mesas, and **Alpine Edge** over a snowy mountain pass. Each supports Straight Run and Winding Road. Day, Sunset and Night change the lighting, including headlights at night.

| Mode | Rules |
| --- | --- |
| Free Run | Drive an endless highway with civilian traffic, nitro canisters and jump ramps. |
| Classic Race | Run a 3 km sprint against seven AI opponents. |
| Time Trial | Set local personal bests over 3, 5 or 10 km. |
| Elimination | The last-place racer is eliminated every 30 seconds until one survives. |
| Drift Challenge | Bank deliberate, sustained drifts on Winding Road over 3, 5 or 10 km. Clean exits bank points, with a multiplier up to 5×. Ordinary steering earns zero drift points. |
| Play with Friends | Enter a six-character room code for a 3 km peer-to-peer race with two human drivers and six AI opponents. |

The seven AI personalities are Aggressor, Defender, Strategist, Technician, Risk Taker, Balanced and Opportunist. Choose Rookie, Pro or Legend difficulty and Street, Pro or Overdrive nitro.

### Garage, damage and sound

- **Customization** is saved per vehicle and synchronized in online races. Choose paint, Glossy, Matte, Metallic or Satin finishes, five wheel styles, rim and caliper colours, spoilers, stripes, underglow and window tint.
- **Cosmetic damage** progresses through Pristine, Light, Moderate, Heavy and Critical across the front, rear, left and right zones. Impacts can scuff bodywork, tilt spoilers, damage lights and trigger sparks or smoke. The damage state is cosmetic. The collision itself can alter momentum and traction.
- **Procedural Web Audio** supplies layered engines, gear shifts, model-specific whine, tire noise, wind, collisions, track ambience and a three-voice spatial opponent pool. Adjust persistent bus volumes and mute under **Settings → Audio**. Audio depends on browser support and a permitted user gesture.

### Graphics

Low, Medium and High adjust drawing-buffer scale, shadows, scenery distance and particles. Auto adapts quality and is the default on mobile. Desktop defaults to High. The optional FPS counter and 30, 60 or Unlimited rendering caps are in **Settings → Graphics**. The fixed simulation runs at 120 Hz, with weather progression based on active simulation time.

## Physics & Handling

- **Kinematic Arcade Steering**: Heading-based steering with speed-sensitive yaw-rate and lateral-acceleration limits, progressive input smoothing, and gentle road-relative heading recovery.
- **Mass-Based Impulse Collisions**: Vehicle-to-vehicle impacts use actual vehicle dimensions, mass, relative velocity, restitution, and rotational inertia for momentum transfer, lateral knockback, and off-centre spin.
- **Severe-Impact & Airborne Dynamics**: High-energy crashes trigger traction loss, pitch/roll, and geometry-gated vertical lift with gravity and landing recovery.
- **Suspension & Weight Transfer**: Spring-damper suspension with longitudinal squat/dive, lateral body roll, and landing compression.
- **Oriented Guardrail Containment**: Barrier collisions account for each vehicle's width, length, and current yaw angle on both straight and winding roads.

## Controls

| Action | Desktop | Touchscreen |
| :--- | :--- | :--- |
| **Accelerate** | `W` / `↑` | On-screen gas pedal |
| **Brake** | `S` / `↓` | On-screen brake pedal |
| **Steer Left / Right** | `A` / `D` or `←` / `→` | On-screen arrows or phone tilt |
| **Nitro** | `Space` / `N` (single tap) | Tap circular nitro button |
| **Drift** | `Shift` | On-screen drift button |
| **Cycle Camera** | `C` (Chase / Low / Hood) | HUD camera button |
| **Mute Audio** | `M` | HUD sound button |
| **Pause** | `P` / `Esc` | HUD pause button |

On-screen touch controls appear automatically on touch-capable devices, with a landscape orientation prompt in portrait mode, a mobile fullscreen toggle, and a compact landscape HUD. (Responsive layout and touch bindings are implemented; real-device mobile playtesting has not been verified in this environment.)

### Mobile steering

In landscape, open **Settings → Mobile steering**.

- **Touch** (default): steer with the on-screen arrows.
- **Gyroscope**: tilt the phone to steer. The arrows hide while calibrated motion input is available and return if it stops.
- **Hybrid**: tilt to steer and hold either arrow to override tilt.

Select **Gyroscope** or **Hybrid**, then tap **Enable Motion Sensors** if the browser asks or the panel reports no events. Hold the phone in your normal playing position while it calibrates. Use **Recalibrate** after changing your grip, or **Recalibrate tilt** in the pause menu and then resume. Adjust **Sensitivity** or open **Advanced tilt settings** for the dead zone, smoothing and maximum steering. Preferences are saved in this browser. Motion readings stay on the device and are never saved or transmitted.

Open **Live sensor diagnostics** and tilt in both directions before starting. Check the event rates, source, screen angle, and the steering indicator. The game prefers orientation readings and can use a gravity reading from the motion API when orientation is missing, invalid or quiet. If both stop supplying usable data, the Touch arrows return.

Use the HTTPS game page directly in your browser. If the panel reports no events on Android Chrome or Brave, check the site's motion sensor setting where available. In iPhone Safari, allow the motion request when prompted. If you previously denied it, review the site's permissions and retry from **Enable Motion Sensors**. Browser emulation cannot confirm that a particular phone supplies these events. Gas, brake, nitro and drift remain touch controls in all steering modes.

## Cinematic Race Sequences

Real-time Three.js race introductions, animated `3–2–1–GO` countdowns, and post-finish camera showcases use your selected track, customized vehicles, and active opponents:

- **Race introduction**: wide-angle track reveal, starting-grid sweep, and low-angle vehicle showcase smoothly blending into your gameplay camera (abbreviated in Free Run).
- **Skip Intro**: press `Space` / `Enter` or tap **Skip Intro** to jump straight to the countdown without altering multiplayer GO timing.
- **Finish showcase**: brief post-finish camera sweep with victory, defeat, or personal-best banner before the results sheet (omitted in Free Run).
- **Settings & Accessibility**: configure **Cinematics** (`Full`, `Short`, or `Off`) under **Settings → Graphics**; `prefers-reduced-motion` automatically disables motion-heavy sequences.

## Driver Profile & Achievements

Open **Driver Profile** from the main menu to inspect your local career:

- **Career Overview**: races started/completed, competitive wins/losses, win percentage, total distance, active driving time (excluding menus, pauses, countdowns, and cinematics), top speed, nitro activations, jumps, collisions, clean races, and online completions.
- **Track Records**: Time Trial and Drift Challenge personal bests by track, road layout, vehicle, distance, and nitro configuration.
- **Vehicle Statistics & Race History**: per-vehicle totals across all 10 cars and the latest 100 completed race results.
- **20 Achievements**: milestone tracking with progress bars and non-intrusive unlock notifications, culminating in **APEX LEGEND**.
- **Backup & Reset**: export or import validated JSON profiles and reset career progress independently of customization, graphics, audio, and steering settings.

The achievement catalog records these milestones.

| Achievement | Goal |
| --- | --- |
| First Finish | Complete a competitive race. |
| First Victory | Win a competitive race. |
| Champion | Win 25 competitive races. |
| Legend Slayer | Defeat Legend AI in Classic Race or Elimination. |
| Speed Demon | Reach 300 km/h. |
| Boost Master | Activate nitro 100 times. |
| Overdrive | Win a race using Overdrive nitro. |
| Against the Clock | Improve an existing Time Trial personal best. |
| Drift King | Earn 10,000 drift points in one run. |
| Airborne | Complete 50 successful jumps. |
| Clean Driver | Win a race without collision damage. |
| Survivor | Win an Elimination race. |
| Explorer | Complete a race on all four tracks. |
| Collector | Complete a race with all ten vehicles. |
| Road Warrior | Drive 500 km total. |
| Alpine Master | Win five races on Alpine Edge. |
| Veteran | Complete 100 races. |
| Friendly Rival | Complete an online race. |
| All-Rounder | Qualify in all six gameplay modes. |
| APEX LEGEND | Unlock the other 19 achievements. |

## Dynamic Weather System

Race across all four tracks under **Clear**, **Rain**, **Thunderstorm**, **Fog**, **Snowfall** (Alpine Edge only), **Sandstorm** (Crimson Canyon only), or seeded **Dynamic** weather transitions:

- **Visual & Atmospheric Effects**: pooled single-draw-call `THREE.Points` particle system, wet asphalt roughness/tint, tire spray, distance fog, and procedural rain, thunder, and wind ambience routed through the environment audio bus.
- **Fairness & Records**: weather is purely visual and atmospheric—vehicle grip, braking, acceleration, top speed, collisions, and Time Trial / Drift Challenge records remain unchanged.
- **Graphics & Accessibility**: particle density scales with Low, Medium, High, and Auto presets while essential fog visibility stays bounded; lightning flashes can be disabled in **Settings → Graphics** and are automatically suppressed under `prefers-reduced-motion`.

## Native Gamepad Support

APEXLANE accepts standard-mapped controllers exposed by the browser Gamepad API. Automated verification used simulated controller input. The owner reports physical Xbox and PlayStation controller acceptance complete.

- **Default Controls**: Left Stick (Steer), `RT`/`R2` (Analog Gas), `LT`/`L2` (Analog Brake), `A`/`Cross` (Drift), `B`/`Circle` (Single-tap Nitro), `Y`/`Triangle` (Camera), `Menu`/`Options` (Pause/Resume), and D-Pad / `A` / `B` for full menu navigation.
- **Controller Settings**: Configure sensitivity, stick/trigger dead zones, vibration toggle & intensity, and custom button remapping under **Settings → Controls**.
- **Seamless Switching**: Keyboard, Touch, Gyroscope/Hybrid, and Gamepad switch automatically without conflicting inputs, and controller inputs clear safely on disconnect, pause, or tab switch.
- **Limitations**: Some browsers require pressing a controller button before `navigator.getGamepads()` exposes the device, and WebKit/Safari may not support dual-rumble vibration actuators on all controllers.

## Multiplayer architecture

PeerJS signaling sets up a WebRTC data channel between the two drivers. The host sets up the track, countdown and grid and publishes AI, weather and pickup state at about 18 Hz. The guest interpolates world snapshots. The host resolves paired contacts and contested pickups and publishes the final standings. Each client records a completed result once per round. An abandoned round can end without an official result.

The protocol validates packet shape, race ID, sequence, rate and plausible telemetry, with bounded queues for contact events. The participating host still relies on peer-supplied position data. Independent native integration used Chrome and Edge on one machine with a loopback relay. The owner reports acceptance of public signaling and races across separate networks. [Native WebRTC verification](docs/audit/PHASE-21E3B-MULTIPLAYER.md)

## Progressive Web App & Offline Gameplay

APEXLANE is an installable Progressive Web App configured with relative paths for both local hosting and GitHub Pages (`/apexlane/`):

- Use **Install App** where offered, or the browser's install or home-screen option. The menu hides its install control in standalone mode. The owner reports native installation and standalone acceptance complete.
- After the service worker caches the release, **Free Run**, **Classic Race**, **Time Trial**, **Elimination** and **Drift Challenge** can start offline. Chromium verified a complete reload with the HTTP listener closed, then started and drove in each mode.
- **Play with Friends** requires online access to PeerJS signaling and is marked unavailable offline.
- Waiting updates coordinate with open tabs and defer activation during protected race states. Career records, customization and settings live in browser-local storage and are subject to eviction. Use **Driver Profile → Export JSON** for backups. Failed career writes keep the current session available for export or retry. [PWA integration verification](docs/audit/PHASE-21E3A-PWA.md)

## Local Development

### Run Locally

```sh
python -m http.server 8080
```

Open `http://localhost:8080` in a WebGL-capable browser.

### Build

After changing a release input, run the dependency-free build with Node.js and npm. It regenerates the game bundle, release-pinned HTML and service worker manifest.

```sh
npm run build
```

### Regression commands

Run a relevant Node suite directly, for example `node tests/physics-regression.mjs`. To run the 17 Node suites sequentially in PowerShell, clear the optional browser runner first.

```powershell
Remove-Item Env:APEXLANE_PLAYWRIGHT -ErrorAction SilentlyContinue
$suites = 'physics','multiplayer','tilt','neon-velocity','graphics','tracks-ui',
  'ai','world-sync','race-modes','audio','customization','damage','cinematic',
  'statistics','weather','gamepad','pwa'
foreach ($suite in $suites) {
  node "tests/$suite-regression.mjs"
  if ($LASTEXITCODE -ne 0) { throw "Regression failed: $suite" }
}
```

Browser tests use an existing Playwright installation and isolated profiles. Point `APEXLANE_PLAYWRIGHT` at its `index.mjs`, set `PLAYWRIGHT_BROWSERS_PATH` if the browsers are in a custom directory, and choose one of `chromium`, `firefox` or `webkit` in `APEXLANE_ENGINE`. Run one browser check at a time.

```powershell
$env:APEXLANE_PLAYWRIGHT = 'C:\path\to\playwright-core\index.mjs'
$env:APEXLANE_ENGINE = 'chromium'
$env:APEXLANE_FUNCTIONAL_LOW = '1'
node --test --test-concurrency=1 tests/mobile-regression.mjs
```

- The Chromium PWA gate for the revision below runs with `node tests/pwa-regression.mjs --final-integration`. Set `APEXLANE_CHROME` to the Chrome executable to use that installation.
- The local native multiplayer check runs with `node tests/online-browser-regression.mjs` and requires `APEXLANE_CHROME` and `APEXLANE_EDGE` to point to their executables. This check uses two browser instances for the two peers.

## Verified release

Phase 21 completed the audit of the 20 feature development phases and documented remediation for all 13 findings. The verified production revision is `d550b9e8c1a7876b73674b6abfbefc02`. **READY FOR RELEASE (owner-reported acceptance).** In Phase 23 the owner reported all 14 manual acceptance items complete, including branding clearance, with no additional defects reported. The demo links to the existing project site. Publication and confirmation of the live revision are tracked separately. [Final release report](docs/audit/PHASE-21E5-FINAL-RELEASE-REPORT.md)

| Evidence | Result |
| --- | --- |
| Node regressions | 17 passing suites. Multiplayer and tilt reported 33 individual passing cases within those suites. |
| Cross-browser mobile regressions | 55 passing cases across Chromium (19), Firefox (18) and WebKit (18), with two Chromium-specific skips. |
| Exact-release browser smoke | 3 passes, one per browser engine. |
| Integration | 13 passing PWA check groups and 15 passing native Chrome–Edge WebRTC check groups. |
| Distribution | 36 release assets and 8 license files verified. |
| Resource checks | 10 lifecycle cycles completed and 3 short graphics samples measured. |

### Short performance sample

Chrome 158 on an AMD Radeon 740M used hardware WebGL2 through ANGLE Direct3D 11. A seeded Classic Race used Horizon Highway / Straight, Day, Clear, Apex GT, seven Legend bots and straight throttle at a 900×520 CSS viewport. Each preset had a two-second warm-up and about four seconds of measured render submissions with the Unlimited cap.

| Preset | Avg FPS | Median frame | p95 frame |
| --- | ---: | ---: | ---: |
| Low | 158.35 | 6.1 ms | 7.3 ms |
| Medium | 157.03 | 6.0 ms | 7.6 ms |
| High | 162.01 | 6.1 ms | 8.0 ms |

These headless submission measurements establish neither sustained on-screen performance nor a frame-rate guarantee. The report includes draw calls, triangles, resource counts, CPU samples and the watchdog limitation. [Performance and resource report](docs/audit/PHASE-21E4-PERFORMANCE.md)

## Project Structure

- `index.html`: Root entry point, markup, and asset references.
- `css/`: Stylesheets for layout, cinematic menu, HUD, touch controls, and branding.
- `src/game/`: Modular gameplay, physics, vehicle, world, UI, and multiplayer source files.
- `js/game.bundle.js`: Generated runtime bundle.
- `libs/`: Bundled Three.js and PeerJS libraries.
- `assets/branding/`: SVG, PNG, and ICO branding assets.
- `sw.js` and `manifest.webmanifest`: Versioned cache and PWA metadata.
- `scripts/build.mjs`: Dependency-free release builder.
- `tests/`: Node and browser regressions.
- `docs/audit/`: Audit, remediation and release verification evidence.
- `licenses/`: Distributed third-party license texts.

## Third-party notices and known limitations

The distribution includes Three.js and PeerJS, their bundled dependencies, and the embedded Archivo font. The inventory identifies versions, upstream sources, artifact hashes and the eight MIT, ISC, BSD-3-Clause and SIL OFL 1.1 license files. [Third-party notices](THIRD-PARTY-NOTICES.md)

Independent verification covers the recorded browser, loopback networking and short performance configurations. Physical devices, native controls, assistive technology, deployment behavior, extended performance testing and watchdog acceptance are owner-reported. Telemetry validation remains limited by the peer-hosted architecture. Branding clearance is owner-reported, with no additional ownership or licensing evidence supplied for this closeout. [Owner acceptance checklist](docs/audit/PHASE-21E5-FINAL-RELEASE-REPORT.md#owner-acceptance-checklist)

## Branding

Onyx `#10100E`, Carbon `#24241E`, Champagne Gold `#DFC07D`, Warm White `#F4F1E9`.

[Branding provenance](docs/BRANDING-PROVENANCE.md) and [third-party notices](THIRD-PARTY-NOTICES.md).
