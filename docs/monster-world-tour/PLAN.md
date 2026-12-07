# Monster World Tour — Build Plan

**Monster World Tour** is a static, no-build HTML/ES-module monster truck game for `BoazHarel/Games` (shipped in its own folder, linked inside `.grid-container` on root `index.html` in Chunk 6). Total cost: **$0**.

## 1. Goal & Audience

- **Daniel (~6, Grade 3 reader, geography fan):** 40+ country World Cup across 6 continents with flags, capitals, neighbors, landmark silhouettes, and car-maker facts.
- **Gal (preschool, pre-reader, car-logo fan):** Free-Smash and Logo Hunt with **icon/symbol-only pedals** (zero text), glowing badges, voice/stinger callouts, **no fail state**, and an **exciting first tap** (instant roar, smash, or fireworks).
- **Target Device:** Lenovo Tab One 8.7" (MediaTek Helio G85, Mali-G52 MC2, 60 Hz, Android 14, Chrome, `1340x800` primary, `1024x600` floor), touch-first, offline-capable.

## 2. Fixed Engineering Decisions & Guardrails

- **Chunk 1 Two-Stage Perf Gate (Provisional + Real-Tablet):**
  - **Pass Bar (3D & 2D, desktop & tablet):** 10 s active run (globe + stadium, `1340x800`, DPR 1.5) holds **>= 58 avg fps**, **p95 <= 20 ms**, **no 500 ms rolling window under 55 fps** (sustained rule), zero WebGL/console errors.
  - **Provisional Desktop Spike:** CDP 4x CPU throttle in headless Chromium (often SwiftShader, not Helio G85 / Mali-G52 MC2) is **provisional only**. If 3D fails, drop to 2D Canvas; if 3D passes, **keep 2D shippable** until the real-tablet check passes.
  - **Real-Tablet Lock Gate:** Devs have no Tab One on the build box, so Chunk 1 publishes a **public test URL** with a tiny on-page FPS meter (avg, p95, any 500 ms window < 55 fps) for Boaz to open once on a Tab One. Pass locks ADR 0001 to 3D; fail drops immediately to **2D Canvas ("Planet Stunt Park" style)** keeping the **same world-tour loop** (globe -> country -> brand trucks -> stadium).
  - **2D Fallback Parity:** Meets the same FPS bar (>= 58 avg, p95 <= 20 ms, no 500 ms window < 55 fps), explicit scene list (rotatable 2D projected globe + 1 reusable 2D themed stadium with parallax landmarks, 2 ramps, crush cars, 1 spring truck, pooled crowd/fireworks), and byte caps (< 2 MB spike, < 3 MB boot, <= 14 MB total).
- **One Reusable Stadium:** One arena themed per country (colors, flags, 2–3 landmarks, crowd palette, ground tint)—never 20 unique stadiums.
- **Audio, Early Roar & License Gate:** Music/SFX are **Web Audio API synthesized only** (no Suno). Gesture-scoped `AudioContext.resume()` and 1 roar synth land in **Chunk 3** (Android Chrome only; **iOS audio unlock out of scope**). Pre-baked voice clips use **$0 Piper TTS or parent recordings**, gated by a checked-in **audio license manifest and CI check** allowing only redistributable licenses (MIT, CC0, CC-BY, Apache-2.0, parent release); fallback is parent clips or stingers + icons.
- **Logos:** Default **real logos** behind one flag (`USE_REAL_LOGOS`) swapping badges/names to look-alikes.
- **Gal Zero-Glyph & Zero-Fail Rule:** Controls and prompts are **icons/symbols only** (arrow, jump arc, flame, horn—never words). Automated check fails Chunk 4 if any Gal **controls or prompts** contain **letter glyphs**, or if any Gal screen has a **fail state** or **timer**; letters inside badge/logo art (wordmarks, SVG titles, and alt text under `USE_REAL_LOGOS`, including Garage) are explicitly allowed.
- **Durable Storage & Scoped Offline:** Save progress in **versioned `localStorage` or `IndexedDB`** (never `sessionStorage`) surviving new sessions and SW updates. Service Worker scope is **`./`** (never `/`), caching **shell + visited countries** within **<= 14 MB**.
- **Co-Pilot Optional Last & Sim Split:** Solo complete without Co-Pilot; optional Chunk 7 uses **turn-taking**. Sim/data stay DOM-free from Chunk 1.
- **Mistake-to-Guardrail Rule:** Every `[blocking]` review fix adds an automated test or one-line rule (in `AGENTS.md` or this section) in the **same PR**.

