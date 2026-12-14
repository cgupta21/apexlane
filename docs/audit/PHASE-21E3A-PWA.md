# APEXLANE — Phase 21E.3A final PWA integration verification

**Result** Passed on 14 December 2026 (Asia/Kolkata). The tested production revision was `d550b9e8c1a7876b73674b6abfbefc02`. Chromium upgraded it once to the isolated fixture revision `7e8b6568f045a01103399a3d0435d8da`.

| Check groups passed | Failed | Skipped | Blocked | Retried |
| ---: | ---: | ---: | ---: | ---: |
| 13 | 0 | 0 | 0 | 0 |

The deliberately missing asset produced the expected rejected installation. The passing check covers the rejection and continued usability of the prior release.

## Exact production release and offline modes

The fixture served the untouched production files under a loopback `/apexlane/` origin. In Chromium, the production and upgraded caches each contained 36 release assets plus one readiness marker. Both markers matched their revision. The test read all cached response bodies in the browser and verified their SHA-256 hashes against the corresponding release manifest. [Production shell](../../index.html), [service worker](../../sw.js)

Chromium reloaded the production release after the fixture closed its HTTP listener and a direct request to the origin failed. Each mode was started through its menu control and driven far enough for the HUD to register acceleration.

| Offline mode | Result |
| --- | --- |
| Free Run | Passed. Drove, opened pause, ended the run and recorded its career history row. |
| Classic Race | Passed. Started, drove, paused and returned to the menu. |
| Time Trial | Passed. Started, drove, paused and returned to the menu. |
| Elimination | Passed. Started, drove, paused and returned to the menu. |
| Drift Challenge | Passed. Started, drove, paused and returned to the menu. |

While offline, the multiplayer entry showed its disabled state and the host and join actions reported their offline guards. After the listener and connection returned, the entry re-enabled and the room UI reopened. This verifies availability and room UI recovery. Signaling and peer connections remain outside this gate.

## Controlled upgrade

- **Failed install** Chromium saw the candidate become redundant when its version-pinned CSS returned 404. The production controller, revision, page navigation and saved data stayed intact. The failed candidate left no release cache or waiting worker.
- **Active and paused races** The menu tab requested the update while a second tab was in Free Run. The waiting worker probed both the active and paused race states and stayed installed but waiting. Both tabs retained their navigation while the race paused and resumed.
- **Safe activation** Returning the race tab to the menu let the update activate. Each tab reloaded exactly once and reported matching HTML, CSS and JavaScript fixture markers and the new revision. The old release cache was removed, and an unrelated cache survived.
- **Offline reload after upgrade** The upgraded release loaded with the HTTP listener closed again. Low graphics, 30 FPS and the Off cinematic setting persisted. Career history retained the recorded Free Run, and the career start counter advanced from five to six for the additional Free Run used to test deferral. The browser recorded zero uncaught page errors.

## Browser, resources and scope

Google Chrome **158.0.8127.108** used **ANGLE Direct3D 11 on AMD Radeon 740M**. The run used one headless browser, one test worker and a fresh context. It added a second tab for update coordination, then closed it before the last offline reload. The Node launcher ran at BelowNormal priority. Low graphics and 30 FPS were selected through the production UI.

Five-second host CPU samples were **40%, 24%, 20%, 20%, 20%, 33% and 20%**. The watchdog enforced a 150-second deadline and a stop condition of three consecutive samples at or above 95%. Neither limit was reached. The browser, loopback server and temporary fixture files were cleaned up.

This phase added an opt-in PWA integration run that reuses the existing release fixture and worker-install observer. Only the temporary candidate was built. Production build, Node and browser compatibility evidence carries forward from earlier phases. The earlier PWA matrix covers the skewed and interrupted install variants. Deployed CDN behavior, physical-device offline installation and storage eviction, and external multiplayer remain outside this local test. [PWA regression](../../tests/pwa-regression.mjs), [integration checks](../../tests/helpers/pwa-final-integration.mjs), [release fixture](../../tests/helpers/release-fixture.mjs), [Phase 21B](PHASE-21B-REMEDIATION.md), [Phase 21E.1](PHASE-21E1-REGRESSION.md)

Changes remain local, unstaged and uncommitted. Phase 21E.3B has not started.
