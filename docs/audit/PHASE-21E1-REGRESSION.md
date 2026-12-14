# APEXLANE — Phase 21E.1 regression gate

**Result** Passed on 14 December 2026 (Asia/Kolkata). The production build completed, all 17 Node regression suites passed, and all 13 audit findings have documented remediation and supporting evidence. The lightweight gate found no new product defect.

## Production release

One `npm run build` assembled 25 source files into release `d550b9e8c1a7876b73674b6abfbefc02`. The generated files matched the existing Phase 21D outputs byte for byte.

| Generated file | SHA-256 before and after |
| --- | --- |
| [index.html](../../index.html) | `02c9a7ea49a9554fbff1804b93fd408987fcd270316ad333278a4382f4bb8bc6` |
| [js/game.bundle.js](../../js/game.bundle.js) | `65cc6128598479a5e5caaee077789e42befbb2989eb845271b24511502361eec` |
| [sw.js](../../sw.js) | `de9c2231e5cd721f47fd08476ce4da801d75086fc6a8831eb45318a89aa37d4f` |

- The PWA regression recomputed the SHA-256 integrity of all **36** release assets, totaling **1,543,809 bytes**. It also checked the inventory, eight complete license files and four documented artifact hashes, including the decoded Archivo font. [Third-party notices](../../THIRD-PARTY-NOTICES.md)
- Static checks matched the exact expected set of 36 assets against the worker manifest. The HTML release marker and worker revision agreed. All 23 shell URL references used that revision, and all 16 script and stylesheet SRI tags matched the worker manifest.
- For GitHub Pages `/apexlane/`, the shell URLs, manifest start URL and scope, manifest icons, worker registrations and worker asset URLs resolved within the project path. The repository includes `.nojekyll`. The worker fixture also exercised scoped navigation and release-cache isolation under `/apexlane/`. Hosting and CDN behavior remain outside this static check. [App shell](../../index.html), [manifest](../../manifest.webmanifest), [worker](../../sw.js), [PWA regression](../../tests/pwa-regression.mjs)

## Node regression results

**Suites** 17 passed, 0 failed. **Individually reported cases** 33 passed, 0 failed, 0 skipped. Multiplayer and tilt use the Node test runner and report separate cases. The other 15 scripts execute assertions directly and each supply a suite-level result. The suite and individual totals count different units.

| # | Suite | Result | Individually reported cases |
| ---: | --- | --- | ---: |
| 1 | [Physics](../../tests/physics-regression.mjs) | Passed | — |
| 2 | [Multiplayer](../../tests/multiplayer-regression.mjs) | Passed | 24 |
| 3 | [Tilt steering](../../tests/tilt-regression.mjs) | Passed | 9 |
| 4 | [Neon Velocity](../../tests/neon-velocity-regression.mjs) | Passed | — |
| 5 | [Graphics](../../tests/graphics-regression.mjs) | Passed | — |
| 6 | [Tracks and UI](../../tests/tracks-ui-regression.mjs) | Passed | — |
| 7 | [AI](../../tests/ai-regression.mjs) | Passed | — |
| 8 | [World synchronization](../../tests/world-sync-regression.mjs) | Passed | — |
| 9 | [Race modes](../../tests/race-modes-regression.mjs) | Passed | — |
| 10 | [Audio](../../tests/audio-regression.mjs) | Passed | — |
| 11 | [Customization](../../tests/customization-regression.mjs) | Passed | — |
| 12 | [Damage](../../tests/damage-regression.mjs) | Passed | — |
| 13 | [Cinematic](../../tests/cinematic-regression.mjs) | Passed | — |
| 14 | [Statistics](../../tests/statistics-regression.mjs) | Passed | — |
| 15 | [Weather](../../tests/weather-regression.mjs) | Passed | — |
| 16 | [Gamepad](../../tests/gamepad-regression.mjs) | Passed | — |
| 17 | [PWA](../../tests/pwa-regression.mjs), Node branch | Passed | — |

This sequence included the additional Node fixtures from Phases 21B–21D within their existing scripts. Each suite ran in a single Windows process at BelowNormal priority with a 90-second deadline. Each exited successfully and its temporary output was removed. Browser options were cleared before testing.

## Audit closure

All 13 status links in the [original audit](PHASE-21A-BASELINE-AUDIT.md) resolve to the matching remediation and regression evidence. The baseline was preserved. The table identifies fresh integrated checks and earlier browser evidence reused for this gate. No tested path reproduced a baseline defect.

