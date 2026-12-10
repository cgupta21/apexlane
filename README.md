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
- **Three Game Modes**:
  - **Free Run**: Solo highway run with traffic, nitro canisters, and jump ramps.
  - **Race vs Bots**: Competitive racing against AI rivals across Rookie, Pro, and Legend difficulties.
  - **Play with Friends**: Peer-to-peer online multiplayer powered by PeerJS WebRTC over HTTPS.
- **Road Types & Environments**:
  - **Roads**: Straight Run (flat-out expressway) and Winding Road (serpentine S-curves).
  - **Environments**: Sunset, Day, and Night (with dynamic headlights).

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
| **Steer Left / Right** | `A` / `D` or `←` / `→` | On-screen steer buttons |
| **Nitro** | `Space` / `N` | On-screen nitro button |
| **Drift** | `Shift` | On-screen drift button |
| **Cycle Camera** | `C` (Chase / Low / Hood) | — |
| **Mute Audio** | `M` | HUD sound button |
| **Pause** | `P` / `Esc` | — |

On-screen touch controls appear automatically on touch-capable devices, with a landscape orientation prompt in portrait mode, a mobile fullscreen toggle, and a compact landscape HUD. (Responsive layout and touch bindings are implemented; real-device mobile playtesting has not been verified in this environment.)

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

Run the physics regression suite:

```sh
node tests/physics-regression.mjs
```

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
