# APEXLANE

Browser-based 3D highway racing game. Cinematic menu, Onyx / Champagne Gold identity, no tagline.

## Live Demo (GitHub Pages)

Once deployed to GitHub Pages from the `main` branch root, the game is available at:

```text
https://<your-username>.github.io/apexlane/
```

## Features

- **6 Distinct Vehicles**: Apex GT, Vortex S, Chevelle 454, Phantom EV, Rally Hatch R, and Titan Pickup with unique mass, dimensions, grip, and suspension.
- **Game Modes**: Free Run, Race vs Bots (Rookie / Pro / Legend), and Play with Friends (PeerJS WebRTC over HTTPS).
- **Road & Environments**: Straight Run and Winding Road (`snake`) modes; Sunset, Day, and Night (with headlights) environments.
- **Physics**: Kinematic arcade steering, mass-based impulse collisions, angular momentum, spring-damper suspension, and oriented guardrail containment.

## Controls

- **Steer**: `A` / `D` or `←` / `→`
- **Accelerate / Brake**: `W` / `S` or `↑` / `↓`
- **Nitro**: `Shift` or `Space`
- **Drift**: `C` or `Ctrl`
- **Camera**: `V`
- **Pause**: `Esc` / `P`

## Run Locally

Extract the entire project and open `index.html` in a WebGL-capable Chrome or Edge browser. No build or install is needed for the supplied runtime. For development or if browser local-file restrictions interfere, start a local HTTP server in the project directory:

```sh
python -m http.server 8080
```

Open http://localhost:8080. Online multiplayer requires network access and the original PeerJS signaling service; a local server alone does not provide internet multiplayer.

## Structure

- `index.html`: markup, original control IDs, script and stylesheet references.
- `css/`: original font, base, menu, panels, HUD, touch and responsive styles in original cascade order; cinematic and branding overrides follow.
- `src/game/`: editable original gameplay sections by responsibility. They intentionally share a single scope; do not import them individually or execute them directly.
- `js/game.bundle.js`: generated runtime (checked in so the game runs immediately).
- `js/ui/menu-navigation.js`: original cinematic navigation.
- `js/error-handler.js`: original error reporting.
- `libs/`: original embedded Three.js and PeerJS scripts, extracted unchanged.
- `assets/branding/`: flat SVG and PNG variants, plus multi-resolution ICO favicon.
- `scripts/build.mjs`: dependency-free runtime assembly in original execution order.

## Edit gameplay sources

After editing files in `src/game/`, run `npm run build` (Node.js required, no package install necessary). Do not edit the generated bundle directly. Source files are classic JavaScript fragments assembled into one original closure to preserve shared variables, hoisting and initialization order.

## Branding

Onyx `#10100E`, Carbon `#24241E`, Champagne Gold `#DFC07D`, Warm White `#F4F1E9`. The approved curved-road A symbol was recreated as flat scalable vector artwork, with an upright outlined wordmark. The game header uses the horizontal logo; the browser uses the favicon. Stacked, monogram and wordmark assets are also supplied for other uses.

The original HUD colors, game code, procedural models, textures, synthesized audio and networking protocol are unchanged. No new game features or dependencies were added. Existing library license notices were preserved; no new license is asserted for the game itself.

## Verification at packaging

- All five original JavaScript payloads (including vendor libraries and cinematic navigation) match byte-for-byte. The generated runtime is reproducible. Original control IDs and stylesheet cascade preserved. All 19 source sections pass Node syntax checking; all local asset references resolve.
- Chromium test harness: menu navigation and logo layout passed at desktop and mobile sizes, with no uncaught JavaScript errors.
- The test environment blocks direct file and localhost browser navigation and lacks WebGL. Full 3D gameplay and live multiplayer are therefore not verified here. Test in your local browser before release.
