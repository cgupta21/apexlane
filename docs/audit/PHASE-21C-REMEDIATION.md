# APEXLANE — Phase 21C remediation

All five assigned findings are remediated. The [Phase 21A audit](PHASE-21A-BASELINE-AUDIT.md) retains the original reproductions and measurements. The [Phase 21B report](PHASE-21B-REMEDIATION.md) records the earlier release and career fixes.

## AUD-004 — Paired human collision impulses (Medium)

- **Original reproduction and cause** A 1,380 kg car at 40 m/s rear-ended a 2,450 kg car at 20 m/s, centered four metres apart. Each peer gave the other car zero inverse mass. The cars exited at 14.4 and 45.6 m/s, a 31.2 m/s separation speed where restitution 0.28 calls for 5.6 m/s.
- **Remediation** The host matches an accepted guest pose with recent race-time samples, resolves one mass-weighted impulse, and applies its side immediately. The guest acknowledges sequenced effects carried in world snapshots. Pair identities persist through continuous overlap and reset with the round. Position correction is capped at 1.35 m per contact and per received guest batch. The effect carries spin, lift and roll. The car continues to process local steering and suspension between messages.
- **Simulated transport** The rear-impact fixture produced 23.62402 and 29.22402 m/s at 0, 100, 250 and 500 ms simulated RTT, including jitter up to 45 ms and dropped world snapshots. Separation was 5.6 m/s and longitudinal momentum remained 104,200 kg·m/s. Side impacts, sustained overlap, simultaneous contacts and bounded retransmission passed.
- **Native Chrome–Edge** The same mass and speed fixture measured 23.6240208877 and 29.2240208877 m/s through the production data-channel handlers.
- **Status and limits** Remediated. Contact times are estimated from bounded pose histories. Long gaps can leave too little telemetry to resolve a guest contact. The participating host is the authority.
- **Changed files** [Interaction solver](../../src/game/multiplayer/interactions.js), [physics](../../src/game/core/physics.js), [online protocol](../../src/game/multiplayer/online.js), [multiplayer regression](../../tests/multiplayer-regression.mjs), [browser regression](../../tests/online-browser-regression.mjs).

## AUD-005 — Authoritative bot damage (Medium)

- **Original reproduction and cause** The audit's 40 versus 20 m/s guest rear impact produced 19 guest damage and zero bot damage. The guest sent an impulse to the host, which applied velocity but did not compute directional damage. World snapshots carried no bot damage.
- **Remediation** The host calculates directional damage from accepted contacts and applies the existing damage thresholds and cooldowns. Each bot snapshot carries four integer zone values between 0 and 100. The guest applies those values through the existing cosmetic update for lights, spoilers and body overlays. Round initialization clears the damage on both peers.
- **Simulated transport** Host and guest impacts, simultaneous contacts, directional zones, repeated snapshots, cosmetic update callbacks, restart and a low-severity scrape passed. The scrape produced zero bot damage.
- **Native Chrome–Edge** A distinct severe rear-impact fixture approached at 60 m/s against a bot at 10 m/s. Both browsers recorded rear-zone damage of 42, with the other zones clear. The synchronized restart cleared the damage.
- **Status and limits** Remediated. The browser fixture checks synchronized damage state. The cosmetic update callbacks and damage behavior are covered by Node regressions. A sustained visual inspection of all parts and customizations remains outside this phase.
- **Changed files** [Damage application and snapshot reconciliation](../../src/game/multiplayer/interactions.js), [online protocol](../../src/game/multiplayer/online.js), [multiplayer regression](../../tests/multiplayer-regression.mjs), [damage regression](../../tests/damage-regression.mjs), [browser regression](../../tests/online-browser-regression.mjs).

## AUD-006 — Ordinary steering bank (Medium)

- **Original reproduction and cause** Winding Road Drift Challenge started at 36 m/s, with gas and right held for 140 ticks and right released for 100 ticks. With the drift controls disengaged, yaw and angular velocity met the old scoring rules and the car banked 74 points.
- **Remediation** Scoring now requires the intentional drift state, speed above 18 m/s and at least 0.075 rad of measured body-to-travel slip. The existing edge and stability checks still apply. The fixed step evaluates eligibility after contact, so significant impacts, spins and airborne movement cancel the combo. The HUD uses the same eligibility state.
- **Regression** The original 140/100-tick sequence banked 0 points. Keyboard, touch and standard gamepad input paths still score on qualifying drifts. Clean-exit banking, combo accumulation and the three cancellation cases passed.
- **Status and limits** Remediated. Controller input was exercised with software fixtures. Physical controllers and touch hardware were outside this phase.
- **Changed files** [Scoring](../../src/game/core/physics.js), [fixed step](../../src/game/core/game-loop.js), [race reset](../../src/game/core/game-state.js), [HUD](../../src/game/ui/hud.js), [race modes regression](../../tests/race-modes-regression.mjs).

## AUD-007 — FPS-dependent weather clock (Medium)