## 3. Game Loop & Modes

**Core loop:** Spin globe -> pick continent/country -> view flag, capital, and car makers -> customize truck in Garage -> smash ~90 s themed stadium -> unlock continents/trucks -> jump to neighbors, rival auto nations, or brand homelands.

| Mode | Player | Design |
|---|---|---|
| **Free-Smash** | Gal | Icon start button; first tap roars/smashes/fires rockets. Huge **icon-only pedals** (arrow, ramp, flame, horn—zero letter glyphs); auto-righting; endless targets; no timer/fail state. |
| **Logo Hunt** | Gal | **Glowing badge/target highlight** is the primary cue (plus licensed Piper/parent callout or stinger); target crushes trigger mega fireworks; any smash scores; zero text controls/prompts, zero timer, no fail state (badge art wordmarks allowed). |
| **Badge Garage** | Both | Tap badges to rev engines. Swap chassis, tires, paint, hood badge, or jump to brand homeland. |
| **World Cup** | Daniel | 90 s shows across 40+ countries / 6 continents. Combos + Geo Gates (flag, capital, neighbor -> Super Nitro). **Missed Geo Gates allow retry or skip with no lock and no Passport bump.** |
| **Co-Pilot Relay** *(Optional Chunk 7)* | Two kids, 1 tablet | Navigator (~15–20 s) picks stop/gate/badges -> horn handoff -> Driver (~35–45 s) smashes -> shared podium. 4-icon truck share codes. |

## 4. Big Chunks in Order

