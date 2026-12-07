# Monster World Tour — Build Plan

**Monster World Tour** is a static, no-build HTML/ES-module monster truck game for `BoazHarel/Games` (shipped in its own folder, linked from root `index.html` in Chunk 6). Total budget: **$0**.

## 1. Goal & Audience

- **Daniel (~6, Grade 3 reader, geography fan):** 40+ country World Cup across 6 continents with flags, capitals, neighbors, landmark silhouettes, and car-maker facts.
- **Gal (preschool, pre-reader, car-logo fan):** Free-Smash and Logo Hunt with giant pedals, glowing badges, voice/stinger callouts, **zero reading**, **no fail state**, and an **exciting first tap** (instant roar, smash, or fireworks).
- **Target Device:** Lenovo Tab One 8.7" (Android 14, Chrome, `1340x800` primary, `1024x600` floor), touch-first, offline-capable.

## 2. Fixed Engineering Decisions

- **Chunk 1 Perf Spike (Go/No-Go):** One 3D globe + one 3D stadium at `1340x800`, DPR 1.5, **4x CPU throttling** (CDP) must hold **60 fps** over 10 s (>= 58 avg fps, p95 <= 20 ms, no sustained < 55 fps, zero WebGL errors). On failure after spike tuning, **stop 3D immediately** and drop to a **2D Canvas arena** ("Planet Stunt Park" style) keeping the **same world-tour loop** (globe -> country -> brand trucks -> stadium). See ADR 0001.
- **One Reusable Stadium:** One arena themed per country (colors, flag banners, 2–3 landmark silhouettes, crowd palette, ground tint)—never 20 unique stadiums.
- **Audio:** Music and SFX are **Web Audio API synthesized only** (no Suno—free tier forbids redistribution). Pre-baked voice clips are allowed only if made with free, redistributable tools; otherwise ship stingers + giant icons.
- **Logos:** Default **real manufacturer logos** behind a **one-flag switch** (`USE_REAL_LOGOS`) to swap all badges/names to look-alikes.
- **Gal & Co-Pilot Rules:** Gal modes have zero reading, no way to fail, and instant first-tap spectacle. Solo play is complete on its own; optional last-chunk Co-Pilot uses **turn-taking** (never simultaneous controls on 8.7").
- **Sim / Render Split:** Simulation and world data stay DOM-free and renderer-agnostic from Chunk 1.

## 3. Game Loop & Modes

**Core loop:** Spin globe -> pick continent/country -> view flag, capital, and home car makers -> customize a brand truck in the Garage -> smash that country's ~90 s stadium (ramps, car crushes, fireworks) -> unlock continents/trucks -> jump to neighbors, rival auto nations, or brand homelands.

| Mode | Player | How It Plays |
|---|---|---|
| **Free-Smash** | Gal | Giant start button; first tap roars/smashes/fires rockets. Huge GO, JUMP, NITRO, HORN pedals; auto-righting; endless targets; no timer loss. |
| **Logo Hunt** | Gal | Announcer (or stinger + glowing badge) calls a brand; matching cars glow for mega fireworks; any other crush still scores. |
| **Badge Garage** | Both | Tap badges to rev signature engines. Swap chassis, tires, paint, hood badge, or jump to that brand's home country. |
| **World Cup** | Daniel | 90 s shows across 40+ countries / 6 continents. Stunt combos + Geography Gates (flag, capital, neighbor -> Super Nitro). Deduplicated World Passport. |
| **Co-Pilot Relay** *(Optional Chunk 7)* | Two kids, 1 tablet | Navigator (~15–20 s) picks stop/gate/badges -> full-screen horn handoff -> Driver (~35–45 s) smashes -> shared podium. 4-icon codes share trucks across two tablets. |

## 4. Big Chunks in Order

| Chunk & Owner | Scope | Acceptance Criteria | Proof Required |
|---|---|---|---|
| **1. Perf Spike (3D Go / 2D Fallback)**<br>*Gemini Dev* (prototype) + *Grok Dev* (CDP harness/verdict) | Vendored Three.js (`three.module.min.js`) spike: 1 globe + 1 stadium (2 ramps, crush cars, 1 truck < 1,500 tris, instanced crowd, fireworks, blob shadows) at `1340x800`, DPR 1.5, 4x CPU throttle. Pick 3D or 2D Fallback; update ADR 0001. | >= 58 avg fps, p95 <= 20 ms, no sustained < 55 fps over 10 s, spike < 2 MB, zero errors; OR 2D Canvas spike at locked 60 fps. | CDP benchmark log (4x throttle, DPR 1.5, `1340x800`, avg/min/p95 FPS); `1340x800` globe & stadium screenshots; tap note & verdict. |
| **2. Data Graph, Logos & Headless Sim**<br>*Grok Dev* | 40+ countries / 6 continents (flag, capital, neighbors, 1-line fact, landmarks, palette) + 35+ brands (real/look-alike names, badges, homeland, rivals). Loop-safe unvisited counters. DOM-free physics & scoring sim. | Validator confirms >= 40 countries, >= 35 brands, zero dead ends, exact deduplicated counters; `USE_REAL_LOGOS` flips all names/keys; Node physics tests pass. | Passing Node unit-test & validator output (counts, graph checks, counter deduplication, flag toggle, physics smoke). |
| **3. Globe, Stadium & Core Driving**<br>*Gemini Dev*; *Review:* *Grok Dev* | Globe spin/zoom with pins & honest counters. Dynamic per-country stadium theming. Giant pedals, springy driving, ramps, crushes, fireworks, instant first-tap spectacle. | First tap fires roar + smash/fireworks < 100 ms; 3 countries visibly re-theme one stadium; holds Chunk 1 FPS bar at `1340x800` & `1024x600`. | Playwright smoke + FPS output; `1340x800` & `1024x600` screenshots (first tap, globe, 2 stadiums); art hash/contact sheet; tap note. |
| **4. Garage, Dual Logos & Gal Modes**<br>*Gemini Dev*; *Review/Tests:* *Grok Dev* | 35+ real + 35+ look-alike SVGs wired to `USE_REAL_LOGOS`. Tap-to-Rev Garage. Complete Free-Smash & Logo Hunt (glowing targets, auto-righting, zero reading/fail). | Toggling `USE_REAL_LOGOS` swaps every badge/name cleanly; Gal finishes Garage rev, Free-Smash, and 3 Logo Hunt targets via icons alone. | Logo-toggle & Gal-loop test output; `1340x800` screenshots (Garage real/alt, Free-Smash, Logo Hunt, win); SVG audit; tap note. |
| **5. Daniel World Cup, Geo Graph & Passport**<br>*Grok Dev* (unlocks, persistence, geo tests) + *Gemini Dev* (Fact Card, Gate, Passport, podium) | 90 s shows, combos, trophies, continent unlocks, Geo Gates (Super Nitro), Country Fact Cards, and World Passport with cross-links & honest counters. | Unlocks persist on reload; every tap meets Self-Check; loops never inflate Passport counts. | Unit + Playwright test output (persistence, gates, counters); `1340x800` screenshots (Fact Card, Gate, HUD, Passport); tap note. |
| **6. Web Audio, Voice, PWA & Hub**<br>*Gemini Dev* (audio, PWA, hub link) + *Grok Dev* (E2E, budget audit, final review) | Synthesized arena rock, regional scales, engines, crashes, crowds, fireworks. Redistributable voice clips OR stinger fallback. Service Worker (< 3 MB boot, <= 14 MB total), audio-unlock, root hub tile. | Audio unlocks on first tap; offline reload passes within byte budgets; full Playwright suite passes at `1340x800` & `1024x600` at target FPS. | Full test log, boot/total byte-budget report, offline reload log, `1340x800` screenshots (hub link & offline boot), audio note. |
| **7. *(Optional)* Co-Pilot Relay & Codes**<br>*Grok Dev* (relay state, 4-icon code) + *Gemini Dev* (handoff & podium UI) | Turn-taking Navigator -> Handoff -> Driver -> Shared Podium loop, plus 4-icon truck share codes. Solo game complete if omitted. | Relay completes with clear icon handoffs and zero overlapping controls; 4-icon codes round-trip cleanly. | Unit + Playwright relay/code tests; `1340x800` screenshots (Navigator, Handoff, Driver, Podium); tap note. |

## 5. Performance & Size Budgets

| Metric | Hard Budget |
|---|---|
| Frame rate | **60 fps** target (>= 58 avg, p95 <= 20 ms, no sustained < 55 fps) at `1340x800`, 4x CPU throttle |
| DevicePixelRatio cap | **<= 1.5x** |
| Triangles per truck | **< 1,500 tris** (active stadium < 25,000 tris total) |
| Crowds, debris, shadows | **Instanced** crowds/debris/sparks; **blob shadows only**; <= 60 draw calls/frame |
| First-load boot / Total offline | **< 3 MB** boot (Three.js ~740 KB + globe + 1 stadium + 6 starter brands/flags) / **<= 14 MB** total lazy-cached |

## 6. Asset, Audio & Logo Plans ($0)

- **Art:** Code-built low-poly trucks (< 1,500 tris, vertex colors like *Rocket Rodeo*, or layered 2D sprites in fallback). ~35 real + ~35 look-alike SVGs (~220 KB) and ~40+ local flag SVGs (~60 KB). One globe WebP (`2048x1024`, ~200 KB) and 2–3 landmark WebP sheets (~150–200 KB each) painted free on Gemini Flash, checked by size, hash, and contact sheet.
- **Audio:** 100% Web Audio API music/SFX (**no Suno**). Pre-baked Opus/MP3 announcer clips (~1.5–2.5 MB, lazy-cached) allowed **only** from $0 redistributable tools (local Piper TTS MIT/CC-BY or parent recordings); fallback is distinct brand horn/rev stingers + giant icons.
- **Logo Policy:** Default `USE_REAL_LOGOS = true` for Gal's street-logo recognition. Real SVGs sit in one isolated folder; flipping the flag swaps to original look-alikes (*Roarari*, *StarBenz*, *Tora*, *Bolt*, *Nord*). Any public-repo takedown notice is fixed in < 5 minutes: flip flag, remove folder, redeploy.

## 7. Plan Quality Self-Check (Daniel's Geography Side)

Every tap shows something new, teaches 1 line of real knowledge, goes multi-level deep, cross-links as a graph, and shows deduplicated unvisited counters.

| Tap / Step | New Thing Shown | New Thing Learned (1 Line) | Depth | Graph Cross-Links | Honest Counter |
|---|---|---|---|---|---|
| **Title -> Start** | Spinning globe or Gal Free-Smash | Car badges belong to real nations on Earth | L0->L4 | Free-Smash, Globe, Garage | Unvisited countries & brands |
| **Globe -> Continent** | Region pins, biome color, auto hubs | How geography shapes local cars (Europe borders vs. Japan islands) | L1->L4 | Neighbor continents, Passport | Unvisited countries in continent |
| **Continent -> Country** | Fact Card: flag, capital, landmarks, badges | Capital + auto/geo fact ("Rome is Italy's capital; Motor Valley builds Ferrari") | L2->L4 | Neighbors, Home Brands, Stadium | Unvisited brands/gates here |
| **Country -> Brand** | Full truck build, engine rev, engineering card | Real origin fact ("Volvo began in Sweden in 1927; invented 3-point seatbelt") | L3->L4 | Home Country, Rival Brands, Stadium | Unvisited badges & parts |
| **Card -> Geo Gate** | Flag/capital/neighbor/logo mini-challenge | Active recall linking flags, capitals, borders, and industry | L3->L4 | Boosted Stadium or Neighbor | Unearned geo stamps |
| **Stadium -> Podium** | Trophies, sticker, 3-way "Where Next?" board | Links finished nation to a border neighbor or rival auto nation | L4->L2/L3 | Next Neighbor, Rival Country, Passport | Deduplicated Passport total |
| **World Passport** | Stamp atlas by continent, brand, trivia | Cross-continent patterns (island builders vs. landlocked hubs) | Hub | Direct jump to Country, Garage, Stadium | Unique discovered count |

**Shallow scenes fixed in planning:** Country pin skipped straight to stadium (added Fact Card, auto-bypassed in Free-Smash); Garage brand tap was a dead end (added Home Country + 2 Rival Brand links); Podium had only Replay/Back (added 3-way "Where Next?" board).

## 8. How We Test

- **Node Unit & Data Tests:** Physics, stunt scoring, unlocks, `USE_REAL_LOGOS` toggle, schema (>= 40 countries, >= 35 brands), graph reachability, and loop-safe counters.
- **Playwright + Chromium (`1340x800` & `1024x600`, isolated local server):** CDP 4x CPU throttle + DPR 1.5 FPS gate (10 s globe + stadium run), first-tap latency, Gal zero-reading loops, Daniel cross-links/persistence, logo swap, offline Service Worker reload, zero console/WebGL errors, plus screenshots.
- **Asset & Budget Audits:** < 3 MB boot, <= 14 MB total, valid SVGs, unique image hashes.

## 9. Assumptions, Risks & Mitigations

| Risk / Assumption | Mitigation |
|---|---|
| Tablet GPU weaker than throttled desktop Chromium | Conservative budgets (< 1,500 tris, DPR <= 1.5, blob shadows, instancing), Chunk 1 fallback gate, real-tablet check before Chunk 6. |
| Public-repo trademark complaint | Real SVGs isolated behind `USE_REAL_LOGOS`; 5-minute flip-and-redeploy to look-alikes. |
| Redistributable voice pack unavailable / too large | Optional lazy-cached Piper TTS / parent clips only; Web Audio stingers + icon fallback. |
| Android Chrome audio gesture lock / cache bloat | Unlock Web Audio on very first tap; automated CI byte-budget checks + lazy continent caching. |
| Siblings fighting over one 8.7" screen | Solo mode is primary; optional Chunk 7 Co-Pilot enforces turn-taking handoffs. |
