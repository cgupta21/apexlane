# APEXLANE — Phase 21E.4 performance and resource stability

**Result** All three short preset samples and ten controlled lifecycle cycles completed on 14 December 2026 (Asia/Kolkata). Production release `d550b9e8c1a7876b73674b6abfbefc02` stayed byte-identical. The run found no reproducible performance defect or resource leak that warranted a production change.

## Configuration and method

One headless Chrome **158.0.8127.108** instance and one Node worker ran sequentially in an isolated profile. Chrome reported **WebGL 2.0** through **ANGLE Direct3D 11 on AMD Radeon 740M Graphics**. The Node launcher ran at BelowNormal priority. A loopback fixture served the existing release with a temporary probe appended to the copied bundle and the probe copy's integrity updated. The probe observed completed renderer calls. It kept the production renderer, presets, physics step, AI and audio paths.

The three preset samples ran in order on **Horizon / Straight, Day, Clear**, with the **Apex GT** in Classic Race against **seven Legend bots**. Each started with the same seed (107), straight throttle input, 900×520 CSS viewport and emulated device pixel ratio 1. The renderer applied the production preset's own drawing-buffer scale. The FPS limit was Unlimited for all three, matching the desktop default. Each race had a two-second warm-up after GO and an approximately four-second sample. FPS and frame times come from intervals between completed renderer submissions. These are headless Chromium measurements, and no display refresh rate, visual smoothness guarantee or GPU execution time was inferred.

## Short preset samples

| Preset | Drawing buffer | Frames / measured span | Avg FPS | Median frame | p95 frame | Mean draw calls | Mean triangles | End geometries / textures | End JS heap | Host CPU |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| Low | 675×390 | 634 / 3.998 s | 158.35 | 6.1 ms | 7.3 ms | 442 | 66,508 | 505 / 17 | 18.42 MiB | 35.3% |
| Medium | 810×468 | 630 / 4.006 s | 157.03 | 6.0 ms | 7.6 ms | 553 | 98,424 | 495 / 21 | 22.45 MiB | 36.6% |
| High | 900×520 | 651 / 4.012 s | 162.01 | 6.1 ms | 8.0 ms | 499 | 86,878 | 413 / 21 | 21.21 MiB | 40.0% |

Heap samples used Chromium DevTools `Runtime.getHeapUsage` without a forced collection during the preset measurements. Draw calls and triangles are per-frame means. Geometry and texture counts belong to each racing checkpoint and can reflect the draw workload seen during that run. A single short sample per preset does not establish a reliable FPS ranking. The earlier SwiftShader baseline remains separate. [Phase 21A audit](PHASE-21A-BASELINE-AUDIT.md)

## Ten resource lifecycle cycles

Every cycle used **Low at 30 FPS**. Each switched from Horizon / Day to Metro / Night, applied matte paint and a ducktail to the Apex GT, then started a race, paused, resumed, restarted, and returned to the menu. The fixture shortened the setup countdown while preserving the game's start and restart paths. The menu checkpoint restored Horizon / Day and factory customization and waited for audio to settle. Racing checkpoints were taken after restarting on Metro / Night.

| Checkpoint | Racing geometries / textures | Menu geometries / textures | Menu JS heap before / after GC |
| --- | --- | --- | --- |
| Before lifecycle | — | 87 / 9 | 17.35 / 8.54 MiB |
| 1 | 382 / 19 | 89 / 9 | 19.18 / 8.66 MiB |
| 2 | 382 / 19 | 89 / 9 | 20.58 / 8.75 MiB |
| 3 | 378 / 19 | 89 / 9 | 19.66 / 8.93 MiB |
| 4 | 381 / 19 | 89 / 9 | 17.66 / 9.06 MiB |
| 5 | 384 / 19 | 89 / 9 | 16.55 / 9.05 MiB |
| 6 | 377 / 19 | 89 / 9 | 18.80 / 8.95 MiB |
| 7 | 383 / 19 | 89 / 9 | 17.54 / 9.09 MiB |
| 8 | 379 / 19 | 89 / 9 | 17.72 / 9.01 MiB |
| 9 | 378 / 19 | 89 / 9 | 17.16 / 9.14 MiB |
| 10 | 380 / 19 | 89 / 9 | 17.79 / 9.04 MiB |

- Equivalent menu checkpoints had zero race actors, pickups and ramps. Geometry rose by two on the first cycle and stayed at 89. Textures held at nine, and shader programs held at 20. The active racing checkpoints held 19 textures and varied between 377 and 384 geometries without a rising sequence.
- The post-GC JS heap was about 0.50 MiB above the pre-cycle baseline at the final checkpoint. After the early increase, cycles 4–10 fluctuated between 8.95 and 9.14 MiB. The ten-cycle sample showed no continuing accumulation that isolated a leak. Forced collection was confined to the lifecycle checkpoints. These readings cover the JS heap and renderer counts, with native and GPU allocation sizes outside the measurement.
- DevTools WebAudio counts held at **one context, 38 nodes, seven oscillators and three buffer-source nodes** at baseline and every menu checkpoint. The game reused three opponent voices and ten loop sources. The engine gain returned to zero at each menu checkpoint, and the race loops quieted on pause and menu return. The browser closed the isolated audio context at the end of the run.
- The existing **six-texture** environment-switch plateau from Phase 21D supplies the AUD-008 evidence. This lifecycle check sampled different scene states and did not repeat the sky matrix. [Phase 21D resource verification](PHASE-21D-REMEDIATION.md#aud-008--sky-texture-leak-medium)

## Resource limits, remediation and deferred work

Five-second host CPU samples were **35%, 36%, 39%, 39%, 43%, 28%, and 29%**. The three-consecutive-sample 95% cutoff was never reached. The run completed within the requested 180-second budget. A temporary launcher text substitution affected the printed sample-duration field and left its hard-stop comparison at 400 seconds. The table reports the observed frame timestamp spans of approximately four seconds. The launcher settings were corrected without repeating the batch.

The browser, loopback server and temporary probe were closed or removed. No application fix, rebuild or prior phase rerun was needed. The original 30-minute gameplay soak, full 30-restart stress test, extended GPU benchmarks, concurrent browser runs and physical mobile thermal testing are **deferred** and require separate owner approval. These short samples establish neither sustained performance nor universal 60 FPS support.

Only this report was added to the workspace. Changes remain local, unstaged and uncommitted. Phase 21E.5 has not started.
