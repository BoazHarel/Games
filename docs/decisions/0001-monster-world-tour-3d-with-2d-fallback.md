# 0001 — Monster World Tour: 3D Three.js Engine with 2D Canvas Fallback

- **Status**: Proposed
- **Date**: 2026-12-07
- **Deciders**: Boaz, Eng Manager, Gemini Dev, Grok Dev

## Context

Monster World Tour is planned as the flagship game in `BoazHarel/Games`, combining a spin-to-explore world globe, 35+ car-brand monster trucks, and country-themed freestyle stadiums for Daniel (6, Grade 3 reader, geography fan) and Gal (preschool, pre-reader, car-logo fan).

Prior art in *Rocket Rodeo* and *Rug Siege* demonstrates that vendored Three.js runs smoothly as a static, no-build ES-module app. However, the target device—Lenovo Tab One 8.7" (**MediaTek Helio G85, Mali-G52 MC2, 60 Hz**, Android 14, Chrome at `1340x800`)—has tight CPU and GPU headroom. In addition, developers have **no direct physical access to the Tab One from the build box**, and headless Chromium CDP CPU throttling often runs on software SwiftShader rather than loading the Mali-G52 MC2 GPU.

## Decision

1. **Primary Engine (3D):** Target vendored Three.js (`three.module.min.js`, no build step) with strict budgets: `DPR <= 1.5`, `< 1,500` triangles per truck, blob shadows only (no real-time shadow maps), instanced crowds and debris, `<= 60` draw calls per frame, and **one reusable stadium** themed dynamically per country.
2. **Pass / Fail Rule (3D & 2D, Desktop & Tablet):** Over a 10-second active run across globe and stadium at `1340x800`, `DPR 1.5`, passing requires average **>= 58 fps**, p95 frame time **<= 20 ms**, **no 500 ms rolling window under 55 fps** (the definition of "sustained"), and zero WebGL or console errors.
3. **Provisional Desktop Spike (Chunk 1):** Run both the 3D spike and a **shippable 2D Canvas fallback spike** in headless Chromium at `1340x800`, `DPR 1.5`, with **4x CPU throttling** via CDP (`< 2 MB` spike size). Because CDP throttling does not replicate the Helio G85 / Mali-G52 MC2, this desktop run is **provisional only**:
   - If 3D fails after in-spike tuning, **stop 3D immediately** and ship the 2D fallback.
   - If 3D passes, **keep the 2D fallback path shippable** until the real-tablet check passes.
4. **Real-Tablet Lock Gate:** Chunk 1 publishes a **public test URL** with a tiny on-page FPS meter (reporting average FPS, p95 frame time, and whether any 500 ms window dropped under 55 fps) for Eng Manager to ask Boaz to open once on a Lenovo Tab One. If the tablet passes, update this ADR to **Accepted (3D)**; if it fails, switch immediately to **Accepted (2D Fallback)**.
5. **2D Fallback Engine & Criteria:** On fallback, use a **2D Canvas arena** (side/angled "Planet Stunt Park" style) with an explicit scene list—rotatable 2D projected globe with country pins plus one reusable 2D themed stadium (parallax landmarks, 2 ramps, crushable cars, 1 spring-physics truck, pooled crowd & fireworks)—meeting the **same FPS bar** (`>= 58 avg`, `p95 <= 20 ms`, `no 500 ms window < 55 fps`) and explicit byte caps (`< 2 MB` spike, `< 3 MB` boot, `<= 14 MB` total offline), while **keeping the exact same World Tour loop** (globe -> country -> brand trucks -> stadium), data graph, modes, audio, and progression.
6. **Decoupled Architecture:** Keep simulation, physics, scoring, and world-graph data strictly DOM-free and renderer-agnostic from Chunk 1 so 2D stays shippable with low overhead until tablet sign-off.

## Consequences

- **Positive:** Prevents the SwiftShader blind spot from locking in an unplayable 3D build; keeps a 60 fps 2D fallback shippable until verified on real Tab One hardware; keeps simulation fast and testable in Node.
- **Negative / Trade-offs:** Requires maintaining both the 3D spike and a minimal shippable 2D fallback path until Boaz completes the one-time public-URL Tab One check; if 2D fallback triggers, stadium gameplay uses a locked 2D stunt-park perspective instead of free 3D camera angles.
