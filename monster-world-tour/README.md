# Monster World Tour — data graph, truth table, sim, and save state

Chunk 2: countries, car makers, the cited truth table, the Node validator, and the DOM-free stadium sim.

Chunk 5 (this branch): passport stamps, trophies, unlocks, and World Cup progress. There is no game UI and no service worker here. Gemini's Chunk 5 screens call `src/storage.js`.

## Save API

`loadSave()`, `saveState(patch)`, `recordVisit(kind, id)`, `awardStamp(stampId)`, `setTruckConfig(config)`, `updateSettings(patch)`, and `resetSave()`.

The live key is `mwt_save_v1` in `localStorage`. Do not put progress in `sessionStorage`. A service-worker cache wipe must not clear this key; chunk 6 owns `sw.js`.

The named functions share one store. Call `setWorld(world)` with `data/world.json` before relying on behind-the-tap counters. `createSaveStore({ storage, world })` accepts any object with `getItem` / `setItem`, which is how the Node tests avoid a browser. A settings value `useRealLogos: null` defers to `USE_REAL_LOGOS` in `src/flags.js`.

`applyGate(run, input)` calls sim `resolveGate`. A wrong answer returns `offers: ["retry", "skip"]`. Retry and skip do not lock the run and do not award a stamp. `progressCounters(taps)` is the loop-safe passport, visit, and behind-this-tap totals (`countBehind` / `unionIds`).

Added on top of the shared field list: `trophies` and `worldCup` (`showsPlayed`, `completedCountries`, `bestPoints`), plus `awardTrophy`, `recordCupShow`, and `unlock`. Truck part updates that should merge go through `setTruckConfig`. `setTruckConfig` accepts new parts on `unlock` or `unlocked`. `saveState` replaces a top-level field.

`crushCount` is the lifetime stadium star total (Chunk 3's `#crush-count`). Older saves load as `0`. `recordCrush` adds stars. The same event id does not add twice. Chunk 3 counts a car again after it respawns, so a new smash needs its own `seq` or `eventId`. Leaving `seq` off counts that car slot once. `crushEventIds` is the dedupe list stored with the count.

`persistenceStatus()` reports `readable`, `writable`, `persistent`, and `lastSavePersisted`. A full disk still loads a save that `getItem` can read. Failed writes stay in the session and are tried again. `persistent` is false when storage cannot be read or the last write did not stick.

## Tests

This repo has no `.github` folder and no GitHub Actions CI. From this folder:

```bash
npm test
npm run test:browser
```

`npm test` runs `node --test` (unit tests, including cases that prove the validator fails on broken data) and then `node src/validator.js` on the checked-in world and truth table. `test:browser` needs local Chrome and `playwright-core`. It does not download a browser. Set `MWT_CHROME` if Chrome is not on the default path.

Country capitals and land borders were checked on 2026-12-07 against the public CIA World Factbook archive (`factbook/factbook.json`). Each country entry links to that file. Car-maker homelands were checked the same day against the English Wikipedia article linked on each maker.

Land borders follow that cited file's border-countries list, kept only when the neighbor is in this dataset. An overseas or exclave border is included when the cited file lists it: Canada–Denmark (Greenland / Hans Island) and Spain–Morocco (Ceuta and Melilla). France is cited from `europe/fr.json`, which lists metropolitan borders only, and Brazil's file lists French Guiana rather than France, so this dataset has no France–Brazil edge.
