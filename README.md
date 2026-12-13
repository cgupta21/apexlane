<p align="center">
  <img src="assets/branding/logo-horizontal.svg" alt="APEXLANE" width="320">
</p>

<p align="center">
  Browser-based 3D highway racing game built with Three.js.
</p>

<p align="center">
  <a href="https://cgupta21.github.io/apexlane/"><strong>Play APEXLANE →</strong></a>
</p>

---

## Features

- **Six Distinct Vehicles**: Apex GT (Supercar · V8), Vortex S (Hypercar · V12), Chevelle 454 (Muscle · Big block V8), Phantom EV (Electric GT · Dual motor), Rally Hatch R (Rally hatch · AWD turbo), and Titan Pickup (Pickup · V8 truck) — each with unique mass, dimensions, grip, and suspension stiffness.
- **Six Game Modes**:
  - **Free Run**: Solo highway run with civilian traffic, nitro canisters, and jump ramps.
  - **Classic Race**: Competitive 3 km sprint against 7 distinct AI personalities (`Aggressor`, `Defender`, `Strategist`, `Technician`, `Risk Taker`, `Balanced`, `Opportunist`) across Rookie, Pro, and Legend difficulties.
  - **Time Trial**: Solo clock attack over 3, 5, or 10 km with local personal-best records per track/road/car/distance/nitro.
  - **Elimination**: Last-place racer knocked out every 30 seconds until only one survives.
  - **Drift Challenge**: Winding-road drift scoring with angle/speed validation, combo multipliers (up to 5×), and local personal-best records.
  - **Play with Friends**: Peer-to-peer online multiplayer powered by PeerJS WebRTC over HTTPS, with host-authoritative AI opponents, pickup synchronization, ~18 Hz world snapshots, and guest-side interpolation. (Casual friend-code P2P has no central server; client telemetry is validated within physical bounds.)
- **Tracks, Road Types & Environments**:
  - **Tracks**: Horizon Highway, Metro Rush, Crimson Canyon, and Alpine Edge (each supporting Straight Run and Winding Road).
  - **Environments**: Sunset, Day, and Night (with dynamic headlights).
- **Procedural Web Audio Engine**: Vehicle-specific layered engine synthesis for all 10 cars (virtual RPM, gear shifts, turbo whistle, supercharger whine), tire screech, wind noise, collision/scrape SFX, pooled 3-voice spatial opponent engines, track ambience, and persistent volume/mute settings (`Settings -> Audio`). Requires Web Audio API; degrades silently if unavailable. All audio is 100% procedurally synthesized with no external copyrighted sound files.
  - **Quality Presets**: Low, Medium, High, and Auto (adaptive resolution/shadows/scenery/particles with hysteresis; Auto default on mobile, High default on desktop).
  - **FPS Limit & Counter**: Configurable 30 / 60 / Unlimited render cap (independent of fixed-step 120 Hz physics) and optional live FPS counter.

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
| **Cycle Camera** | `C` (Chase / Low / Hood) | — |
| **Mute Audio** | `M` | HUD sound button |
| **Pause** | `P` / `Esc` | — |

On-screen touch controls appear automatically on touch-capable devices, with a landscape orientation prompt in portrait mode, a mobile fullscreen toggle, and a compact landscape HUD. (Responsive layout and touch bindings are implemented; real-device mobile playtesting has not been verified in this environment.)

### Mobile steering

In landscape, open **Settings → Mobile steering**.

- **Touch** (default): steer with the on-screen arrows.
- **Gyroscope**: tilt the phone to steer. The arrows hide while calibrated motion input is available and return if it stops.
- **Hybrid**: tilt to steer and hold either arrow to override tilt.

Select **Gyroscope** or **Hybrid**, then tap **Enable Motion Sensors** if the browser asks or the panel reports no events. Hold the phone in your normal playing position while it calibrates. Use **Recalibrate** after changing your grip, or **Recalibrate tilt** in the pause menu and then resume. Adjust **Sensitivity** or open **Advanced tilt settings** for the dead zone, smoothing and maximum steering. Preferences are saved in this browser. Motion readings stay on the device and are never saved or transmitted.

Open **Live sensor diagnostics** and tilt in both directions before starting. Check the event rates, source, screen angle, and the steering indicator. The game prefers orientation readings and can use a gravity reading from the motion API when orientation is missing, invalid or quiet. If both stop supplying usable data, the Touch arrows return.

Use the HTTPS game page directly in your browser. If the panel reports no events on Android Chrome or Brave, check the site's motion sensor setting where available. In iPhone Safari, allow the motion request when prompted. If you previously denied it, review the site's permissions and retry from **Enable Motion Sensors**. Browser emulation cannot confirm that a particular phone supplies these events. Gas, brake, nitro and drift remain touch controls in all steering modes.

## Local Development

### Run Locally

```sh
python -m http.server 8080
```

Open `http://localhost:8080` in a WebGL-capable browser.

### Build & Test

After editing files in `src/game/`, regenerate `js/game.bundle.js` (requires Node.js; no package install needed):

```sh
npm run build
```

Run the focused Node.js regressions:

```sh
node tests/physics-regression.mjs
node tests/multiplayer-regression.mjs
node tests/tilt-regression.mjs
```

With Playwright and a browser installed (development-only; no dependencies are needed in this repository), run `node tests/mobile-regression.mjs`
for mobile layout, touch input, and simulated motion tests. Set
`APEXLANE_ENGINE=webkit` for WebKit or `APEXLANE_PLAYWRIGHT` to point to an existing
Playwright installation's `index.mjs` (for example, `APEXLANE_PLAYWRIGHT=/path/to/playwright-core/index.mjs node tests/mobile-regression.mjs`, or in PowerShell `$env:APEXLANE_PLAYWRIGHT="C:\path\to\playwright-core\index.mjs"; node tests/mobile-regression.mjs`). Browser emulation does not verify a phone's
physical sensors or native permission prompt.

## Project Structure

- `index.html`: Root entry point, markup, and asset references.
- `css/`: Stylesheets for layout, cinematic menu, HUD, touch controls, and branding.
- `src/game/`: Modular gameplay, physics, vehicle, world, UI, and multiplayer source files.
- `js/game.bundle.js`: Generated runtime bundle.
- `libs/`: Bundled Three.js and PeerJS libraries.
- `assets/branding/`: SVG, PNG, and ICO branding assets.
- `scripts/build.mjs`: Dependency-free bundle builder.
- `tests/physics-regression.mjs`: Automated physics regression suite.

## Branding

Onyx `#10100E`, Carbon `#24241E`, Champagne Gold `#DFC07D`, Warm White `#F4F1E9`.
