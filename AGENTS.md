# Repository Agents Guide

## Monster World Tour — Audience & Pronouns

- Gal is a boy (he/him).
- Daniel is a boy (he/him).

## Monster World Tour — Guardrails

- **3D Primary Engine (Locked):** Vendored Three.js is the locked main path after Boaz's real Lenovo Tab One 8.7" test passed (`60.3 avg fps`, `p95 16.7 ms`, `worst 500 ms 60.2 fps`, `47 draw calls`, `6,024 triangles`, `DPR 1.13`, `0` errors). 2D Canvas remains strictly as the no-WebGL fallback with no further feature-parity work.
- **Mistake-to-Guardrail Rule:** Every `[blocking]` review fix adds an automated regression test or one-line rule in the same PR.
- **Architecture & Budget:** Static HTML/ES modules, `$0` total cost, zero runtime CDNs; keep simulation and world data DOM-free (`monster-world-tour/src/sim.js`, `monster-world-tour/data/*`).
- **Service Worker Cache Versioning:** Bump `CACHE_VERSION` in `monster-world-tour/service-worker.js` whenever shipped files change, prune only old `mwt-*` caches on activate, and never touch `localStorage`.

## Tiny Planet Ride — Guardrails

- **Automated Test Runner:** Run `node tiny-planet-ride/tests/run-tests.mjs` from repo root to verify all 11 suites across all 25 worlds (cave ceiling, course/spline invariants, optional fun facts, chase-cam clearance, skill star scoring, grounded jump-height bounds, chase-cam sightline occlusion clearance, topology continuity, zero fall-through, layout variety, and headless perf/HUD budget).
- **Cave/Jump Ceiling Guardrail:** Never allow a pre-cave jump or in-cave bounce to exceed `getCaveCeilingClearance(course, angle, VEHICLE_TOP_CLEARANCE)` (`innerCeilingH - VEHICLE_TOP_CLEARANCE - CAVE_CEILING_SAFETY`); enforce via the shared cave approach funnel and ceiling clamp in `tiny-planet-ride/src/sim.js` plus camera ceiling clamping in `tiny-planet-ride/src/camera.js`, verified across all 25 worlds by `node tiny-planet-ride/tests/run-tests.mjs`.
- **Skill Star Scoring Guardrail:** Stars must come primarily from well-timed jumps inside glowing ramp launch zones (`no-jump <= 15%`, `mistimed <= 55%` and `< 0.72× well-timed`, `well-timed >= 80%` across all 25 worlds), using shared ballistic calibration in `tiny-planet-ride/src/courses.js` and `isStarCollectedAt()` in `tiny-planet-ride/src/sim.js`.
- **Grounded Riding & Jump-Height Guardrail:** Keep the bike grounded most of the lap (`>= 60%` even on low-g worlds) and bound every perfect jump within `getWorldJumpBudget(biomeIndex)` (`maxJumpHeightAboveR` and `maxSkipDeg`) in `tiny-planet-ride/src/sim.js` so jumps never skip big sections of a course.
- **Chase-Cam Sightline Guardrail:** Never allow stars, boost rings, jump-cue arches, overhead track arches/portals, props, or clouds between the chase camera and the rider to cover the rider; fade them to `0` via shared `computeSightlineVisibility()` in `tiny-planet-ride/src/track.js` (used by `collectibles.js` and `world.js`), verified grounded and jumping across all 25 worlds by `node tiny-planet-ride/tests/run-tests.mjs` (fails with `--break-sightline`).
- **Performance Budget & Hidden FPS Readout Guardrail:** Stay under `60` draw calls, `<= 45,000` triangles, `<= 512px` max texture dimension (`<= 8 MB` active per-world textures), and `DPR <= 1.5` across all 25 worlds; show `#fps-overlay` strictly when `?fps=1` is present in the URL.
- **Optional Fun Facts Guardrail:** Keep every world's Grade-3 `funFact` scientifically accurate and `<= 20` words in `tiny-planet-ride/src/biomes.js`, hidden by default in `#fact-card` so core play stays text-free for Gal, and never blocking or pausing riding (`pointer-events: none` on card body, verified by `node tiny-planet-ride/tests/run-tests.mjs`).
- **Fun Fact Fact-Checking Guardrail:** Every fun fact in `tiny-planet-ride/src/biomes.js` must be verified against an authoritative astronomy source (such as NASA, ESA, or JPL) with the source noted beside the fact definition.

## Badge Beep! — Guardrails

- **Real Car Manufacturer Logos (Required):** All 16 badges in `car-badges/` (`ferrari`, `lamborghini`, `porsche`, `bmw`, `mercedes`, `audi`, `tesla`, `ford`, `chevrolet`, `jeep`, `toyota`, `subaru`, `volkswagen`, `volvo`, `maserati`, `mitsubishi`) must render faithful, full-color real manufacturer logos stored self-contained in `car-badges/assets/logos/<id>.svg` and bundled inline via `car-badges/src/real-logos.js` (zero runtime fetches, zero made-up geometric stand-ins). Verified by `node car-badges/tests/run-tests.mjs` and `node car-badges/tests/browser-check.mjs`.

## Games Hub — Shared Guardrails

- **Phone-Landscape Viewport Guardrail:** Kid games must be checked in landscape phone sizes (e.g. `844x390` and `667x375`) alongside portrait and tablet/desktop so every button, badge, and card stays on screen or reachable by scrolling without overlapping.
