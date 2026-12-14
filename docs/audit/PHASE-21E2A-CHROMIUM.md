# APEXLANE — Phase 21E.2A Chromium release verification

**Result** Passed. On 14 December 2026 (Asia/Kolkata), the integrated release `d550b9e8c1a7876b73674b6abfbefc02` passed the Chromium mobile suite and a separate smoke check using the production files. Production build, asset inventory, Node regression and audit closure evidence were reused from [Phase 21E.1](PHASE-21E1-REGRESSION.md).

## Results

| Verification | Passed | Failed | Retried | Skipped | Blocked |
| --- | ---: | ---: | ---: | ---: | ---: |
| Existing Chromium mobile suite | 19 | 0 | 0 | 0 | 0 |
| Exact-release smoke | 1 | 0 | 0 | 0 | 0 |

The mobile suite verified desktop and compact mobile layout, seven landscape and portrait viewport pairs, the rotate fallback, fullscreen, menu and lobby presentation, HUD bounds, touch input and pointer cleanup, simulated gyro and hybrid steering, cinematic transitions, pause and results, and keyboard focus at 900×520 and 568×320. The sky texture case again held at six live textures on all four tracks. The suite signed its instrumented game bundle in the test fixture and verified the remaining production SRI declarations. It completed in about 100.4 seconds. [Chromium mobile regression](../../tests/mobile-regression.mjs)

The smoke served the untouched production bytes from a local `/apexlane/` origin. The release marker and service worker cache marker matched the requested revision. All **16** SRI-tagged script and stylesheet requests succeeded, and the worker installed all **36** release assets. Chrome recorded zero JavaScript or error-console messages and zero failed requests. The default desktop graphics settings appeared in a fresh profile. Low graphics, 30 FPS and Short cinematics persisted across reload after being selected through the UI. A Classic Race entered its intro and countdown, started successfully, paused and resumed, restarted into a new intro and countdown, and returned to the menu. [Production shell](../../index.html), [service worker](../../sw.js)

## Browser and resource configuration

- Headless Google Chrome **158.0.8127.108**, controlled through Playwright Chromium. Both runs reported **ANGLE Direct3D 11 on AMD Radeon 740M Graphics**.
- One browser instance at a time, one mobile-suite worker and fresh isolated contexts. The smoke launched after the suite browser closed. The Node launchers ran at BelowNormal priority, and the test harness closed its browsers and loopback servers on completion.
- An opt-in setting selected Low graphics and 30 FPS for compatible functional cases. The seven-viewport drawing-buffer case used its original defaults for its pixel-ratio assertions. The existing brief live-render case also kept its original defaults and checked for frames and draw calls. Production graphics settings were preserved.
- Five-second host CPU samples printed by the monitor ranged from **29% to 75%** in the suite and **41% to 54%** in the smoke. The watchdog sampled for three consecutive readings at or above 95% and enforced whole-run limits of 400 seconds for the suite and 90 seconds for the smoke. Neither run reached a stop condition.

## Changes and remaining verification

Both runs passed on the first attempt. The only code change was the opt-in graphics setting in the test fixture. Its assertions were preserved. The production build and Node regression results carry forward from Phase 21E.1.

Firefox, WebKit, Edge, physical-device and screen-reader checks, native WebRTC, deployed hosting and CDN checks, extended PWA updates, performance benchmarks and stress or soak tests remain outside this Chromium gate. The findings and closure status from Phase 21E.1 carry forward. Branding rights still require owner verification. Changes remain local, unstaged and uncommitted.
