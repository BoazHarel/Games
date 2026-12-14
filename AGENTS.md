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

- **Automated Test Runner:** Run `node tiny-planet-ride/tests/run-tests.mjs` from repo root to verify the 20-world cave-ceiling regression suite, course/spline/headlight invariants, and action-cam chase clearance & smoothness.
- **Cave/Jump Ceiling Guardrail:** Never allow a pre-cave jump or in-cave bounce to exceed `getCaveCeilingClearance(course, angle, VEHICLE_TOP_CLEARANCE)` (`innerCeilingH - VEHICLE_TOP_CLEARANCE - CAVE_CEILING_SAFETY`); enforce via the shared cave approach funnel and ceiling clamp in `tiny-planet-ride/src/sim.js` plus camera ceiling clamping in `tiny-planet-ride/src/camera.js`, verified across all 20 worlds by `node tiny-planet-ride/tests/run-tests.mjs`.