| Chunk & Owner | Scope | Acceptance Criteria | Proof Required |
|---|---|---|---|
| **1. Perf Spike (Provisional + Tablet Gate)**<br>*Gemini Dev* + *Grok Dev* (harness/verdict) | Three.js 3D spike (1 globe + 1 stadium: 2 ramps, crush cars, truck < 1,500 tris, instanced crowd, fireworks, blob shadows) + **shippable 2D Canvas spike** + public URL with on-page FPS meter. | Provisional CDP 4x run (`1340x800`, DPR 1.5, 10 s): >= 58 avg fps, p95 <= 20 ms, no 500 ms < 55 fps, < 2 MB spike, zero errors (else drop to 2D). 2D meets same bar & stays shippable until Tab One locks ADR 0001. | CDP logs (avg, p95, worst 500 ms) for 3D & 2D; `1340x800` screenshots; public test URL ready for Boaz's Tab One run. |
| **2. Data Graph, Cited Truth Table & Sim**<br>*Grok Dev* | 40+ countries / 6 continents + 35+ brands with **cited truth table** (capitals, symmetric borders, homelands). Loop-safe counters. DOM-free physics/scoring sim. | CI validator fails on counts, dead ends, uncited entries, or **mismatches vs. cited capitals/borders/homelands**; `USE_REAL_LOGOS` flips names/keys; Node tests pass. | Passing Node validator & unit-test log (counts, cited truth-table, graph, deduplication, flag toggle, sim). |
| **3. Globe, Stadium, Driving & First Roar**<br>*Gemini Dev*; *Review:* *Grok Dev* | Globe spin/zoom with honest counters. Per-country stadium theming. Icon-only pedals, ramps, crushes, fireworks, **gesture-scoped `AudioContext.resume()` + 1 roar synth**. | First tap unlocks audio & fires spectacle + roar < 100 ms (verified on Android Chrome on the **Chunk 3 build**); 3 countries re-theme one stadium; holds FPS bar at `1340x800` & `1024x600`. | Playwright smoke + audio-resume/roar test + FPS log; Chunk 3 Android Chrome audio-unlock note; both-viewport screenshots; art hash/contact sheet; tap note. |
| **4. Garage, Dual Logos & Gal Modes**<br>*Gemini Dev*; *Review/Tests:* *Grok Dev* | 35+ real + 35+ look-alike SVGs via `USE_REAL_LOGOS`. Tap-to-Rev Garage. Icon-only Free-Smash & Logo Hunt (glow cue, auto-righting, zero text controls/prompts, no timer/fail). | `USE_REAL_LOGOS` swaps badges/names cleanly; **automated check fails on letter glyphs in Gal controls/prompts (badge art wordmarks, SVG titles, and alt text allowed), fail states, or timers**; Gal finishes Garage, Free-Smash, and 3 Logo Hunt rounds via icons/glow alone. | Logo-toggle & Gal control/prompt zero-glyph/fail/timer test log; `1340x800` screenshots; SVG audit; tap note. |
| **5. Daniel World Cup, Geo Graph & Passport**<br>*Grok Dev* (state, storage, tests) + *Gemini Dev* (UI) | 90 s shows, combos, trophies, unlocks, Geo Gates (**retry/skip on miss, no lock/bump**), Fact Cards, Passport in **versioned `localStorage`/`IndexedDB`**. | Saves survive **new browser session** & **SW update** (never `sessionStorage`); missed Geo Gate retries/skips without lock/bump; loops never inflate counters. | Unit + Playwright log (cross-session/SW persistence, missed gate, counters); `1340x800` screenshots; tap note. |
| **6. Full Audio, Voice, Scoped PWA & Hub**<br>*Gemini Dev* + *Grok Dev* (E2E/audits/review) | Full arena rock, regional scales, SFX. Optional Piper/parent clips passing **CI license manifest**. SW scoped to **`./`** caching **shell + visited countries** (<= 14 MB). Root `.grid-container` hub tile. | CI license check rejects unlisted/non-redistributable audio; SW (`./`) serves shell + visited countries offline (< 3 MB boot / <= 14 MB total); **hub tile in `.grid-container` returns HTTP 200**; full suite passes. | Full test log, license-manifest log, byte-budget report, `./` offline reload log, `1340x800` screenshots (hub & offline), audio note. |
| **7. *(Optional)* Co-Pilot Relay & Codes**<br>*Grok Dev* + *Gemini Dev* | Turn-taking Navigator -> Handoff -> Driver -> Shared Podium, plus 4-icon truck share codes. Solo complete if omitted. | Relay completes with icon handoffs & zero overlapping controls; 4-icon codes round-trip cleanly. | Unit + Playwright relay/code log; `1340x800` screenshots; tap note. |

## 5. Performance & Size Budgets

| Metric | Hard Budget |
|---|---|
| Frame rate (3D & 2D) | **60 fps** target (**>= 58 avg, p95 <= 20 ms, no 500 ms window < 55 fps**) at `1340x800`, DPR 1.5 — **provisional** on CDP 4x throttle, **final lock** on Lenovo Tab One (Helio G85 / Mali-G52 MC2, 60 Hz) |
| Geometry & DPR | **DPR <= 1.5x**; **< 1,500 tris/truck** (< 25,000 tris/scene); **instanced** crowds/debris/sparks; **blob shadows only**; <= 60 draw calls/frame |
| 2D fallback parity | Rotatable 2D globe + 1 reusable 2D themed stadium (parallax landmarks, 2 ramps, crush cars, spring truck, pooled crowd/fireworks); same FPS bar; **< 2 MB** spike / **< 3 MB** boot / **<= 14 MB** total |
| Boot & offline (`./` scope) | **< 3 MB** boot / **<= 14 MB** total offline (**app shell + visited countries**, SW scoped strictly to `./`) |

## 6. Asset, Audio & Logo Plans ($0)

