# APEXLANE — Phase 21E.5 final release report

## Executive summary

**Release decision — READY FOR RELEASE (owner-reported acceptance)**

Phase 21 audited the 20 completed feature development phases and documented remediation for all 13 findings. The independently recorded technical gates passed for local production revision `d550b9e8c1a7876b73674b6abfbefc02` within the environments and workloads tested. In Phase 23 the owner reported all 14 manual acceptance items complete, including branding clearance, with no additional defects reported. That declaration records acceptance. It adds no independent test results, device measurements or rights documentation.

Phase 21E.5 consolidated existing evidence and updated the README. The [baseline audit](PHASE-21A-BASELINE-AUDIT.md) and all remediation and verification reports remain intact. The production HTML, bundle and service worker retain their Phase 21E.1 hashes. [Production build and asset evidence](PHASE-21E1-REGRESSION.md#production-release)

## Audit finding closure

| Finding | Severity | Status and verification |
| --- | --- | --- |
| AUD-001 — Mixed-version PWA assets | High | **Remediated.** Revision-pinned resources, verified caches and matching HTML, CSS and JavaScript through upgrade. [Phase 21B](PHASE-21B-REMEDIATION.md#aud-001--mixed-version-pwa-assets-high) |
| AUD-002 — Race-disrupting PWA updates | High | **Remediated.** Cross-tab activation deferred during active and paused races. The local native multiplayer update waited through restart. [Phase 21B](PHASE-21B-REMEDIATION.md#aud-002--updates-can-discard-a-paused-race-high) |
| AUD-003 — Divergent online standings | High | **Remediated.** The host published one final result, with matching tables and one career entry per driver. [Phase 21B](PHASE-21B-REMEDIATION.md#aud-003--online-peers-disagree-on-final-standings-high) |
| AUD-004 — Incorrect paired human impacts | Medium | **Remediated.** The host applies paired mass-based impulses with bounded reconciliation. The controlled rear impact yielded 5.6 m/s separation and preserved longitudinal momentum. [Phase 21C](PHASE-21C-REMEDIATION.md#aud-004--paired-human-collision-impulses-medium) |
| AUD-005 — Missing bot damage synchronization | Medium | **Remediated.** Directional cosmetic damage is host-authoritative. Both native peers observed 42 rear-zone points in the controlled case. [Phase 21C](PHASE-21C-REMEDIATION.md#aud-005--authoritative-bot-damage-medium) |
| AUD-006 — Ordinary steering earns drift points | Medium | **Remediated.** The original steering case scored zero. Intentional input, measured slip and clean-exit rules govern scoring. [Phase 21C](PHASE-21C-REMEDIATION.md#aud-006--ordinary-steering-bank-medium) |
| AUD-007 — Weather runs at render cadence | Medium | **Remediated.** The simulation-driven weather clock matched across nine callback and render-cap combinations. [Phase 21C](PHASE-21C-REMEDIATION.md#aud-007--fps-dependent-weather-clock-medium) |
| AUD-008 — Sky texture leak | Medium | **Remediated.** The sky material owns and disposes its replaced map. Six live textures held over the isolated sky cycles on all four tracks. [Phase 21D](PHASE-21D-REMEDIATION.md#aud-008--sky-texture-leak-medium) |
| AUD-009 — Failed writes reported as saved | Medium | **Remediated.** The profile reports session-only state, supports export and confirms storage after a successful retry. [Phase 21B](PHASE-21B-REMEDIATION.md#aud-009--profile-import-reports-success-after-a-failed-write-medium) |
| AUD-010 — Keyboard focus escapes overlays | Medium | **Remediated.** Modal focus enters, wraps and restores in desktop and compact emulation. Physical assistive technology acceptance is recorded below as owner-reported. [Phase 21D](PHASE-21D-REMEDIATION.md#aud-010--keyboard-focus-in-overlays-medium) |
| AUD-011 — Incomplete distribution notices | Low | **Remediated for inventoried third-party artifacts.** Eight license files and four artifact hashes were verified. Branding clearance is recorded below as owner-reported. [Phase 21D](PHASE-21D-REMEDIATION.md#aud-011--third-party-distribution-notices-low) |
| AUD-012 — Nonportable browser regression | Low | **Remediated as a verification dependency.** The screenshot stays in memory, allowing the PWA browser check to finish without a machine-specific output path. [Phase 21B](PHASE-21B-REMEDIATION.md#aud-012--portable-browser-regression-low-verification-dependency) |
| AUD-013 — Duplicate online pickup rewards | Medium | **Remediated.** One winning claim earned one nitro and score grant. The other client received no provisional reward. [Phase 21C](PHASE-21C-REMEDIATION.md#aud-013--duplicate-online-canister-rewards-medium) |

## Consolidated regression results

| Evidence unit | Verified result | Source |
| --- | --- | --- |
| Feature development phases | 20 completed phases in audit scope | [Phase 21A](PHASE-21A-BASELINE-AUDIT.md) |
| Audit findings | 13 remediated, covering 3 High, 8 Medium and 2 Low findings | [Closure table](#audit-finding-closure) |
| Node suites | 17 passing suites | [Phase 21E.1](PHASE-21E1-REGRESSION.md#node-regression-results) |
| Individually reported Node cases | 33 passes within those suites, comprising 24 multiplayer and 9 tilt cases | [Phase 21E.1](PHASE-21E1-REGRESSION.md#node-regression-results) |
| Cross-browser regressions | 55 passing cases after targeted resolution, plus 2 browser-specific skips | [Browser compatibility matrix](#browser-compatibility-matrix) |
| Exact-release browser smoke | 3 passing smokes | [Browser compatibility matrix](#browser-compatibility-matrix) |
| PWA integration | 13 passing check groups | [Phase 21E.3A](PHASE-21E3A-PWA.md) |
| Native WebRTC integration | 15 passing check groups | [Phase 21E.3B](PHASE-21E3B-MULTIPLAYER.md) |
| Release distribution | 36 verified assets and 8 verified license files | [Phase 21E.1](PHASE-21E1-REGRESSION.md#production-release), [third-party notices](../../THIRD-PARTY-NOTICES.md) |
| Resource lifecycle | 10 completed cycles | [Phase 21E.4](PHASE-21E4-PERFORMANCE.md#ten-resource-lifecycle-cycles) |
| Short performance measurements | 3 graphics preset samples | [Phase 21E.4](PHASE-21E4-PERFORMANCE.md#short-preset-samples) |

Suites, individually enumerated cases, check groups, assets, files, cycles and samples are separate units. The 33 named Node cases are already included in the suite results. The other 15 Node scripts report a suite result without a per-case count.

## Browser compatibility matrix

| Tested browser | Mobile regressions passed | Skipped | Exact-release smoke | Evidence and limits |
| --- | ---: | ---: | ---: | --- |
| Chrome / Chromium 158.0.8127.108 | 19 | 0 | 1 passed | Windows headless profile with desktop and mobile emulation. [Phase 21E.2A](PHASE-21E2A-CHROMIUM.md) |
| Firefox 162.0 Nightly, Playwright revision 1586 | 18 | 1 | 1 passed | Windows headless profile. Two launch attempts blocked 18 cases each before app checks. After launch recovery, the compact dialog case failed in the full run and diagnostic reproduction. It passed after the fixture exited native fullscreen before testing Escape. [Phase 21E.2B](PHASE-21E2B-FIREFOX.md) |
| WebKit 27.2, Playwright revision 2405 | 18 | 1 | 1 passed | Windows WebKit and emulated viewports. The earlier timing-sensitive race initialization case passed on this release. [Phase 21E.2C](PHASE-21E2C-WEBKIT.md) |
| **Total** | **55** | **2** | **3 passed** | The skips are the same Chromium-only native fullscreen case on Firefox and WebKit. |

The passing totals describe final unique cases, with earlier unsuccessful attempts retained in the source reports. Phase 21A recorded a hard-coded PWA screenshot-path failure and a timing-sensitive WebKit timeout. Phase 21B recorded a missed PWA installation observation and the recovery used for native Edge startup. The Phase 21E Firefox blocks and compact-dialog retest remain visible above. These Windows runs establish compatibility for the tested configurations. Physical acceptance remains separate. [Baseline history](PHASE-21A-BASELINE-AUDIT.md#regression-results), [Phase 21B history](PHASE-21B-REMEDIATION.md#verification)

## PWA verification

The three exact-release smokes loaded the 16 integrity-tagged scripts and stylesheets, activated the service worker and cached all 36 release assets. The final Chromium PWA gate also checked all cached response hashes, reloaded with the HTTP listener closed, and started and drove all five offline modes. Offline hosting and joining were blocked as expected, and the multiplayer entry recovered when connectivity was restored.

One controlled update rejected an incomplete candidate and kept the production release available. The complete candidate queued through active and paused racing, then reloaded each tab once after race exit. HTML, CSS and JavaScript matched the activated revision. The obsolete release cache was evicted while an unrelated cache survived. Graphics preferences and the recorded Free Run history persisted. Earlier quota fixtures covered session-only progress, export and successful retry. [Final PWA integration](PHASE-21E3A-PWA.md), [earlier storage verification](PHASE-21B-REMEDIATION.md#aud-009--profile-import-reports-success-after-a-failed-write-medium)

## Native WebRTC verification

One local Chrome–Edge session used loopback signaling and an open native `RTCDataChannel` over a succeeded UDP host-to-host ICE pair. Both peers agreed on grid, race ID, Metro / Straight setup, car customization and the seeded weather plan. The scheduled GO difference was 0.100 ms. The setup, contact and finish fixtures used the production game paths with appended test instrumentation.

The paired rear impact produced 5.6 m/s relative separation, the bot impact produced 42 rear-zone points on both peers, and the contested canister granted one reward of 0.42 nitro and 120 points. Both result tables matched and both drivers received one career entry. Restart reset race-scoped state, an abandoned round produced no new result, and a waiting update stayed deferred until the host left. The Phase 21E.1 Node gate supplies separate evidence for validation, stale and duplicate packet rejection, and bounded queues. [Native WebRTC evidence](PHASE-21E3B-MULTIPLAYER.md), [protocol regression evidence](PHASE-21E1-REGRESSION.md#audit-closure)

## Performance and resource lifecycle

Hardware-accelerated headless Chrome 158 used WebGL2 with ANGLE Direct3D 11 on an AMD Radeon 740M. Each preset used the same seeded Horizon / Straight Classic Race, Apex GT, seven Legend bots, Day and Clear weather, straight throttle and a 900×520 viewport. The sample used a two-second warm-up and about four seconds of completed render submissions per preset at the Unlimited cap. Preset drawing-buffer scales applied as shipped.

| Preset | Avg FPS | Median / p95 frame | Mean draws / triangles | End geometries / textures | End JS heap | Host CPU |
| --- | ---: | --- | --- | --- | ---: | ---: |
| Low | 158.35 | 6.1 / 7.3 ms | 442 / 66,508 | 505 / 17 | 18.42 MiB | 35.3% |
| Medium | 157.03 | 6.0 / 7.6 ms | 553 / 98,424 | 495 / 21 | 22.45 MiB | 36.6% |
| High | 162.01 | 6.1 / 8.0 ms | 499 / 86,878 | 413 / 21 | 21.21 MiB | 40.0% |

Ten Low/30 FPS cycles exercised race start, restart, pause, resume, menu return, track and environment switches, customization and audio. Comparable menu checkpoints stabilized at 89 geometries and 9 textures, with one audio context and 38 nodes. Post-GC heap fluctuated from 8.95 to 9.14 MiB over cycles 4–10. The short run did not isolate persistent growth. It provides neither an on-screen FPS guarantee nor a sustained workload result, and the software-rendered baseline remains a separate measurement.

The batch completed within the intended 180 seconds. A launcher substitution left the hard-stop comparison at 400 seconds and misstated the printed sample duration. Observed frame timestamps establish the sample spans. The launcher was corrected after the run. Corrected enforcement was not independently rerun in Phase 21E.4. Its later acceptance is owner-reported. [Measurements, resources and watchdog record](PHASE-21E4-PERFORMANCE.md)

## Remaining limitations

- Independent device, motion, controller and accessibility evidence is limited to the recorded emulated viewports and scripted inputs. Physical acceptance is owner-reported.
- The casual multiplayer host relies on validated peer telemetry. The independent native session used same-machine host ICE candidates. The owner reports public signaling and separate-network acceptance. The report supplies no separate measurements for NAT traversal, relay availability or long sessions.
- Browser storage remains local to the origin and subject to eviction. The independent PWA checks used local origins. The owner reports GitHub Pages and CDN acceptance for the checklist item, with the publication steps below applying to the intended release.
- The inventory and license texts cover the shipped third-party artifacts. The owner reports branding redistribution clearance. The repository record supplies no additional ownership details, license instrument or permission evidence. [Branding provenance](../BRANDING-PROVENANCE.md), [third-party notices](../../THIRD-PARTY-NOTICES.md)

## Owner acceptance checklist

The owner reported all **14 of 14** manual acceptance items complete in Phase 23. The table separates that declaration from the limits of the previously recorded verification. Audio and screen-reader acceptance have separate rows, as do sustained GPU and mobile thermal acceptance.

| # | Owner check | Acceptance | Independent evidence or limit |
| ---: | --- | --- | --- |
| 1 | Physical Android Chrome and iPhone Safari gameplay, layout, rotation and touch | Owner-reported complete | Emulated desktop and mobile layouts. |
| 2 | Native gyroscope permissions, calibration, denial and Hybrid override | Owner-reported complete | Simulated motion input. |
| 3 | Physical Xbox and PlayStation controllers, remapping, disconnect and supported vibration | Owner-reported complete | Simulated standard controller input. |
| 4 | Audio quality on speakers and headphones | Owner-reported complete | Automated audio logic and resource observations. |
| 5 | Screen readers, dialog focus and accessible weather settings | Owner-reported complete | Automated dialog focus and accessibility settings checks. |
| 6 | Native PWA installation, standalone mode, offline racing and updates | Owner-reported complete | Browser service worker and local offline/update fixtures. |
| 7 | Public signaling and multiplayer across separate networks | Owner-reported complete | Native WebRTC over same-machine loopback signaling. |
| 8 | GitHub Pages deployment paths and CDN update behavior | Owner-reported complete | Static path checks and loopback release upgrades. The live revision was not inspected in Phase 23. |
| 9 | Branding ownership and redistribution clearance | Owner-reported complete | Repository provenance and third-party dependency notices are separate records. |
| 10 | Original 30-minute gameplay soak | Owner-reported complete | Deferred in Phase 21. |
| 11 | Full 30-restart stress test | Owner-reported complete | Phase 21 ran ten controlled lifecycle cycles. |
| 12 | Sustained GPU performance | Owner-reported complete | Phase 21 recorded three short preset samples. |
| 13 | Physical mobile thermal behavior | Owner-reported complete | Deferred in Phase 21. |
| 14 | Corrected performance watchdog enforcement and cleanup | Owner-reported complete | The corrected deadline was not independently rerun. |

## Release-readiness decision

**READY FOR RELEASE (owner-reported acceptance).** The documented technical gates passed and the owner reports acceptance and branding clearance complete. The publication decision belongs to the owner. Release readiness records the evidence and sign-off available for this candidate.

### Deployment handoff

1. Review and authorize the release commit, then publish the approved files together to the intended GitHub Pages source so the shell, service worker, pinned assets and notices are served under `/apexlane/`.
2. At publication, confirm the live origin serves revision `d550b9e8c1a7876b73674b6abfbefc02` and matching assets after CDN propagation. Keep the previous working release available for rollback if the published bytes are out of sync.

Phase 23 changed only [README.md](../../README.md) and this report. Historical reports remain intact. No tests were rerun or deployment performed. The workspace remains local, unstaged and uncommitted.
