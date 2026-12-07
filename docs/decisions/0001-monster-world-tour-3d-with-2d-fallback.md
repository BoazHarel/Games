# 0001 — Monster World Tour: 3D Three.js Engine with 2D Canvas Fallback

- **Status**: Accepted (3D Primary; 2D No-WebGL Fallback)
- **Date**: 2026-12-07
- **Deciders**: Boaz, Eng Manager, Gemini Dev, Grok Dev

## Context

Monster World Tour is planned as the flagship game in `BoazHarel/Games`, combining a spin-to-explore world globe, 35+ car-brand monster trucks, and country-themed freestyle stadiums for Daniel (6, Grade 3 reader, geography fan) and Gal (preschool, pre-reader, car-logo fan).

Prior art in *Rocket Rodeo* and *Rug Siege* demonstrates that vendored Three.js runs smoothly as a static, no-build ES-module app. However, the target device—Lenovo Tab One 8.7" (**MediaTek Helio G85, Mali-G52 MC2, 60 Hz**, Android 14, Chrome at `1340x800`)—has tight CPU and GPU headroom. In addition, developers have **no direct physical access to the Tab One from the build box**, and headless Chromium CDP CPU throttling often runs on software SwiftShader rather than loading the Mali-G52 MC2 GPU.

## Decision

1. **Primary Engine (3D):** Target vendored Three.js (`three.module.min.js`, no build step) with strict budgets: `DPR <= 1.5`, `< 1,500` triangles per truck, blob shadows only (no real-time shadow maps), instanced crowds and debris, `<= 60` draw calls per frame, and **one reusable stadium** themed dynamically per country.
2. **Pass / Fail Rule (3D & 2D, Desktop & Tablet):** Over a 10-second active run across globe and stadium at `1340x800`, `DPR 1.5`, passing requires average **>= 58 fps**, p95 frame time **<= 20 ms**, **no 500 ms rolling window under 55 fps** (the definition of "sustained"), and zero WebGL or console errors.
3. **Provisional Desktop Spike (Chunk 1):** Both the 3D spike and a 2D Canvas fallback spike ran in headless Chromium at `1340x800`, `DPR 1.5`, with **4x CPU throttling** via CDP (`< 2 MB` spike size) as a provisional check before real-tablet testing.
4. **Real-Tablet Lock Outcome (PASSED -> 3D Locked):** Boaz ran the Chunk 1 public FPS test page on the real Lenovo Tab One 8.7" (posted on epic #2): **3D PASSED** with **60.3 avg fps**, **p95 16.7 ms**, **worst 500 ms rolling window 60.2 fps**, **47 draw calls**, **6,024 triangles**, **DPR 1.13**, **0 errors**. Based on this result, EM locked **3D as the main path**, and **2D Canvas remains only as the no-WebGL fallback with no further feature-parity work**.
5. **2D No-WebGL Fallback Scope:** The existing 2D Canvas spike (`spike-2d.html` / `renderer-2d.js`) stays in place strictly as a graceful fallback when WebGL is unavailable (`< 2 MB` spike, `< 3 MB` boot, `<= 14 MB` total offline). No ongoing 2D feature-parity work is required for Chunks 3–7.
6. **Decoupled Architecture:** Keep simulation, physics, scoring, and world-graph data strictly DOM-free and renderer-agnostic from Chunk 1 so game logic stays fast and directly testable in Node.

## Consequences

- **Positive:** Real Tab One hardware confirmed sustained 60 fps in Three.js (`60.3 avg`, `60.2 worst 500 ms`), avoiding unnecessary dual-renderer maintenance for Chunks 3–7 while keeping a working no-WebGL 2D fallback and fast Node-testable simulation.
- **Negative / Trade-offs:** Chunks 3–7 still require verifying the Chunk 1 FPS bar (`>= 58 avg`, `p95 <= 20 ms`, `no 500 ms < 55 fps`, `<= 60` draw calls) on headless CDP 4x regressions; devices without WebGL receive only the minimal fallback experience rather than parity with 3D stadiums.