- **Art:** Code-built trucks (< 1,500 tris, vertex colors, or layered 2D sprites in fallback). ~35 real + ~35 alt SVGs (~220 KB) and ~40+ local flag SVGs (~60 KB). One globe WebP (`2048x1024`, ~200 KB) and 2–3 landmark WebP sheets (~150–200 KB each) on Gemini Flash, checked by size, hash, and contact sheet.
- **Audio:** 100% Web Audio API music/SFX (**no Suno**); `AudioContext.resume()` + roar synth in **Chunk 3** (Android Chrome only; **iOS out of scope**). Optional Piper TTS or parent clips (~1.5–2.5 MB, lazy-cached) require a verified entry in the checked-in **audio license manifest**; otherwise parent clips or stingers + glowing icons.
- **Logos:** Default `USE_REAL_LOGOS = true`. Real SVGs live in one isolated folder; flipping the flag swaps to look-alikes (*Roarari*, *StarBenz*, *Tora*, *Bolt*, *Nord*). Takedown fix (< 5 min): flip flag, delete folder, redeploy.

## 7. Plan Quality Self-Check (Daniel's Geography Side)

Every tap shows something new, teaches 1 line of real knowledge, goes multi-level deep, cross-links as a graph, and shows deduplicated unvisited counters.

| Tap / Step | New Thing Shown | New Thing Learned (1 Line) | Depth | Graph Cross-Links | Honest Counter |
|---|---|---|---|---|---|
| **Title -> Start** | Spinning globe or Gal Free-Smash | Car badges belong to real nations on Earth | L0->L4 | Free-Smash, Globe, Garage | Unvisited countries & brands |
| **Globe -> Continent** | Region pins, biome color, auto hubs | How geography shapes cars (Europe borders vs. Japan islands) | L1->L4 | Neighbor continents, Passport | Unvisited countries in continent |
| **Continent -> Country** | Fact Card: flag, capital, landmarks, badges | Capital + auto/geo fact ("Rome is Italy's capital; Motor Valley builds Ferrari") | L2->L4 | Neighbors, Home Brands, Stadium | Unvisited brands/gates here |
| **Country -> Brand** | Full truck build, engine rev, engineering card | Real origin fact ("Volvo began in Sweden in 1927; invented 3-point seatbelt") | L3->L4 | Home Country, Rival Brands, Stadium | Unvisited badges & parts |
| **Card -> Geo Gate** | Flag/capital/neighbor/logo challenge | Active recall tying flags, capitals, borders, industry (miss -> retry/skip, no lock/bump) | L3->L4 | Boosted Stadium or Neighbor | Unearned geo stamps |
| **Stadium -> Podium** | Trophies, sticker, 3-way "Where Next?" board | Links finished nation to border neighbor or rival auto nation | L4->L2/L3 | Next Neighbor, Rival Country, Passport | Deduplicated Passport total |
| **World Passport** | Stamp atlas by continent, brand, trivia | Cross-continent patterns (island builders vs. landlocked hubs) | Hub | Direct jump to Country, Garage, Stadium | Unique discovered count |

**Shallow scenes fixed:** Country pin skipped to stadium (added Fact Card, bypassed in Free-Smash); Garage brand tap had only Back (added Home Country + 2 Rival Brand links); Podium had only Replay/Back (added 3-way "Where Next?" board).

## 8. How We Test

- **Node Unit, Truth-Table & License Tests:** Physics, scoring, unlocks, `USE_REAL_LOGOS`, schema + **cited truth-table check for capitals, symmetric borders, and homelands (fails CI on mismatch)**, graph reachability, loop-safe counters, missed-gate retry/skip with no bump, and **audio license manifest check (fails CI on unlisted/non-redistributable voice models or clips)**.
- **Playwright + Chromium (`1340x800` & `1024x600`, isolated server):** Provisional CDP 4x FPS gate (avg, p95, worst 500 ms window); Chunk 3 first-tap `< 100 ms` visual + `AudioContext.resume()`/roar check; **Chunk 4 Gal gate** (fails on letter glyphs in Gal controls/prompts, fail state, or timer; badge art wordmarks, SVG titles, and alt text allowed); **Chunk 5 durable storage check** (survives new session + SW update, never `sessionStorage`); **Chunk 6 `./` SW offline check** (shell + visited countries <= 14 MB) and **`.grid-container` hub tile HTTP 200 assertion**; plus screenshots.
- **Real-Tablet URL Check:** Boaz's one tablet visit is the **Chunk 1 public FPS test page** (which has no engine roar yet) to lock 3D vs. 2D; the **Android Chrome tap-to-roar audio-unlock check** happens separately on the **Chunk 3 build**.
- **Mistake-to-Guardrail Rule:** Every `[blocking]` review fix adds a regression test or one-line rule in the same PR.