- **Original reproduction and cause** At 60 Hz, 600 callbacks delivered 10.00 s of weather under Unlimited and 60 FPS, and 5.00 s under 30 FPS. The render gate discarded the weather delta on skipped draws.
- **Remediation** Weather advances with active fixed simulation time. Rendering updates particles and visual effects at the configured cap. The host publishes its weather clock and seeded transition state. A lightning event sequence prevents duplicate thunder on the guest. Offline pause freezes the weather clock, and the accessibility setting still suppresses flashes.
- **Regression** The historical 60 Hz reproduction advanced 10.00 s at all three caps. All nine combinations of 30, 60 and 120 Hz callbacks with 30 FPS, 60 FPS and Unlimited rendering produced equivalent clocks, transition states and event schedules. The 110-second seeded Dynamic fixture produced two thunder events and the 65-second storm produced five at every setting. Pause, accessibility and repeated or reordered snapshots passed.
- **Status and limits** Remediated. Clock equivalence and accessibility are verified by deterministic fixtures. A full browser weather matrix and physical accessibility checks remain outside this phase.
- **Changed files** [Fixed step and render loop](../../src/game/core/game-loop.js), [weather](../../src/game/world/weather.js), [online protocol](../../src/game/multiplayer/online.js), [weather regression](../../tests/weather-regression.mjs), [world synchronization regression](../../tests/world-sync-regression.mjs).

## AUD-013 — Duplicate online canister rewards (Medium)

- **Original reproduction and cause** On the same tick two cars at 97 and 103 m approached the canister at 100 m. Both were in the same lane at 20 m/s. Each immediately applied 0.42 nitro and 120 points, going from 0.20 to 0.62 nitro. The host snapshot reported only that the canister had been taken.
- **Remediation** Each canister has a race-scoped slot. The host checks the accepted position, speed, height and clock-aligned time, then collects eligible samples for 340 ms. The earlier valid sample wins and the host wins ties within one 60 Hz tick. A pending claim hides the item immediately. The host publishes the owner and only the winning peer receives credit.
- **Simulated transport** Both possible winners, duplicate telemetry, reordered snapshots, restart and race-session isolation passed. In each two-driver fixture the total reward was one 0.42 nitro grant and 120 points.
- **Native Chrome–Edge** Both browsers reported owner 1, the host. The host moved from 0.20 to 0.62 nitro and received 120 points. The guest received zero reward. Restart cleared the shared ownership.
- **Status and limits** Remediated. A valid sample arriving after the 340 ms decision window cannot change the award. Offline collection still uses immediate local credit.
- **Changed files** [Pickup allocation](../../src/game/multiplayer/interactions.js), [pickup detection](../../src/game/core/physics.js), [actor initialization](../../src/game/vehicles/actors.js), [online protocol](../../src/game/multiplayer/online.js), [multiplayer regression](../../tests/multiplayer-regression.mjs), [browser regression](../../tests/online-browser-regression.mjs).

## Protocol safeguards

The updated peers negotiate protocol version 2. Race pose and world payloads use exact fields, bounded finite values, fixed actor and pickup ranges, round IDs, increasing sequences and separate receive-rate budgets. Guest poses must be recent and plausible between samples before they can resolve a contact or claim a pickup. A fixed history, one slot per pickup, one latch per possible pair and a maximum of 12 unacknowledged effects bound the retained state. The existing 64 KiB WebRTC send-buffer guard still suppresses telemetry while the buffer is occupied. The host repeats pending impacts in later snapshots until the guest acknowledges them. Protection is limited to peer-hosted validation. The host still relies on telemetry supplied by the guest.

## Verification

| Check | Result |
| --- | --- |
| Production build | Two builds assembled 25 sources into release `d3be8b54918025f647379fe086ecd04e`, with byte-identical HTML, bundle and worker. |
| Node regressions | Physics, multiplayer (24 cases), world synchronization, damage, race modes, weather, statistics, gamepad, cinematic, Neon Velocity and PWA passed. The PWA verifier checked all 27 release assets. |
| Simulated transport | The contact fixture ran at 0, 100, 250 and 500 ms RTT with jitter and dropped snapshots. The independent world-sync suite also exercised 15% loss at 250 ms. |
| Native Chrome–Edge WebRTC | Separate browser profiles used the existing loopback SDP/ICE signaling fixture and a real `RTCDataChannel`. Controlled car placement isolated the three contact and pickup cases while exercising the production frame, physics and packet paths. |
| Phase 21B online behavior | Both browsers agreed on final standings, wrote one career result each and synchronized restart. One run recorded the host first at 128.802 s and the guest second at 129.024 s, followed by the six bots in stable order at 129.259 s. Leaving before classification added no career result. The PWA update stayed queued during the active race and activated after exit. |
| Chromium release and profile behavior | Two-release upgrade, missing and mismatched assets, interrupted install, multi-tab pause and resume, and offline reload passed. The quota fixture preserved the nine-start profile in memory, exported it, retried the save and confirmed persistence after reload. |

Native verification used local signaling and controlled placements. Public signaling, NAT traversal, the full browser matrix and the sustained performance soak remain outside this phase.
