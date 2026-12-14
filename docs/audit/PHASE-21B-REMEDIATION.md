# APEXLANE Phase 21B — Release and race integrity remediation

The [Phase 21A audit](PHASE-21A-BASELINE-AUDIT.md) remains the record of the original defects. Phase 21B addresses AUD-001, AUD-002, AUD-003 and AUD-009. The audit's machine-specific screenshot path (AUD-012) was removed to make the requested verification portable.

## AUD-001 — Mixed-version PWA assets (High)

- **Root cause** The worker used network-first HTML, shared cache-first asset lookup, and a manually managed cache name. A new install could also overwrite the active cache when the version string stayed the same.
- **Change** The build hashes the production shell, worker logic and all 27 release resources. Generated HTML pins its resources to the release and includes byte integrity for the scripts and styles. The worker verifies the manifest against fetched bytes before putting a readiness marker in its scoped cache. Controlled navigation serves the active cache's own shell. A pinned request may use an older retained cache, so an already loaded document keeps its matching resources. Obsolete scoped caches are removed after live app tabs report the active revision. The 21A global cache is retained for the one-time legacy handoff.
- **Before and after** The audit saw v2 HTML with a v1 bundle and same-key replacement during a waiting install. The new A/B regression verifies matching HTML, CSS and JS on a real Chromium, Firefox and WebKit worker. Candidates with a 404, mismatched CSS bytes or an interrupted asset response become redundant. A remains usable, and B serves its own shell and resources on offline reload after activation. A separate Chromium run used the Phase 21A shell, worker and bundle. A missing B asset left the original shell playable after reopening. A complete B activated after both legacy tabs closed.
- **Coverage** The Node PWA regression verifies real asset bytes against the manifest, readiness and safe eviction. Its browser branch builds A and B independently, serves both under `/apexlane/`, and checks installation, failed candidates, reopening while B waits, activation and offline reload.
- **Changed files** [Build script](../../scripts/build.mjs), [line-ending attributes](../../.gitattributes), [app shell](../../index.html), [worker](../../sw.js), [PWA regression](../../tests/pwa-regression.mjs), [release fixture](../../tests/helpers/release-fixture.mjs).
- **Status and remaining limits** Remediated for generated releases. A browser controls the amount and lifetime of its CacheStorage. A first visit during a skewed publication can fail integrity checks until the host serves matching bytes. Deployment and GitHub Pages CDN behavior remain for the release gate.

## AUD-002 — Updates can discard a paused race (High)

- **Root cause** The page checked three state strings before reloading and any menu tab could tell the waiting worker to take over. A paused race and cross-tab state were omitted.
- **Change** A waiting worker probes the current app windows on each activation attempt. A protected, unknown or newly opened tab defers the attempt. A closed tab disappears from the next check. Simultaneous requests share the same activation attempt. Each page also checks its own state on controller change and defers a single reload if necessary. The protection includes introduction, countdown, active and paused races, online sessions, finish presentation, and failed career writes. A page already reloading declines new starts.
- **Before and after** Applying an update from an idle tab previously navigated a second tab out of its paused Free Run. In the browser fixture, two menu tabs request B, one closes, and a second tab's paused and resumed race keeps the same navigation epoch. Once the race returns to the menu, both surviving tabs move to B. In the live Chrome–Edge test, applying an update in a second Chrome tab left the linked Chrome race active on A through its finish and the next synchronized restart. B loaded after the host left the second race.
- **Coverage** Worker fault fixtures, page-level state and repeated-controller-event assertions, real multi-tab PWA regression, and an actual multiplayer session with another app tab in the host's profile.
- **Changed files** [Worker](../../sw.js), [PWA client](../../src/game/systems/pwa.js), [app shell](../../index.html), [race lifecycle](../../src/game/core/game-state.js), [online lifecycle](../../src/game/multiplayer/online.js), [PWA regression](../../tests/pwa-regression.mjs), [online browser regression](../../tests/online-browser-regression.mjs).
- **Status and remaining limits** Remediated in the tested browsers. An unresponsive tab conservatively delays activation. Older tabs that cannot answer the new probe can be closed when their races are finished, after which native service worker activation proceeds.

## AUD-003 — Online peers disagree on final standings (High)

- **Root cause** Each peer built and recorded a final table at its own crossing from live or interpolated positions. There was no final packet or shared finish lifecycle.
- **Change** The host classifies the round after all finishes arrive or after a 45-second grace period following the first finish. Results use stable driver and bot IDs, one-based positions and either a shared-clock elapsed time or a DNF status. Finish time and stable ID break ties. The guest reports its crossing and waits for the host. A result must match the current round, contain the complete unique roster in deterministic order, and pass timestamp and status validation. A committed result is immutable. The profile keys accounting to the authoritative round ID. Without a result, a disconnection leaves no official completion.
- **Before and after** The original live host table kept the guest eighth at 12 m after the guest finished second. In the repeated Chrome–Edge native data-channel fixture, both tables and packets agreed on host first at 18.032 s, guest second at 18.152 s, then six bots tied at 18.269 s in stable ID order. Each browser had one career row with the same round ID and its authoritative local position. The host started a new shared round. The guest then finished, the host left before classification, and the guest's career history stayed at one row.
- **Coverage** The Node multiplayer regression covers provisional waits, ordering, ties, stale and duplicate packets, malformed rows, timeout/DNF, disconnect and synchronized restart. The statistics regression verifies round-based accounting. The Chromium-family browser regression drives the shipped PeerJS client and a real RTCDataChannel with a local SDP/ICE relay. The test places cars near the finish to exercise the normal crossing path.
- **Changed files** [Online protocol](../../src/game/multiplayer/online.js), [frame loop](../../src/game/core/game-loop.js), [race presentation](../../src/game/core/game-state.js), [career accounting](../../src/game/systems/profile.js), [history UI](../../src/game/ui/game-menu.js), [multiplayer regression](../../tests/multiplayer-regression.mjs), [statistics regression](../../tests/statistics-regression.mjs), [online browser regression](../../tests/online-browser-regression.mjs).
- **Status and remaining limits** Remediated for the updated protocol. Authority stays with the participating host. The guest crossing still relies on a bounded report from that peer. The verification used local signaling and independent Chrome and Edge profiles. NAT, relays and public signaling remain outside this result.

