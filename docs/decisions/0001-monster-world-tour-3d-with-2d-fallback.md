# 0001 — Monster World Tour: 3D Three.js Engine with 2D Canvas Fallback

- **Status**: Proposed
- **Date**: 2026-12-07
- **Deciders**: Boaz, Eng Manager, Gemini Dev, Grok Dev

## Context

Monster World Tour is planned as the flagship game in `BoazHarel/Games`, combining a spin-to-explore world globe, 35+ car-brand monster trucks, and country-themed freestyle stadiums for Daniel (6, Grade 3 reader, geography fan) and Gal (preschool, pre-reader, car-logo fan).

Prior art in *Rocket Rodeo* and *Rug Siege* demonstrates that vendored Three.js runs smoothly as a static, no-build ES-module app. However, the target hardware—Lenovo Tab One 8.7" (Android 14, budget MediaTek tablet, Chrome at `1340x800`)—has tight CPU and GPU headroom when rendering a globe, stadium geometry, instanced crowds, spring physics, and fireworks at 60 fps.

## Decision

1. **Primary Engine (3D):** Build Monster World Tour on vendored Three.js (`three.module.min.js`, no build step) with strict budgets: `DPR <= 1.5`, `< 1,500` triangles per truck, blob shadows only (no real-time shadow maps), instanced crowds and debris, `<= 60` draw calls per frame, and **one reusable stadium** themed dynamically per country.
2. **Mandatory Chunk 1 Performance Spike:** Before building content or full UI, run a 10-second active benchmark of one 3D globe and one active 3D stadium (driving, ramp jump, car crush, instanced crowd, fireworks) in headless Chromium at `1340x800`, `DPR 1.5`, with **4x CPU throttling** via CDP.
3. **Pass / Fail Rule:** Passing requires average **>= 58 fps**, p95 frame time **<= 20 ms**, no sustained dip below **55 fps**, initial spike size `< 2 MB`, and zero WebGL or console errors. If either scene fails after in-spike tuning, **do not push on with 3D**.
4. **2D Fallback Engine:** On a Chunk 1 spike failure, immediately drop to a **2D Canvas arena** (side/angled "Planet Stunt Park" stunt-stadium style: one reusable themed 2D stadium, 2D spring-physics trucks, rotatable 2D globe projection) while **keeping the exact same World Tour loop** (globe -> country -> brand trucks -> stadium), data graph, modes, audio, and progression.
5. **Decoupled Architecture:** Keep simulation, physics, scoring, and world-graph data strictly DOM-free and renderer-agnostic from Chunk 1 so switching between 3D and 2D touches only the rendering layer. Update this ADR's status to Accepted (3D or 2D Fallback) at the close of Chunk 1.

## Consequences

- **Positive:** Validates 60 fps feasibility under throttled tablet-like conditions before committing to full 3D art and UI; guarantees a smooth 60 fps World Tour game even if 3D proves too heavy; keeps game simulation fast and testable in Node without a browser.
- **Negative / Trade-offs:** Adds an upfront Chunk 1 benchmarking gate; if the 2D fallback triggers, stadium driving shifts from free 3D camera angles to a 2D stunt-park view.
