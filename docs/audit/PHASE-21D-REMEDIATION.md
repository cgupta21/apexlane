# APEXLANE — Phase 21D remediation

Phase 21D addresses AUD-008, AUD-010 and AUD-011. The [baseline audit](PHASE-21A-BASELINE-AUDIT.md) retains the original evidence. The [Phase 21B](PHASE-21B-REMEDIATION.md) and [Phase 21C](PHASE-21C-REMEDIATION.md) reports record earlier verification.

## AUD-008 — Sky texture leak (Medium)

- **Before** The audit recorded six live renderer textures at baseline and 13 after eight environment selections. Each application made a new gradient map, and the track selector reapplied the environment. Replacing the material's reference left the old GPU texture allocated.
- **Change** Environment switching assigns the replacement before disposing the previous owned map. The sky material has exclusive use of these maps. Reapplying the same environment on a track change reuses the active map. The gradient and lighting inputs are the existing ones.
- **After** One hardware-accelerated Chrome instance used Low graphics and a 30 FPS cap. After one warm-up pass, the renderer reported six live textures at every measured step of ten Day–Night–Sunset cycles on Horizon, Metro, Canyon and Alpine. The check waited for a rendered frame after all 120 environment changes and 40 track selections. It verified that the active texture was uploaded, sampled the original gradient colors, and checked map identity on track-only changes.
- **Status and limits** Remediated. The test measures live Three.js texture counts during the targeted sequence. Sustained GPU-memory and context-loss testing remain for broader verification.
- **Changed files** [Environments](../../src/game/world/environments.js), [browser regression](../../tests/mobile-regression.mjs).

## AUD-010 — Keyboard focus in overlays (Medium)

- **Before** At 568×320 the room left focus on the background Multiplayer heading. In the desktop room nine Tab presses reached background track and weather controls. Pause and results also failed to transfer focus.
- **Change** The three sheets are named modal dialogs. Opening moves focus to an available control and makes background controls inert. Tab and Shift+Tab wrap, and closing restores the opener or a visible menu or race control. Mobile orientation and the modal background share the inert state. Active dialogs block race keyboard shortcuts. Escape resumes from pause and follows Back or Leave in the room. Results retain their explicit actions and stay open on Escape. Gamepad input routes to the pause sheet even while an online race clock continues.
- **After** Chrome passed the three-sheet keyboard flow at 900×520 desktop and 568×320 mobile emulation. The checks covered accessible names, initial focus, wrapping in both directions, nine consecutive Tab presses per sheet, Escape, focus restoration and suppression of driving input. The Node gamepad suite passed controller navigation, existing drive controls and the new online-pause case.
- **Status and limits** Remediated for the tested layouts. Physical controllers, mobile devices and screen readers remain for Phase 21E.
- **Changed files** [Dialog markup](../../index.html), [focus management](../../js/ui/menu-navigation.js), [mobile inert state](../../js/ui/mobile-viewport.js), [keyboard input](../../src/game/controls/input.js), [gamepad input](../../src/game/controls/gamepad.js), [browser regression](../../tests/mobile-regression.mjs), [gamepad regression](../../tests/gamepad-regression.mjs).

## AUD-011 — Third-party distribution notices (Low)

- **Before** The distribution had no full vendor notices or OFL text, and the embedded font's metadata and branding provenance were unrecorded.
- **Change** The notice inventory covers Three.js r186 and Earcut, PeerJS 1.5.4 and its four bundled dependencies, and the Archivo 2.001 font. The production cache manifest includes the notice and eight complete upstream license files. The build preserves the existing JS and font bytes. Branding history is recorded separately.
- **After** The local PeerJS bundle matched the published bundle by SHA-256. The source map and release lockfile identified its bundled dependencies. Three.js reported revision 186 and exported CSS2DRenderer at runtime. Archivo's embedded WOFF2 name table reported version 2.001 and the Archivo Project Authors copyright. The PWA regression verified the eight shipped license files, four documented hashes and all 36 assets in release `d550b9e8c1a7876b73674b6abfbefc02`. [PeerJS release](https://github.com/peers/peerjs/tree/v1.5.4), [Three.js r186](https://github.com/mrdoob/three.js/tree/r186), [Archivo metadata](https://github.com/google/fonts/blob/main/ofl/archivo/METADATA.pb).
- **Status and limits** Remediated for the distributed third-party artifacts. The Three.js npm patch level, original Archivo WOFF2 packaging details and branding rights remain unverified. The provenance record documents the evidence available in the repository.
- **Changed files** [Third-party inventory](../../THIRD-PARTY-NOTICES.md), [upstream license texts](../../licenses/), [branding provenance](../BRANDING-PROVENANCE.md), [README](../../README.md), [release build](../../scripts/build.mjs), [line endings](../../.gitattributes), [PWA regression](../../tests/pwa-regression.mjs), [release fixture](../../tests/helpers/release-fixture.mjs).

## Verification scope

The production build, targeted Chrome cases, gamepad suite and PWA/distribution checks ran sequentially. The Chrome texture test reported ANGLE Direct3D 11 on AMD Radeon 740M hardware. Each browser run closed its context, browser and loopback server. Physical-device checks and comprehensive regression testing remain for Phase 21E.
