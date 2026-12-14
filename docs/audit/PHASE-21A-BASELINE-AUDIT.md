# APEXLANE Phase 21A — Baseline audit and defect identification

Audited 13 December 2026 (Asia/Kolkata) at `fed15180942dd1ddf0713aeaeec1393fdcf83040` on `main`. The scope was completed Phases 01–20, using isolated browser profiles and test storage.

## Executive summary

The production build passed and reproduced the existing game bundle byte for byte. All 17 Node-only regression scripts passed. The repository also has an eighteenth script, `mobile-regression.mjs`, which requires a browser runner. Chromium, Firefox and WebKit passed 46 mobile cases in their final full runs, with two Chromium-only skips. An earlier WebKit timeout is recorded below. Chrome and Edge established an actual local WebRTC data channel and reproduced inconsistent results after both players finished.

The audit confirmed 13 findings, with three High, eight Medium and two Low. Prioritize PWA release coherence and race preservation, then multiplayer results and collision consistency. The fixed-step driving fixture agreed exactly at 30, 60 and 120 callback schedules, while the 30 FPS graphics cap advanced weather at half speed.

No application code, tests, or owner data was edited. The build rewrote the generated bundle with identical bytes. This report is the Phase 21A deliverable.

## Repository and production build

| Item | Baseline |
| --- | --- |
| Working tree | `main` tracked `origin/main` with no staged, unstaged or untracked changes at the start. |
| Runtime | [index.html:9](../../index.html#L9) loads the manifest, mobile viewport code and ten stylesheets. At [index.html:406](../../index.html#L406) it loads vendored Three.js, async PeerJS, the error handler, the game bundle and menu navigation. |
| Architecture | Static site. The builder concatenates 24 ordered source sections in a shared delayed closure. Boot creates the player car and environment, starts the PWA manager, and schedules the frame loop. [Build script](../../scripts/build.mjs#L1), [boot](../../src/game/core/boot.js#L1), [frame loop](../../src/game/core/game-loop.js#L1). |
| Toolchain | Node 26.13.1 and npm 11.20.0 on Windows. No npm runtime dependencies or lockfile. The browser runner and browser binaries were provisioned in temporary directories. |
| Generated bundle | `npm run build` exited 0. SHA-256 before and after was `FDA8BA515EFD80449B4F6F9617BD2063DEC84DCFDE3F9B1AF2AF5DA2BDCA0D6B`. |
| Service worker | `sw.js` SHA-256 `6C61CC5BBE0D5A36FB667AABD1C66A0338C14FC3AAC0B790448C5BC55AD86BC0` before and after. The builder does not derive or bump the worker revision. |
| Race timing | 120 Hz fixed simulation steps, rAF scheduler, and a separate render cap. A callback delta is capped at 100 ms. Intro, weather, presentation and audio have different timing paths. [Frame loop](../../src/game/core/game-loop.js#L2). |

## Regression results

Counts use the units in each row. A test blocked before app execution is reported as blocked even where the framework emits a failure.

| Test group | Pass | Fail | Skip | Blocked | Evidence |
| --- | ---: | ---: | ---: | ---: | --- |
| Production build | 1 | 0 | 0 | 0 | Exit 0, byte-identical bundle. |
| Existing Node-only regression scripts | 17 | 0 | 0 | 0 | AI, audio, cinematic, customization, damage, gamepad, graphics, multiplayer, Neon Velocity, physics, PWA static branch, race modes, statistics, tilt, tracks/UI, weather and world sync. |
| Existing mobile suite, Chromium 158.0.8127.108 | 16 | 0 | 0 | 0 | Playwright Core 1.66.0 and installed Chrome, 139.9 s. |
| Existing mobile suite, WebKit 27.2 | 15 | 0 | 1 | 0 | The final unmodified run completed in 82.9 s. The first full run was 14 pass, 1 fail, 1 skip. That run and a focused retry timed out waiting to enter `racing` before pointer assertions. A temporary diagnostics-only copy and the final original both passed. Treat this as timing-sensitive test evidence. [Test](../../tests/mobile-regression.mjs#L297). |
| Existing mobile suite, Firefox 162.0 | 15 | 0 | 1 | 0 | A fresh temporary binary/profile outside the package sandbox launched and completed in 246.7 s. Earlier attempts produced 15 harness failures before app execution. |
| Existing PWA suite, optional Chromium branch, original script | 0 | 1 | 0 | 0 | Reached the offline multiplayer assertion, then exited 1 on its hard-coded screenshot path (AUD-012). |
| Optional Chromium PWA branch, temporary copy | 1 | 0 | 0 | 0 | Changed screenshot destination to memory only. Subdirectory, offline reload, record preservation, offline multiplayer state and Free Run launch passed. Its v2 path calls `registration.update()` and waits 400 ms without asserting activation or race safety. |
| Independent Chromium hard-offline baseline | 8 | 0 | 0 | 0 | One cache/availability check, one lifecycle check in each of the five offline modes, plus Fog and Storm runs, all with HTTP service unavailable. |

Run the build with `npm run build` and run each Node-only script directly with `node tests/<name>-regression.mjs`. For the mobile suite use `APEXLANE_PLAYWRIGHT` pointing to Playwright's `index.mjs`, `PLAYWRIGHT_BROWSERS_PATH` for test binaries, and `APEXLANE_ENGINE` set to `chromium`, `firefox` or `webkit`. The Chrome run supplied `APEXLANE_CHROME` for the installed executable.

### Gameplay, physics and AI coverage

| Area | Evidence and boundary |
| --- | --- |
| Vehicles and tracks | Roster coverage includes Apex GT, Vortex S, Chevelle 454, Phantom EV, Rally Hatch R, Titan Pickup, Valkyrie ZR, Kuro RS, Stratos GT3 and Hellhound V8. The physics regression iterates the full catalogue on both road types. Its guardrail case holds high-speed steering and checks the oriented outer extent. Track tests exercise Horizon Highway, Metro Rush, Crimson Canyon and Alpine Edge, with straight and winding geometry. [Catalogue](../../src/game/config/catalogue.js), [physics loop](../../tests/physics-regression.mjs#L36), [track/UI suite](../../tests/tracks-ui-regression.mjs). |
| Modes and transitions | Five offline modes and multiplayer initialize in the race-mode suite. Cinematic and browser tests cover intro, skip, countdown, race, pause and resume, results and return to menu. Elimination VM checks last place, order and win/defeat. Time Trial and Drift verify distance/records, with separate targeted drift-input evidence below. Online restart and disconnect use a simulated protocol harness in the existing regression. [Race modes](../../tests/race-modes-regression.mjs), [cinematics](../../tests/cinematic-regression.mjs), [multiplayer](../../tests/multiplayer-regression.mjs). |
| AI | Aggressor, Defender, Strategist, Technician, Risk Taker, Balanced and Opportunist, across Rookie, Pro and Legend. The existing fixture checks overtaking and difficulty separation on all four tracks. Alpine 3 km mean bot finish times were 75.62 s, 65.91 s and 58.06 s respectively in this run. These are simulation results from the fixture. [AI suite](../../tests/ai-regression.mjs#L44). |
| Nitro, ramps and contacts | Street, Pro and Overdrive configuration coverage includes tap activation, depletion, reset, recharge and overheat guards. Existing tests hit ramp side walls and climb slopes, check simultaneous minor/severe contacts, and exercise weight transfer and recovery. Twenty car/road guardrail combinations passed. Uninterrupted contact with a moving online sample was reviewed separately. A full repeated-contact matrix over all angles and surfaces remains open. [Nitro and ramps](../../tests/neon-velocity-regression.mjs), [physics](../../tests/physics-regression.mjs), [damage](../../tests/damage-regression.mjs). |
| Weather and accessibility | Clear, Rain, Thunderstorm, Fog, Snowfall, Sandstorm and seeded Dynamic. Existing tests cover supported-track restrictions, deterministic transitions, preset effects, rain/snow/sand visibility, reduced-motion lightning suppression, saved records, and simulated multiplayer weather. A targeted scheduler run exposed AUD-007. [Weather suite](../../tests/weather-regression.mjs). |
| Customization, damage and audio | Independent customization for all ten cars, malformed/corrupted data recovery, four damage zones and five levels, damage cooldown, restart reset, ten synthesized engine profiles, audio bus settings, fallback and pool limits passed in Node fixtures. Browser checks measured runtime WebAudio state and exercised real GUI controls in isolated profiles. [Customization](../../tests/customization-regression.mjs), [damage](../../tests/damage-regression.mjs), [audio](../../tests/audio-regression.mjs). |
| Career and graphics | Reported legacy migration, corrupted storage defaults, repeated completion dedupe, latest-100 history cap, all 20 achievements, profile import/export/reset and Low/Medium/High/Auto passed the existing tests. The separate quota fixture addresses preservation when writes fail. [Statistics](../../tests/statistics-regression.mjs), [graphics](../../tests/graphics-regression.mjs). |
| Controls and layout | Playwright used browser keyboard/pointer events and simulated motion. Node gamepad tests drive the Gamepad API stub, including mapping, disconnect, haptics and input-source changes. Physical motion permissions, grip/orientation, Bluetooth/USB and haptic behavior require devices. |

## Multiplayer transport and data audit

The existing suites use deterministic in-process transports. They exercise 36 driver pairing cases on both roads and three difficulties, grid clearance and clock correction, round-ID gating, stale and reordered positions, handshake timeout, lobby return, restart ownership, collisions, pickup replication, and weather snapshots. The synthetic world sample measured a 3.16–3.31 KB/s host snapshot stream and 8.57–19.71 m maximum bot divergence across its 0–500 ms RTT scenarios and one 15% packet-loss scenario. This is application snapshot JSON bandwidth and does not include SCTP, DTLS, ICE or wire overhead. [Multiplayer regression](../../tests/multiplayer-regression.mjs), [world sync regression](../../tests/world-sync-regression.mjs).

The source uses a reliable ordered PeerJS data channel, host authority for bot kinematics and pickup state, client authority for each human, and guest interpolation for bot replicas. The network path uses a 64 KiB native send-queue threshold for position and world messages. Finite/range and sequence checks cover many motion fields. Risks requiring further validation include application-wide ingress size/rate limits, control-message buffering, exact snapshot schema, bounded decoded state retention, simultaneous pickup awards, guest collision report deduplication and native reconnection under delay.

**Actual WebRTC.** Independent headless Chrome 158 and Edge 159 processes used fresh profiles and a local PeerJS-compatible signaling relay for SDP/ICE. The app used the shipped PeerJS client and the native RTC data channel. The test changed only the signaling endpoint and ICE configuration in the browser and used read-only state hooks plus a near-finish fixture. Both connections reported ICE `connected` and channel `open`. No public PeerJS signaling or NAT traversal was exercised.

| Check | Actual channel evidence |
| --- | --- |
| Room, grid and launch | Same round ID on both peers, opposite human x offsets at −2.225 m and +2.225 m, six matching initial bot slots and approximately 0.65 ms between the scheduled GO times after translating browser time origins. This measures schedule agreement. Frame-level visual timing is affected by rendering. |
| State, weather and appearance | Both peers showed Canyon/Dynamic and advanced through the race. Each received the other's saved paint value. A short two-renderer software sample showed 8.10–10.00 m absolute longitudinal bot difference at sampled times. Actual data-channel counters measured roughly 868 B/s host and 297 B/s guest in that interval, including gameplay messages and excluding protocol overhead. The render rate limited this sample, so the numbers are not a network capacity estimate. |
| End, restart and disconnect | The local near-finish fixture advanced each racer at different times. The guest table placed the guest second and recorded a finish time. The host table retained the guest in eighth at 12 m. A guest restart request left the round unchanged. Host Race Again established a new shared round ID. Host exit returned the guest to the lobby with «Your friend left the room.» |
| Coverage boundary | The actual session establishes working transport, synchronization and a results defect. Human impact, guest-to-bot damage and duplicate pickup credit have targeted fixtures. Continuous repeated impacts, pickup and damage behavior over device-to-device links, jitter and relay behavior remain for paired device tests. |

### PWA and storage coverage

All 27 precache entries exist. The precache includes the entry page and alias, ten CSS files, Three.js, game bundle, UI scripts and boot branding. The browser counted 1,432,190 cached response-body bytes (1.37 MiB including the root entry and its index alias), while the Node calculation reported 1.34 MB for the local asset listing. The difference includes how the listing accounts for the two HTML URLs. PeerJS is optional to offline gameplay and omitted from precache. Its JavaScript request can fail on a hard offline reload while the race runtime remains available.

Manifest paths and the real registration were checked under a loopback `/apexlane/` mount. The worker ignores non-GET requests, foreign origins and the listed source/test/script/git paths. It falls back to the cached entry on navigation failure. [Manifest](../../manifest.webmanifest), [worker](../../sw.js#L74), [PWA client](../../src/game/systems/pwa.js#L110).

The source stores profile, legacy records, per-car customization and preferences in browser-local storage. All browser writes in this audit used temporary profiles or contexts. Fixture releases altered only served response markers and the worker revision in memory. Origin-level storage eviction, private browsing behavior and quota differ by browser. The tested application failure path is listed in AUD-009.

**Hard-offline browser run.** Headless Chromium 160 cached v1 at `/apexlane/index.html`. The test then set the isolated context offline and cut off its own HTTP server before loading a fresh document. The worker supplied HTML, the browser reported `navigator.onLine === false`, a test localStorage value survived, PeerJS was absent, and Multiplayer was marked offline. The original runtime drove all five offline modes, including countdown, moving at positive speed through keyboard input, Pause, Resume, Restart, and return to menu. Free Run also used the natural End Run results action. The sample configurations below are representative coverage.

| Offline mode | Track / weather | Nitro / difficulty | HUD speed after input (km/h) |
| --- | --- | --- | ---: |
| Free Run | Horizon / Clear | Street / Rookie | 60 |
| Classic Race | Metro / Rain | Pro / Pro | 52 |
| Time Trial | Canyon / Sandstorm | Overdrive / Legend | 82 |
| Elimination | Alpine / Snowfall | Pro / Rookie | 52 |
| Drift Challenge | Horizon / Dynamic | Street / Legend | 80 |
| Free Run, additional weather checks | Metro / Fog, Canyon / Thunderstorm | Street / Rookie, Pro / Legend | 60 each |

**Two browser tabs.** With a renamed v2 cache, an installed tab served v1 scripts alongside v2 network HTML during the waiting state. The v2 worker was then applied in the menu tab while another tab's Free Run was paused. The paused tab's navigation epoch changed and its pause state disappeared as v2 took control. The browser also observed a visible update notice after resuming the race when the notice had appeared during pause. The fixture read application state and shortened its initial countdown so the same production pause/reload path could be exercised without timing dependence.

## Security, dependencies and licensing

| Area | Audit result |
| --- | --- |
| DOM rendering | Inspected `innerHTML` sites and their inputs. Lobby and standings names run through `escapeHtml` or are assigned via `textContent`. Profile display escapes string placeholders and normalizes numbers in the inspected paths. No DOM injection was established from that review. Continue to prefer text nodes for user strings. [Lobby](../../src/game/multiplayer/online.js#L16), [results](../../src/game/core/game-state.js#L316), [profile UI](../../src/game/ui/game-menu.js#L262). |
| Incoming data | Driver car/color, IDs, order, several booleans via coercion, and kinematic checks are present, while protocol size and rates remain unverified at the application boundary. Validate all fields before persisting state and keep decoder/transport bounds separate from gameplay validation. Whitelist profile/career keys and bound accepted profile file size. [Packets](../../src/game/multiplayer/online.js#L185), [world snapshots](../../src/game/multiplayer/online.js#L397), [profile normalization](../../src/game/systems/profile.js#L54), [import file input](../../src/game/ui/game-menu.js#L335). |
| Three.js | Runtime exposes revision **186**. The exact npm patch and build provenance could not be inferred from the revision string. GitHub's three advisory ranges for CVE-2022-0177 (before 0.137.0) and CVE-2020-28496 (before 0.125.0) do not include r186. [CVE-2022-0177](https://github.com/advisories/GHSA-7vvq-7r29-5vg3), [CVE-2020-28496](https://github.com/advisories/GHSA-fq6p-x6j3-cmmq). |
| PeerJS | Bundle metadata reports **1.5.4**. No published advisory affecting this client version surfaced from the vendor page and indexed searches on the audit date. The direct GitHub database package query could not be loaded. The public signaling service, its dependency tree and actual deployed configuration were outside scope. [PeerJS release](https://github.com/peers/peerjs/releases/tag/v1.5.4), [vendor advisories](https://github.com/peers/peerjs/security/advisories). |
| Licenses | Three.js and PeerJS upstream MIT files and Archivo upstream OFL were identified. The vendored bundles carry small license/version markers. The repository lacks standalone notices and a provenance manifest for these copies and the embedded font. Git-tracked branding has no corresponding provenance/license record. The project describes its audio as procedural, consistent with the Web Audio implementation. [Three.js MIT](https://github.com/mrdoob/three.js/blob/r186/LICENSE), [PeerJS MIT](https://github.com/peers/peerjs/blob/v1.5.4/LICENSE), [Archivo OFL](https://github.com/google/fonts/blob/main/ofl/archivo/OFL.txt). |
| Secrets | Tracked text scan for private-key blocks and common GitHub, AWS and Google API credential signatures returned no matches. Filename-history query for environment/private-key artifacts returned no matches. No claim about unrelated credential formats, remote secret storage or full history content. |

## Performance and resource baseline

Headless Chrome 158.0.8127.108 on Windows, AMD Ryzen 7 7445HS (12 logical cores), 1280×720 CSS viewport, DPR 1, and ANGLE Vulkan SwiftShader software rendering. The targeted fixture served the checked-in runtime with read-only counter hooks and timed the existing call to `updateBots`. Each preset used Horizon Highway, straight road, Classic Race, seven Legend rivals, Pro nitro, Clear weather, Apex GT, unlimited render cap, and equivalent acceleration input. Each preset had one approximately 4.3 s wall-clock sample. Starting cars and recent contacts can change the scene over that interval. Render-call and scene-resource counts are the final sample, while frame percentiles summarize observed draw-to-draw intervals.

| Preset / active tier | Frames | FPS | p50 / p95 / p99 frame ms | Draw calls / triangles | Geometries / textures | JS heap used (MiB) | AI function ms / calls |
| --- | ---: | ---: | --- | --- | --- | ---: | --- |
| Low | 19 | 5.11 | 200.3 / 387.2 / 387.2 | 430 / 64,862 | 449 / 17 | 13.98 | 13.8 / 223 |
| Medium | 18 | 4.26 | 240.5 / 293.4 / 293.4 | 597 / 116,014 | 469 / 19 | 18.14 | 8.0 / 207 |
| High | 14 | 3.27 | 303.4 / 361.0 / 361.0 | 674 / 129,176 | 457 / 20 | 17.90 | 8.7 / 168 |
| Auto / High | 14 | 3.38 | 290.1 / 381.6 / 381.6 | 590 / 109,788 | 403 / 19 | 17.08 | 8.6 / 168 |

- **Loading and AI.** The instrumented fresh loopback navigation reached DOMContentLoaded at 244.5 ms and `load` at 1,216.3 ms. AI time averaged approximately 0.039–0.062 ms per 120 Hz simulation step in these samples. The short Auto sample did not reach a lower tier. Its adaptation and hysteresis have separate regression coverage.
- **Audio resources.** The live context reached `running` with four persistent player engine oscillators, three pooled opponent voices and three looping noise sources. The Node audio suite independently checks single-context reuse, bounded initialization and transient SFX cooldown.
- **Lifecycle.** Four Time Trial start/finish/menu cycles used a controlled end-of-race distance fixture on Metro, Canyon, Alpine and Horizon, with three garage car/save operations per cycle. After GC the measured JS heap was 6.45, 6.56, 6.68 and 6.68 MiB. Renderer geometries were 86, 90, 103 and 99, while textures rose 11, 12, 15 and 16. Tracks and cars have different resource baselines. The separate time-of-day-only probe isolated the growing texture count in AUD-008. This short sample does not establish a broad heap leak.
- **Cache and bandwidth.** Browser CacheStorage held 27 entries and 1,432,190 response-body bytes. The simulated network baseline appears above under multiplayer. It has different coverage from a real data channel.
- **Interpretation.** These are very short software-rendered samples. With fewer than 20 frames, p95/p99 often coincide with the maximum. CPU-based rasterization, GC and software driver scheduling dominate these numbers. The existing mobile tests measured 12 Chromium frames over 1,518 ms, 86 WebKit frames over 1,500 ms on the final run (21 over 1,529 ms on the first), and 180 Firefox frames over 1,500 ms. Their environments differed, including Firefox's execution outside the shell sandbox. Treat those samples as smoke evidence. Compare physical GPU data only under matching settings and workload.

## UI and accessibility evidence

The existing Playwright suites exercise desktop fallback and seven compact mobile size pairs. A separate 568×320 Chromium run used landscape, DPR 1, reduced motion, emulated touch capability and browser pointer events.

| Screen or interaction | Observed |
| --- | --- |
| Main Menu and settings | Root layout stayed at 568×320. Tab reached header controls. Entering each detail view focused its heading, and Escape returned focus to the home trigger. Settings fit at 238 px scroll height in its default gameplay tab. |
| Race Setup and Multiplayer | Inner scroll areas were 231/303 px and 255/460 px respectively (visible/content height). The room itself fit the viewport. Opening it left focus on the background, and keyboard traversal remained behind it (AUD-010). |
| Garage and Studio | Garage fit at 223/223 px. Expanding the studio used the existing inner scroller at 255/421 px. Input save and car changes were used in lifecycle runs. |
| Driver Profile | Layout at 255/349 px used its inner scroller. Node regression checked achievements/export/import/migration. The browser import quota fixture exercised the actual FileReader and message path. |
| HUD and controls | All six controls were visible, each 47×44 CSS px in the compact run. A CDP touch press generated about 20.6 m/s in Free Run. Pause hid the touch controls; End Run opened Results. |
| Cinematics and lightning | The game resolved the effective cinematic value to Off with reduced motion. Lightning suppression was verified by the weather regression for reduced motion and the user toggle. Browser emulation cannot validate real flashes on all displays. |
| PWA notifications | Install was visible in a non-standalone menu. The version fixture produced a visible update notice in a safe menu. Native installation, standalone mode and OS notifications need physical-device verification. |

## Confirmed findings

Severity reflects visible failure and recovery cost. High items affect release/race integrity. Medium items have bounded but meaningful user impact. Low items affect test portability, distribution records or documentation.

### AUD-001 — An installed client can combine a new page with old runtime assets

**Severity** High. **Location** [sw.js:2](../../sw.js#L2), [sw.js:90](../../sw.js#L90), [sw.js:106](../../sw.js#L106), [scripts/build.mjs:1](../../scripts/build.mjs#L1).

**Phase 21B status** Remediated with verified release caches and revision-pinned assets. [Verification](PHASE-21B-REMEDIATION.md#aud-001--mixed-version-pwa-assets-high).

- **Repeat** Serve v1 under `/apexlane/`, wait for control, then serve different release markers in HTML and the game bundle. Reopen the app while the v2 worker is waiting, and repeat with worker bytes changed while `CACHE_VERSION` remains v1.
- **Expected** A navigation and its scripts/styles stay on the same revision until the user or all affected tabs can safely switch.
- **Actual and evidence** In the correctly bumped fixture, a new Chromium tab received v2 HTML and a v1 game bundle. In the same-key fixture a new tab received v2 HTML and a v2 bundle while the new worker was still waiting. Installation populated the cache currently serving v1.
- **Cause** Unversioned asset URLs, global cache lookup, independent navigation update, and a manually managed cache name. Installation populates the active cache when the revision is reused.
- **Remediation** Couple each release manifest to content hashes, make delivery and rollback atomic, pin each controlled client to one asset set, and preserve old sets until safe to remove.
- **Regression** Serve deliberately incompatible v1/v2 fixture pairs. Assert HTML/CSS/script markers agree before, during and after activation, including offline reload and failed precache.

### AUD-002 — Updating from another tab can discard a paused offline race

**Severity** High. **Location** [pwa.js:57](../../src/game/systems/pwa.js#L57), [pwa.js:64](../../src/game/systems/pwa.js#L64), [pwa.js:116](../../src/game/systems/pwa.js#L116), [input.js:122](../../src/game/controls/input.js#L122).

**Phase 21B status** Remediated with coordinated activation and deferred reload. [Verification](PHASE-21B-REMEDIATION.md#aud-002--updates-can-discard-a-paused-race-high).

- **Repeat** Open two controlled tabs on v1. Pause Free Run in one. Let v2 wait, then use Apply in the menu tab.
- **Expected** A paused race remains resumable, and the update is deferred until safe in each tab.
- **Actual and evidence** In Chromium, Apply in the menu tab caused a paused tab to navigate and lose the pause state. The banner also stayed visible after resuming in the other tab. In a deterministic handler fixture, racing kept the banner hidden and caused zero reloads. Paused exposed the banner and called reload once.
- **Cause** Race protection tracks three state strings locally and activation is shared across tabs. `SKIP_WAITING` has no cross-tab protection or deferred reload handshake.
- **Remediation** Use one predicate for in-progress races including pause, reevaluate on all transitions, and coordinate activation/reload with every controlled tab. Support deferral until the natural safe point.
- **Regression** Two real tabs in menu and race/paused states. Assert controller events leave current race and clock intact until the racing tab safely returns. Verify a fully safe session updates successfully.

### AUD-003 — Online results are frozen from each driver's local snapshot

**Severity** High. **Location** [game-state.js:236](../../src/game/core/game-state.js#L236), [game-state.js:280](../../src/game/core/game-state.js#L280), [game-state.js:316](../../src/game/core/game-state.js#L316), [online.js:445](../../src/game/multiplayer/online.js#L445).

**Phase 21B status** Remediated with host-authoritative final standings and round-based career accounting. [Verification](PHASE-21B-REMEDIATION.md#aud-003--online-peers-disagree-on-final-standings-high).

- **Repeat** In one round, finish driver A while B is still racing, then finish B. Compare the two result tables and career result records.
- **Expected** Both drivers see one round's final classification, or an explicit provisional result that is reconciled when the round ends.
- **Actual and evidence** In the real local data-channel race the host retained a guest row at 12 m in eighth place after the guest finished second. The near-finish fixture exercised the production finish path. In a separate two-context result fixture, after B completed in 53 s, A's table retained B at 2,850 m. Each view recorded its own result immediately.
- **Cause** No final-result packet or shared result lifecycle. Each peer sorts local/interpolated state and finalizes on its own finish.
- **Remediation** Define provisional and authoritative final results with a finish timeout/DNF path, and commit a deduplicated career record when classification settles.
- **Regression** A finishes, B finishes later, a bot finishes between them, and a participant disconnects during a separate run. Compare identical final ranks/time/DNF and exactly one local record per round.

### AUD-004 — Each remote human is treated as immovable during paired contact

**Severity** Medium. **Location** [physics.js:543](../../src/game/core/physics.js#L543), [physics.js:603](../../src/game/core/physics.js#L603).

**Phase 21C status** Remediated with one host-authoritative paired impulse. [Verification](PHASE-21C-REMEDIATION.md#aud-004--paired-human-collision-impulses-medium).

- **Repeat** Call the existing collision step in two independent contexts with a centered rear-end approach, 1,380 kg at 40 m/s and 2,450 kg at 20 m/s, four metres apart, identical time and zero lateral velocity.
- **Expected** The two responses agree with one mass-based impulse with coefficient 0.28, giving 5.6 m/s separation from a 20 m/s approach.
- **Actual and evidence** Local speeds became 14.4 and 45.6 m/s, giving 31.2 m/s separation. Each calculation used zero inverse mass for the other car. This is an isolated, latency-free paired physics fixture.
- **Cause** Each local solver applies a wall-like impulse against peer telemetry. Positional correction is also asymmetric for the front car in rear contact.
- **Remediation** Resolve a pair once with agreed mass, pose and contact timestamp. Apply reconciled impulses once with identity/sequence guards.
- **Regression** Step paired front/rear and side contacts at unequal masses both with zero RTT and with controlled latency. Check momentum, restitution, nonpenetration and bounded repeated impulses.

### AUD-005 — A guest's bot impact does not synchronize cosmetic damage

**Severity** Medium. **Location** [physics.js:543](../../src/game/core/physics.js#L543), [physics.js:623](../../src/game/core/physics.js#L623), [online.js:364](../../src/game/multiplayer/online.js#L364), [online.js:381](../../src/game/multiplayer/online.js#L381).

**Phase 21C status** Remediated with host-calculated directional bot damage and snapshot reconciliation. [Verification](PHASE-21C-REMEDIATION.md#aud-005--authoritative-bot-damage-medium).

- **Repeat** As guest, reach the rear of a host bot at meaningful closing speed. Compare the guest car and bot damage after contact, then compare a bot damaged by the host on both clients.
- **Expected** A sufficiently strong contact damages both cars and both clients render the same bot damage state.
- **Actual and evidence** The 40 versus 20 m/s guest contact fixture registered 19 guest damage and zero bot damage while emitting an impulse report. The host receiver changes bot velocities and impact timing only. World rows contain kinematics and finish state with no damage zones.
- **Cause** The guest solver uses zero bot inverse mass for the local damage argument. The host receives no verified damage calculation and snapshots have no bot damage fields.
- **Remediation** Compute bot zone damage once on the host for verified contacts and include bounded cosmetic state in snapshots.
- **Regression** Exercise front and side guest contacts, one benign scrape and one high impulse. Assert authoritative cooldown/zone totals and equality after guest reconciliation.

### AUD-006 — Ordinary steering can bank Drift Challenge points

**Severity** Medium. **Location** [physics.js:74](../../src/game/core/physics.js#L74), [physics.js:153](../../src/game/core/physics.js#L153), [README controls](../../README.md#L45).

**Phase 21C status** Remediated with intentional drift and measured-slip eligibility. [Verification](PHASE-21C-REMEDIATION.md#aud-006--ordinary-steering-bank-medium).

- **Repeat** In an isolated Winding Road Drift Challenge fixture, start at 36 m/s and hold gas and right for 140 ticks, then release right for 100 ticks. Leave all drift controls disengaged throughout.
- **Expected** Points represent a sustained drift as indicated by the game's drift state and the advertised drift control.
- **Actual and evidence** Drift bank first grew on tick 27 at 8° displayed angle, while the drift flag and button were false. The run banked 74 points after release.
- **Cause** The scoring predicate tests yaw, speed, angular velocity and edge proximity independently of drift/side-slip qualification.
- **Remediation** Define scoring eligibility explicitly based on intended drift state or genuine slip, and align it with the HUD and input affordance.
- **Regression** Standard steering generates no drift bank. Intentional keyboard, touch and analog drift clips still score and obey combo reset rules.

### AUD-007 — The 30 FPS preset halves weather time under a 60 Hz callback schedule

**Severity** Medium. **Location** [game-loop.js:101](../../src/game/core/game-loop.js#L101), [weather.js:169](../../src/game/world/weather.js#L169).

**Phase 21C status** Remediated with simulation-driven weather and host clock synchronization. [Verification](PHASE-21C-REMEDIATION.md#aud-007--fps-dependent-weather-clock-medium).

- **Repeat** Feed 600 evenly spaced 60 Hz callbacks into the production frame function and accumulate its weather delta under Unlimited, 60 and 30 FPS caps.
- **Expected** Elapsed weather time is the same across cap settings.
- **Actual and evidence** Unlimited and 60 each sent 600 weather updates totaling 10.00 s. The 30 FPS cap sent 300 updates totaling 5.00 s. In a separate 10 s fixed-step driving fixture, 30, 60 and 120 schedules produced the same 1,200 steps, 623.357 m and 88.334 m/s.
- **Cause** Weather advances inside the conditional render branch using the current callback delta while skipped draws discard their delta.
- **Remediation** Advance the weather clock independent of draws or accumulate elapsed time between weather steps. Keep particles and rendering free to use the active preset.
- **Regression** Assert identical timelines, weather blending and deterministic lightning scheduling for equal elapsed time across render caps and host/guest views.

### AUD-008 — Switching time of day or track leaks sky textures

**Severity** Medium. **Location** [environments.js:8](../../src/game/world/environments.js#L8), [renderer.js:120](../../src/game/core/renderer.js#L120), [game-menu.js:19](../../src/game/ui/game-menu.js#L19).

**Phase 21D status** Remediated. The active sky owns one map and the renderer stabilized across all four tracks. [Verification](PHASE-21D-REMEDIATION.md#aud-008--sky-texture-leak-medium).

- **Repeat** In one rendered menu, alternate Day, Night and Sunset, waiting a rendered frame between changes. Switch tracks separately.
- **Expected** Renderer texture count returns to a stable bound after equivalent cycles.
- **Actual and evidence** Chrome/SwiftShader reported 6 textures at baseline and 13 after eight selections, with 87 geometries throughout. The old sky texture is removed from the material reference without disposal.
- **Cause** Every environment application allocates a fresh canvas texture. Track selection also reapplies the environment.
- **Remediation** Dispose the replaced texture when owned by that material or cache a fixed set per environment, with explicit lifetime.
- **Regression** Execute ten full cycles with GPU/Three.js counters and assert a plateau. Repeat across all four tracks and confirm the sky renders after every switch.

### AUD-009 — Profile import reports success after persistent writes fail

**Severity** Medium. **Location** [profile.js:156](../../src/game/systems/profile.js#L156), [profile.js:359](../../src/game/systems/profile.js#L359), [game-menu.js:335](../../src/game/ui/game-menu.js#L335).

**Phase 21B status** Remediated with session-only feedback, export and retry. [Verification](PHASE-21B-REMEDIATION.md#aud-009--profile-import-reports-success-after-a-failed-write-medium).

- **Repeat** In disposable storage, make writes to the career and legacy record keys raise `QuotaExceededError`. Import a valid v1 file containing nine races started, then reload.
- **Expected** The app reports storage failure and clearly preserves the prior durable state or explicitly offers a session-only import.
- **Actual and evidence** Chrome displayed «Profile imported successfully.» and exported nine races started from memory. The key remained absent in the fresh test profile, and reload restored zero races. In a populated profile the same persistence failure leaves the earlier stored value.
- **Cause** Persistence has no result contract. Import updates memory before verifying either write.
- **Remediation** Return storage outcomes, keep a coherent primary record, and expose failed or session-only imports without implying persistence.
- **Regression** Check both failed primary and failed mirror writes, reload durability, existing record preservation and a normal successful round trip.

### AUD-010 — Keyboard focus escapes race overlays

**Severity** Medium. **Location** [index.html:345](../../index.html#L345), [index.html:370](../../index.html#L370), [index.html:379](../../index.html#L379), [game-menu.js:166](../../src/game/ui/game-menu.js#L166), [input.js:122](../../src/game/controls/input.js#L122).

**Phase 21D status** Remediated. The room, pause and results dialogs contain keyboard focus and restore it on exit. [Verification](PHASE-21D-REMEDIATION.md#aud-010--keyboard-focus-in-overlays-medium).

- **Repeat** Open the Multiplayer room using the keyboard and press Tab. Then pause a race with Escape and inspect the active element. Repeat at 568×320.
- **Expected** The newly open dialog receives focus, Tab stays within its controls, and closing restores the trigger or a logical successor.
- **Actual and evidence** At 568×320 the room retained focus on the background Multiplayer heading, and pause/results did not move focus into the sheet. In the desktop room, nine consecutive Tab presses targeted background track and weather buttons from Horizon through Dynamic.
- **Cause** The sheets have no modal role, focus transfer, background `inert`, or restoration. Detail-view navigation already implements focus movement for comparison. [Menu navigation](../../js/ui/menu-navigation.js#L18).
- **Remediation** Add semantic dialog behavior with an initial focused control, keyboard trap and focus restoration using the existing sheet layout.
- **Regression** Keyboard-only room, pause and results tests assert active element, cyclic Tab/Shift+Tab, Escape behavior and restoration.

### AUD-011 — Third-party notices are incomplete in the tracked distribution

**Severity** Low. **Location** [Three.js bundle header marker](../../libs/three.bundle.js#L4676), [PeerJS bundle metadata](../../libs/peerjs.min.js#L7), [embedded Archivo](../../css/fonts.css#L2).

**Phase 21D status** Remediated. The release includes verified artifact hashes and complete dependency notices. [Verification](PHASE-21D-REMEDIATION.md#aud-011--third-party-distribution-notices-low).

- **Repeat** Inventory the shipped text and font artifacts and compare them to upstream notice files.
- **Expected** The shipped distribution carries upstream license and copyright notices for the exact vendored components and font, with their origins documented.
- **Actual and evidence** Git has no license/notice file. Neither vendored JS includes the full upstream MIT notice, and the font stylesheet has no accompanying OFL text. The font's internal WOFF2 license metadata and original packaging were outside the inventory. Branding provenance also remains undocumented.
- **Cause** Prebuilt vendor assets and an embedded font were added without a tracked third-party notice inventory.
- **Remediation** Add verified vendor versions, origins, hashes and upstream notices to the distribution. Record branding ownership and permitted redistribution separately.
- **Regression** Build/release check verifies each listed vendor/font artifact has its required notice and matches its pinned hash. [Three.js MIT](https://github.com/mrdoob/three.js/blob/r186/LICENSE), [PeerJS MIT](https://github.com/peers/peerjs/blob/v1.5.4/LICENSE), [Archivo OFL](https://github.com/google/fonts/blob/main/ofl/archivo/OFL.txt).

### AUD-012 — Existing PWA browser regression writes to a machine-specific path

**Severity** Low. **Location** [tests/pwa-regression.mjs:141](../../tests/pwa-regression.mjs#L141).

**Phase 21B status** Remediated as a verification dependency. [Verification](PHASE-21B-REMEDIATION.md#aud-012--portable-browser-regression-low-verification-dependency).

- **Repeat** Enable the optional Playwright branch in a fresh environment and run the regression.
- **Expected** The test can run in isolated temporary storage and report all its assertions.
- **Actual and evidence** The unmodified script failed with EPERM opening an absolute screenshot destination outside the repository and audit profile. The temporary copy, with the screenshot taken in memory, passed its remaining checks.
- **Cause** The test hard-codes a former scratch directory.
- **Remediation** Make screenshot destination optional and use an isolated temp artifact path. Assert update readiness and activation explicitly.
- **Regression** Run in two clean workspaces with different profiles and no developer-specific output directory. Verify assertions complete and screenshots are confined to configured output.

### AUD-013 — Two online players can both receive one canister's reward

**Severity** Medium. **Location** [physics.js:470](../../src/game/core/physics.js#L470), [online.js:354](../../src/game/multiplayer/online.js#L354), [online.js:397](../../src/game/multiplayer/online.js#L397).

**Phase 21C status** Remediated with race-scoped ownership and one authoritative reward. [Verification](PHASE-21C-REMEDIATION.md#aud-013--duplicate-online-canister-rewards-medium).

- **Repeat** In a two-peer fixture with one shared canister at 100 m, enter the collection radius on the same tick. Put one car at 97 m and the other at 103 m in the same lane, both traveling at 20 m/s. Run each peer's production pickup step before delivering the guest's claim and the next host snapshot.
- **Expected** The race gives the canister to a single winner. Both peers agree on who received credit.
- **Actual and evidence** One guest claim reached the host. Both peers marked the same canister taken and each rose from 0.20 to 0.62 nitro and from 0 to 120 points. The host had already taken the item when the claim arrived, and its snapshot communicates only that the item is taken.
- **Cause** Local physics credits the reward before the authority makes a decision. The guest never receives an award/rejection event to reconcile its reward.
- **Remediation** Assign pickup identity per round and have the host award each identity once. Allow a provisional guest visual cue and reconcile it against the host's decision before granting durable score.
- **Regression** Two legitimate simultaneous contacts with latency and reordered snapshots produce exactly one nitro/score award. Exercise either client winning and confirm both stop displaying the canister.

## Remaining verification and architectural limits

- **Physical devices.** Test Android Chrome and iOS Safari on actual 568×320-class landscape surfaces, browser bars and safe areas, hardware rotation, gyro permissions and denial/recovery, hybrid touch override, audio start on gestures, installation UX and standalone updates. Test physical Xbox/PlayStation controllers and haptic stop on loss of focus. Use real screen readers to verify focus and announcements and check thunderstorm flashes under the OS accessibility setting.
- **Physical GPU and audio.** Collect GPU timings and memory on a named desktop GPU and mid-range phone. Check device temperature and sustained frame cadence over several complete runs. Listen for engine, wind, tires, spatial voices and weather transitions on speakers and headphones. Software-rendered numbers in this report cannot establish hardware playability.
- **External multiplayer.** Same-host WebRTC can exercise a real data channel but cannot establish NAT traversal, relay availability, signaling availability or network diversity. Verify two physical devices on distinct networks, split origins, Wi-Fi changes, temporary loss, long reconnects, realistic pickup races and bounded data handling. Run only authorized infrastructure and normal traffic.
- **Session trust and buffering.** Casual peers trust their own player position and cross-client clipping is approximate. Host authority applies to bot state during play. The authoritative shared finish protocol is missing. Ingress message limits and sender limits on all message types need explicit verification.
- **Performance and storage.** The main thread combines rAF, fixed-step updates, UI and audio control. The 100 ms delta cap discards wall time on very slow or suspended tabs. Browser-local records can be evicted or deleted by the browser and are origin-specific. Native quota limits, OS eviction, failed-install recovery on deployed hosting, and mixed-version behavior under cross-CDN cache skew need broader verification.
- **Source-level risk hypotheses.** Bot hit receive-side validation has no per-contact idempotency check, and collision stress outside the isolated fixtures remains open. The audit used normal traffic on its local relay and defensive schema inspection.

## Priorities for Phases 21B–21D

| Phase | Priority and scope | Acceptance evidence |
| --- | --- | --- |
| **21B — Release and race integrity** | First, isolate asset versions and make upgrades race-safe (AUD-001, AUD-002). Make multiplayer results authoritative and stable (AUD-003). Preserve profile data on failed writes (AUD-009). Restore the portable PWA test (AUD-012). | Local two-version and multi-tab upgrade tests, offline starts for all five modes, isolated profile failure/reload checks, and two-peer final classification tests. |
| **21C — Simulation and synchronization** | Resolve paired collisions and authoritative bot damage (AUD-004, AUD-005). Grant one pickup award (AUD-013). Verify contact deduplication and bounded network queues across varied RTT. Fix drift and weather timing (AUD-006, AUD-007). | Fixed-time fixtures for contact, pickups and drift, representative all-car regression, actual data-channel checks including latency, and cap-independent weather time. |
| **21D — Resource lifecycle, accessibility and distribution** | Fix sky resource lifetime (AUD-008), sheet keyboard behavior (AUD-010) and notices (AUD-011). Validate graphics thresholds, physical devices, controllers, PWA installation, screen readers and sustained hardware performance. | Repeat-cycle resource plateau, keyboard-only and device-based accessibility, release notice inventory, plus hardware/browser measurements with comparable scenarios. |
