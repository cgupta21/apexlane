# APEXLANE — Phase 21E.2C WebKit release verification

**Result** Passed on 14 December 2026 (Asia/Kolkata). Production release `d550b9e8c1a7876b73674b6abfbefc02` passed the WebKit mobile suite and the exact-release smoke. Prior build, Node, Chromium and Firefox results carry forward. [Phase 21E.1](PHASE-21E1-REGRESSION.md), [Chromium](PHASE-21E2A-CHROMIUM.md), [Firefox](PHASE-21E2B-FIREFOX.md)

## Results

| Verification | Passed | Application failures | Environment failures or blocks | Retried | Skipped |
| --- | ---: | ---: | ---: | ---: | ---: |
| WebKit mobile suite | 18 | 0 | 0 | 0 | 1 |
| Exact-release smoke | 1 | 0 | 0 | 0 | 0 |

The mobile suite completed in **102.2 seconds**. It covered desktop and compact mobile layouts, seven landscape and portrait viewport pairs, touch and pointer cleanup, simulated gyro and hybrid steering, menu navigation, keyboard focus in the dialogs, race initialization and cinematics, pause and results, and HUD visibility. The previously timing-sensitive pointer case reached racing and completed all pointer cleanup and rotation assertions in **9.1 seconds** on its first run. The sky test held at **six live textures** during ten measured environment cycles across all four tracks. [Mobile regression](../../tests/mobile-regression.mjs), [Phase 21A baseline](PHASE-21A-BASELINE-AUDIT.md)

The single skip was **“Chromium fullscreen API enters from Play and exits via the menu control.”** Its existing engine guard limits the native API assertion to Chromium. The fullscreen refusal and prefixed-fullscreen fixtures passed on WebKit.

The smoke served the untouched production files under an isolated loopback `/apexlane/` origin. WebKit initialized the application, registered and activated the service worker, and reported the requested revision in both the HTML and the worker cache marker. All **16** integrity-tagged script and stylesheet requests succeeded, and the worker installed all **36** release assets. The browser recorded **zero JavaScript or error-console messages** and **zero failed requests**. Low graphics, 30 FPS and Short cinematics persisted after reload. A Classic Race entered its intro and countdown, started, paused, resumed, restarted through a new intro and countdown, and returned to the menu. [Production shell](../../index.html), [service worker](../../sw.js)

## Browser and resource configuration

- Playwright WebKit **27.2**, browser revision **2405**, in Windows headless mode. Rendering used **WebGL2**. Both the sky test and the exact-release smoke reported the renderer string `Apple GPU`. That string did not identify the actual host GPU, driver or whether hardware acceleration was active. No software rendering override was set.
- One WebKit browser instance at a time, one test worker, isolated contexts or profiles, and BelowNormal priority for the Node launchers. Low graphics and 30 FPS were used for compatible functional checks. The drawing-buffer assertions and the existing brief live-render check kept their original graphics settings.
- Five-second host CPU samples ranged from **12% to 43%** during the suite and **24% to 38%** during the smoke. The watchdog would stop the test process tree after three consecutive readings at or above 95%. The suite and smoke had whole-run limits of 400 and 90 seconds. Neither run reached a stop condition.
- The browsers and loopback servers closed, and the temporary smoke script and output files were removed. The production files remained byte-identical to Phase 21E.1. The only workspace change for this phase is this report.

## Remaining verification

This gate verifies Playwright WebKit on Windows and emulated layouts. Physical iPhone Safari certification, native sensors and controllers, screen readers, deployed hosting, native WebRTC, extended PWA updates and sustained performance remain outside this gate. Changes remain local, unstaged and uncommitted. Phase 21E.3 has not started.