| Finding | Closure evidence |
| --- | --- |
| AUD-001 | Remediated. Current asset integrity and scoped worker/cache tests passed. Earlier local two-release upgrade, failed-install and offline reload tests provide browser coverage. [Phase 21B](PHASE-21B-REMEDIATION.md#aud-001--mixed-version-pwa-assets-high) |
| AUD-002 | Remediated. Current PWA protection and deferred-reload fixtures passed. Earlier multi-tab tests preserved a paused race across an update. [Phase 21B](PHASE-21B-REMEDIATION.md#aud-002--updates-can-discard-a-paused-race-high) |
| AUD-003 | Remediated. Current multiplayer and statistics tests passed authoritative ordering, round accounting and abandoned-round behavior. Reused native Chrome–Edge shared-standings and restart evidence. [Phase 21B](PHASE-21B-REMEDIATION.md#aud-003--online-peers-disagree-on-final-standings-high) |
| AUD-004 | Remediated. Current paired collision tests preserved momentum and 5.6 m/s separation under 0–500 ms simulated RTT with jitter and dropped snapshots. Reused the earlier native impact reproduction. [Phase 21C](PHASE-21C-REMEDIATION.md#aud-004--paired-human-collision-impulses-medium) |
| AUD-005 | Remediated. Current multiplayer, damage and world synchronization tests passed directional bot damage, reconciliation and reset. Reused the native Chrome–Edge damage check. [Phase 21C](PHASE-21C-REMEDIATION.md#aud-005--authoritative-bot-damage-medium) |
| AUD-006 | Remediated. The original ordinary-steering case scored zero drift points. Intentional drift, banking, combos and cancellation fixtures passed. [Phase 21C](PHASE-21C-REMEDIATION.md#aud-006--ordinary-steering-bank-medium) |
| AUD-007 | Remediated. Current weather tests agreed across all nine callback and rendering combinations, including deterministic transitions and thunder events. [Phase 21C](PHASE-21C-REMEDIATION.md#aud-007--fps-dependent-weather-clock-medium) |
| AUD-008 | Remediated. Current graphics tests passed. Reused Phase 21D's hardware Chrome evidence of six live textures throughout ten measured cycles on four tracks. [Phase 21D](PHASE-21D-REMEDIATION.md#aud-008--sky-texture-leak-medium) |
| AUD-009 | Remediated. Current statistics fixtures passed failed-write recovery, retry and deduplication. Reused browser quota, export and persistent-reload evidence. [Phase 21B](PHASE-21B-REMEDIATION.md#aud-009--profile-import-reports-success-after-a-failed-write-medium) |
| AUD-010 | Remediated. Current gamepad and tracks/UI suites passed. Reused the Phase 21D keyboard focus results at 900×520 desktop and 568×320 mobile emulation. [Phase 21D](PHASE-21D-REMEDIATION.md#aud-010--keyboard-focus-in-overlays-medium) |
| AUD-011 | Remediated for shipped third-party artifacts. Current release checks passed the notice, eight license files and four artifact hashes. Branding rights are a separate owner verification item. [Phase 21D](PHASE-21D-REMEDIATION.md#aud-011--third-party-distribution-notices-low) |
| AUD-012 | Remediated as a verification dependency. The static check confirmed that the PWA screenshot call uses no output path, and Phase 21B recorded its browser result. [Phase 21B](PHASE-21B-REMEDIATION.md#aud-012--portable-browser-regression-low-verification-dependency) |
| AUD-013 | Remediated. Current multiplayer cases verified exactly one reward with either peer winning, plus duplicate, reordered and restart handling. Reused the native contested-pickup result. [Phase 21C](PHASE-21C-REMEDIATION.md#aud-013--duplicate-online-canister-rewards-medium) |

## Remaining verification

- The laptop constraints deferred all browser and Playwright runs, native WebRTC sessions, graphics benchmarks, stress tests and prolonged soaks. Existing browser evidence remains linked above. Physical mobile devices, controllers and screen readers remain unverified in this gate.
- Deployed GitHub Pages navigation, CDN/cache behavior, signaling and WebRTC across separate networks, and sustained hardware performance require their corresponding live verification.
- The project owner must verify the branding rights, including any third-party artwork or permission for redistribution. The repository history documents provenance but provides no rights determination. [Branding provenance](../BRANDING-PROVENANCE.md)

The work remains local, unstaged and uncommitted. Phase 21E.2 was outside this gate.