## AUD-009 — Profile import reports success after a failed write (Medium)

- **Root cause** The profile store swallowed both write errors. Import updated memory and returned success anyway. Legacy record reads could also override records the current session had calculated.
- **Change** The career profile holds the active records, history and achievements. Existing bests are migrated from the legacy key once. The primary save returns an outcome and compares the last observed serialized profile before overwriting a changed disk snapshot. A valid import may continue in memory after a failed save, with a session-only message and existing export plus Retry Save actions. Retry serializes the current snapshot. It does not replay a race or award achievements again.
- **Before and after** The audit's nine-start JSON displayed a saved-success message with quota errors and lost the imported values on reload. In Chromium, the same input displayed «Profile imported for this session», left the prior durable value intact, and exported nine starts. After restoring writes, Retry Save persisted nine starts across reload. The deterministic test also verifies that a better in-session time survives failing writes, the primary commit succeeds with the legacy key still blocked, repeated saves keep a single history row, and a competing stored snapshot stays intact.
- **Coverage** Quota and unavailable-storage fixtures, preservation of the prior snapshot, in-memory record changes, retry/deduplication, a stale writer, and browser verification through the actual import/export controls.
- **Changed files** [Profile store](../../src/game/systems/profile.js), [race records](../../src/game/core/game-state.js), [profile UI](../../src/game/ui/game-menu.js), [profile controls](../../index.html), [statistics regression](../../tests/statistics-regression.mjs), [browser storage regression](../../tests/pwa-regression.mjs).
- **Status and remaining limits** Remediated. Progress kept in memory needs a successful retry or an export before closing the page. Competing tabs are detected on ordinary writes, without a transactional cross-tab merge. The export preserves the current session for recovery.

## AUD-012 — Portable browser regression (Low, verification dependency)

- **Root cause** The original regression wrote a screenshot to an absolute developer scratch directory.
- **Change and coverage** The Chromium regression takes the screenshot in memory and proceeds to explicit upgrade and race checks. There is no workspace screenshot output.
- **Status** Remediated locally as permitted by the Phase 21B brief.
- **Changed file** [PWA regression](../../tests/pwa-regression.mjs).

## Verification

| Check | Result |
| --- | --- |
| Production build | Passed. Repeated builds produced revision `a86dd67fc1028875e69f9791ff826202` and byte-identical generated output. |
| Affected Node regression suites | Six passed. PWA, multiplayer (12 cases), world synchronization, statistics, cinematic and race modes. |
| Focused browser PWA regressions | Chromium, Firefox and WebKit passed two-release upgrade, failed and interrupted installation, paused-race coordination and offline reload. |
| Chromium legacy upgrade and profile UI | Both passed. The 21A shell stayed playable after the failed install. The browser import showed the quota failure and retained data for export or retry. |
| Chrome–Edge live WebRTC | Passed. Two independently launched browsers produced matching results, recorded one outcome per driver, synchronized restart and abandoned an unclassified round on host exit. The update remained queued while the Chrome room was active. |
| Chromium mobile smoke | Two selected existing cases passed, covering the portrait fallback and narrow desktop layout. The test harness signs its instrumented bundle so its input and layout checks can load with release integrity enabled. |
| Workspace checks | `git diff --check` passed. The index remained unstaged. `src/game/core/physics.js`, stylesheets, palette and typography were preserved. |

Generated output intentionally changed in three files.

| File | SHA-256 |
| --- | --- |
| [index.html](../../index.html) | `B7C7043B15DE99493D620A17F6F3CF25CE00E84C3C5E05CE24948D8F4637923F` |
| [sw.js](../../sw.js) | `16EE67994769A5C8B0004B646C5EAB85AACF98A2CB78CD5E586741FF20E7D45E` |
| [js/game.bundle.js](../../js/game.bundle.js) | `3505CA9DCC08BEE2051328DF1A5FBDB600DBE55F007AD0D1079A1E7CE8A54AC6` |

The test browser runner and browser binaries are external temporary tooling. The Chrome–Edge run required launching the two fresh test profiles outside the shell sandbox after sandboxed Edge attempts stalled or closed. One Chromium PWA attempt missed an install-state event. The final fixture observes pending workers and retries the check if no candidate appeared. All browser writes were confined to isolated test profiles. The audit, fixture files and code changes have been left local and unstaged. Phase 21C and the Phase 21E full matrix and performance soak remain separate.
