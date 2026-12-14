# APEXLANE — Phase 21E.3B native WebRTC integration

**Result** Passed on 14 December 2026 (Asia/Kolkata). One local Chrome–Edge session covered an initial round and a synchronized restart. The fixture verified that the measured game bundle matched production release `d550b9e8c1a7876b73674b6abfbefc02` apart from appended test instrumentation. Its isolated, integrity-signed revision was `b0a327599172d3e5dd27cb5b0067a212`. The waiting update fixture was `7e8b6568f045a01103399a3d0435d8da`. Production files remained byte-identical. [Native browser regression](../../tests/online-browser-regression.mjs), [release fixture](../../tests/helpers/release-fixture.mjs), [race observation probe](../../tests/helpers/native-race-probe.mjs)

| Native check groups passed | Failed | Skipped | Blocked | Retried |
| ---: | ---: | ---: | ---: | ---: |
| 15 | 0 | 0 | 0 | 0 |

## Native connection and synchronization

| Check | Actual evidence |
| --- | --- |
| Room creation, join and readiness | Edge joined the room created by Chrome over the local signaling relay. Start enabled on the host and stayed disabled on the guest. The guest sent its ready packet and countdown acknowledgement. |
| RTCDataChannel connectivity | Chrome **158.0.8127.108** and Edge **159.0.4402.55** each reported an open native `RTCDataChannel`. ICE selected a succeeded UDP host-to-host candidate pair. At the recorded checkpoint Chrome had sent **60** messages and received **53**. Edge reported the reciprocal **53** sent and **60** received. |
| Race ID and starting grid | Both peers reported round `64679z-ooflp5-1`. The two driver lanes were at **±2.225 m**, with matching driver slots and bot rows at **8.3**, **16.6** and **24.9 m**. |
| Countdown and GO | Both displayed **3 → 2 → 1 → GO**. The scheduled GO difference was **0.100 ms** and the observed frame GO difference was **0 ms** at the recorded precision. The application's best local clock sample reported **1.6 ms RTT**. |
| Track, vehicles and customization | Both applied **Metro / Straight**. The host used car index **0** with matte blue paint and a ducktail. The guest used index **5** with metallic copper paint and double stripes. Both decoded the other driver's full normalized customization and built its remote mesh. |
| Weather and authoritative AI state | Both used Dynamic seed **995718225** with the same initial fog, storm and fog intervals. The guest's first applied world packet matched the host's transmitted packet exactly, including six stationary starting bot speeds and the initial weather clock. Later checks verified live directional bot damage and the authoritative bot finish rows. |

## Contact, results and restart

- **Paired human contact** The controlled 40 and 20 m/s rear impact produced **23.62402** and **29.22402 m/s**. Relative separation was **5.6 m/s**, with longitudinal momentum preserved at **104,200 kg·m/s**.
- **Bot damage** Both peers reported **42 rear-zone damage** on the impacted bot, with the other zones clear.
- **Contested pickup** Both peers reported the host as the owner. A single reward advanced the host from **0.20 to 0.62 nitro** and added **120 points**. The guest received zero rewards.
- **Official results and career** Both result tables and authoritative rows agreed. Host was first at **5.651 s**, guest second at **5.695 s**, then bot 0 through bot 5 in stable order at **5.736 s**. The fixture placed the cars near the finish. Each driver's career contained exactly one matching result for the round.
- **Restart and abandonment** Both drivers entered `zn0tt1-1vlmhp8-2` with impact IDs, pickup ownership and bot damage reset. The guest reached the finish and waited for classification. The host then disconnected. The guest received the abandoned-round message and retained exactly one career result.
- **Waiting PWA update** A menu tab requested the update while the connected host was racing. The request stayed queued, the host kept its navigation and race ID, and the update stayed deferred through the restart. The host and menu activated the waiting release after the host left. [Phase 21E.3A PWA verification](PHASE-21E3A-PWA.md)

## Protocol evidence carried forward

The native run directly exercised round reset, validated contacts and pickups, replicated bot damage and final accounting. The passing Phase 21E.1 Node gate supplies the defensive evidence for duplicate and stale packet rejection, cross-round packet isolation, exact message validation and bounded world and impact queues. The controlled native run used normal traffic and replayed none of the simulated latency matrix. [Phase 21E.1 regression gate](PHASE-21E1-REGRESSION.md), [Phase 21C multiplayer evidence](PHASE-21C-REMEDIATION.md)

## Resources and remaining verification

One Node worker ran two browser instances in isolated profiles. Both clients used Low graphics and 30 FPS and reported **ANGLE Direct3D 11 on AMD Radeon 740M**. The BelowNormal launcher used the 180-second watchdog. Its five-second host CPU samples were **65%, 73%, 71%, 68%, 65%, 60% and 51%**. The three-sample 95% cutoff was never reached. Both browsers, the signaling relay and the temporary profiles and releases were cleaned up.

The fixture used loopback signaling, same-machine host candidates, controlled contact and finish placements, and reinstrumented temporary releases. Public signaling, NAT traversal, TURN, separate networks, sustained world replication and prolonged races remain outside this native check. The only changes for this phase are test instrumentation and this report. Changes remain local, unstaged and uncommitted. Phase 21E.4 has not started.
