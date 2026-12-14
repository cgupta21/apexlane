# APEXLANE — Phase 21E.2B Firefox release verification

**Result** Passed on 14 December 2026 (Asia/Kolkata). The integrated release `d550b9e8c1a7876b73674b6abfbefc02` passed **18 applicable Firefox mobile cases** across the full run and targeted retest, plus **one exact-release smoke**. The suite skipped its Chromium-only native fullscreen case. [Phase 21E.1](PHASE-21E1-REGRESSION.md) and [Phase 21E.2A](PHASE-21E2A-CHROMIUM.md) supply the build, Node and Chromium evidence.

## Attempts and results

| Attempt | Passed | Failed during app checks | Skipped | Blocked before app checks | Host CPU samples |
| --- | ---: | ---: | ---: | ---: | --- |
| Suite inside the shell sandbox | 0 | 0 | 1 | 18 | Run ended before the first five-second sample |
| Suite outside the shell sandbox using the binary in the package sandbox | 0 | 0 | 1 | 18 | Run ended before the first five-second sample |
| Suite using the temporary Firefox copy and an isolated profile | 17 | 1 | 1 | 0 | 22–59% |
| Compact dialog diagnostic run | 0 | 1 | 0 | 0 | 31–50% |
| Compact dialog retest after the fixture fix | 1 | 0 | 0 | 0 | 37–55% |
| Exact-release smoke in a fresh profile | 1 | 0 | 0 | 0 | 36–61% |

The runner emitted 18 failures for each of the first two attempts because all applicable tests lost their browser before reaching the application. The first Firefox process closed during test-context setup after a Windows registry-access error. The second process, launched outside the shell sandbox directly from the package sandbox, exited with Windows status `0xc0000022`. Copying the existing Playwright Firefox build into a dedicated Windows temporary directory restored launch. The full applicable run completed in about **129.2 seconds**.

The compact case reproduced one timeout. Focus stayed on the HUD Pause button, the race was still running, and the pause sheet had never opened. The compact fixture had entered native fullscreen during race setup, where Firefox uses Escape to exit fullscreen. The fixture now uses the existing fullscreen control to exit before testing Escape. The original focus, keyboard wrap, input suppression and restoration assertions all passed on the focused rerun. The application and the production release were unchanged.

The suite explicitly skips **“Chromium fullscreen API enters from Play and exits via the menu control”** when the selected engine is Firefox. The fullscreen refusal and prefixed-fullscreen fixtures both passed in Firefox. [Mobile regression](../../tests/mobile-regression.mjs)

## Coverage

The mobile suite covered responsive layouts, seven landscape and portrait viewport pairs, touch and pointer cleanup, simulated gyro and hybrid steering, race initialization and cinematic transitions, HUD and menu presentation, pause and results, and desktop and compact dialog focus. The sky test held at **six live textures** over ten measured cycles on each of four tracks.

The smoke served the untouched production assets under a loopback `/apexlane/` origin. Firefox initialized the game, registered and activated the service worker, and reported the requested revision in both the HTML and the worker cache marker. All **16** integrity-tagged script and stylesheet responses succeeded and all **36** release assets were cached. The browser recorded **zero JavaScript or error-console messages** and **zero failed requests**. Low graphics, 30 FPS and Short cinematics persisted across reload. A Classic Race started, paused, resumed, restarted through a new intro and countdown, and returned to the menu.

## Browser and resource configuration

- Playwright Firefox **162.0 Nightly**, browser revision **1586**. The sky test and exact-release smoke both reported `ANGLE (AMD, Radeon R9 200 Series Direct3D11 vs_5_0 ps_5_0), or similar`, the renderer string exposed by Firefox.
- One headless Firefox instance at a time, one test worker, fresh isolated profiles or contexts, and BelowNormal priority for the Node launchers. Low graphics and 30 FPS were used for compatible checks. The viewport drawing-buffer assertions and the short live-render check kept their original graphics configuration.
- The watchdog sampled host CPU every five seconds and would stop the test process tree after three readings at or above 95%. The full suite had a 400-second limit. Focused runs and the smoke had 90-second limits. Neither condition was reached. Browsers and loopback servers closed, and the temporary Firefox binary copy was removed.

## Remaining verification

The evidence covers the tested headless Firefox build and emulated devices. Physical devices and native sensors, WebKit and Edge, deployed hosting behavior, native WebRTC, extended PWA upgrades, benchmarks and soaks remain outside this gate. The only code change was in the test fixture. The production build, Node suites and Chromium tests carry forward from their prior gates. All changes remain local, unstaged and uncommitted.
