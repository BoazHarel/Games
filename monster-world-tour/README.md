# Monster World Tour — data graph, truth table, and sim

Chunk 2 only: countries, car makers, the cited truth table, the Node validator, and the DOM-free stadium sim. UI, logos files, storage, and the service worker belong to later chunks.

## Tests

This repo has no `.github` folder and no GitHub Actions CI. From this folder:

```bash
npm test
```

That runs `node --test` (unit tests, including cases that prove the validator fails on broken data) and then `node src/validator.js` on the checked-in world and truth table.

Country capitals and land borders were checked on 2026-12-07 against the public CIA World Factbook archive (`factbook/factbook.json`). Each country entry links to that file. Car-maker homelands were checked the same day against the English Wikipedia article linked on each maker.

Land borders follow that cited file's border-countries list, kept only when the neighbor is in this dataset. An overseas or exclave border is included when the cited file lists it: Canada–Denmark (Greenland / Hans Island) and Spain–Morocco (Ceuta and Melilla). France is cited from `europe/fr.json`, which lists metropolitan borders only, and Brazil's file lists French Guiana rather than France, so this dataset has no France–Brazil edge.