## 9. Assumptions, Risks & Mitigations

| Risk / Assumption | Mitigation |
|---|---|
| *Assumption:* No Tab One on build box; CDP 4x throttle (often SwiftShader) cannot prove Helio G85 / Mali-G52 MC2 GPU speed | Treat CDP as provisional; keep 2D fallback shippable until Boaz runs the public-URL FPS meter on a real tablet. |
| *Assumption:* Android 14 Chrome only; iOS audio unlock is out of scope | Gesture-scoped `AudioContext.resume()` + roar synth land in Chunk 3 and are verified on Android Chrome on the **Chunk 3 build** (separate from Boaz's Chunk 1 FPS-only visit). |
| Public-repo trademark complaint | Real SVGs isolated behind `USE_REAL_LOGOS`; 5-minute flip-and-redeploy. |
| Unlicensed Piper model or non-redistributable clip | Checked-in audio license manifest + CI gate rejects unlisted/non-redistributable audio; fallback to parent clips or stingers + icons. |
| Session loss across SW updates or cache > 14 MB | Versioned `localStorage`/`IndexedDB`, `./`-scoped SW (shell + visited countries), CI byte-budget check. |
| Siblings fighting over one 8.7" screen | Solo primary; optional Chunk 7 Co-Pilot enforces turn-taking handoffs. |

## 10. Review Response (PR #3)

| Review Item | Where Addressed |
|---|---|
| **Blocking 1** (CDP != Helio G85/Mali-G52; tablet lock; 500 ms < 55 fps) | Sections 1, 2 (Two-Stage Gate), 4 (Chunk 1), 5, 8, 9; ADR 0001 |
| **Blocking 2** (`AudioContext.resume()` + roar in Chunk 3; Android Chrome proof) | Sections 2, 4 (Chunk 3), 6, 8, 9 |
| **Blocking 3** (Durable versioned storage; `./` SW scope; shell + visited <= 14 MB) | Sections 2, 4 (Chunks 5 & 6), 5, 8, 9 |
| **Blocking 4** (Cited capitals/borders/homelands CI check; missed Geo Gate retry/skip) | Sections 3, 4 (Chunks 2 & 5), 7, 8 |
| **Blocking 5** (Icon-only pedals; Gal zero glyph/fail/timer gate; Piper/parent + glow cue) | Sections 1, 2, 3, 4 (Chunk 4), 6, 8 |
| **Nit 1** (2D fallback p95, scene list, byte caps) | Sections 2, 4 (Chunk 1), 5; ADR 0001 |
| **Nit 2** (Assert Chunk 6 hub tile in `.grid-container` returns 200) | Intro, Sections 4 (Chunk 6), 8 |
| **Nit 3** (License gate blocking non-redistributable Piper models/clips) | Sections 2, 4 (Chunk 6), 6, 8, 9 |
| **Nit 4** (iOS audio unlock out of scope) | Sections 2, 6, 8, 9 |
| **Owner Mistake-to-Guardrail Rule** | Sections 2, 8 |
| **Round 2 Blocking** (Narrow Gal glyph ban to controls/prompts; allow badge art wordmarks/titles/alt) | Sections 2 (Gal Zero-Glyph Rule), 3 (Logo Hunt), 4 (Chunk 4), 8 |
| **Round 2 Nit** (Boaz's 1 visit is Chunk 1 FPS page with no roar; Android audio unlock on Chunk 3 build) | Sections 4 (Chunk 3), 8 (Real-Tablet URL Check), 9 |
