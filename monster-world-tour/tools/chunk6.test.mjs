import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  GARAGE_THEME,
  GLOBE_THEME,
  REGIONAL_THEMES,
  countryTransposeSemitones,
  midiToHz,
  resolveMusicPreset,
  stepDurationSec,
} from '../src/audio-music.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GAME_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(GAME_DIR, '..');

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'proof') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

test('Chunk 6 audio-music: 6 distinct regional arena-rock presets + calm globe theme', () => {
  const world = JSON.parse(fs.readFileSync(path.join(GAME_DIR, 'data', 'world.json'), 'utf8'));
  const continents = [...new Set(world.countries.map((c) => c.continent))];
  assert.equal(continents.length, 6);

  const scaleSignatures = new Set();
  const leadSignatures = new Set();

  for (const cont of continents) {
    const preset = REGIONAL_THEMES[cont];
    assert.ok(preset, `Missing regional preset for continent: ${cont}`);
    assert.equal(preset.bassSteps.length, 16);
    assert.equal(preset.leadSteps.length, 16);
    assert.equal(preset.kickSteps.length, 16);
    assert.equal(preset.snareSteps.length, 16);
    assert.ok(preset.bpm >= 120 && preset.bpm <= 145, `Stadium BPM out of arena-rock range for ${cont}: ${preset.bpm}`);
    assert.ok(preset.kickSteps.some((v) => v === 1), `${cont} should have arena kick hits`);
    assert.ok(preset.snareSteps.some((v) => v === 1), `${cont} should have snare hits`);

    scaleSignatures.add(preset.scaleMidi.join(','));
    leadSignatures.add(preset.leadSteps.join(','));
  }

  assert.equal(scaleSignatures.size, 6, 'All 6 continents should have distinct musical scales');
  assert.equal(leadSignatures.size, 6, 'All 6 continents should have distinct lead riffs');

  // Calm globe theme is slower and drum-free
  assert.ok(GLOBE_THEME.bpm < 105, 'Globe theme should be calm');
  assert.ok(GLOBE_THEME.kickSteps.every((v) => v === 0), 'Globe theme should have no drums');
  assert.ok(GLOBE_THEME.snareSteps.every((v) => v === 0), 'Globe theme should have no snare');
  assert.equal(GARAGE_THEME.bassSteps.length, 16);

  // Country resolver maps every country in world.json cleanly
  for (const country of world.countries) {
    const resolved = resolveMusicPreset('stadium', country);
    assert.equal(resolved.id, country.continent);
    const semi = countryTransposeSemitones(country.id);
    assert.ok(semi >= -2 && semi <= 2);
  }

  assert.equal(resolveMusicPreset('globe', world.countries[0]).id, 'globe');
  assert.equal(resolveMusicPreset('garage', world.countries[0]).id, 'garage');
  assert.ok(Math.abs(midiToHz(69) - 440) < 1e-6);
  assert.ok(stepDurationSec(GLOBE_THEME) > stepDurationSec(REGIONAL_THEMES.Europe));
});

test('Chunk 6 zero-external-audio license gate & zero runtime CDNs', () => {
  const audioExtRe = /\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/i;
  const files = walkFiles(GAME_DIR);
  const externalAudio = files.filter((f) => audioExtRe.test(f));
  assert.deepEqual(externalAudio, [], `External audio files are forbidden ($0 Web Audio only): ${externalAudio.join(', ')}`);

  // Check runtime HTML/JS/CSS/manifest/SW for accidental CDN URLs
  const runtimeFiles = [
    path.join(GAME_DIR, 'play.html'),
    path.join(GAME_DIR, 'service-worker.js'),
    path.join(GAME_DIR, 'manifest.webmanifest'),
    ...walkFiles(path.join(GAME_DIR, 'src')),
  ];
  for (const f of runtimeFiles) {
    const text = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(
      text,
      /https?:\/\/(cdn\.|unpkg\.|cdnjs\.|fonts\.googleapis|suno\.)/i,
      `Runtime CDN or external audio URL forbidden in ${path.relative(REPO_ROOT, f)}`
    );
  }
});

test('Chunk 6 SW scope, versioned caches, localStorage safety, and byte budgets', () => {
  const swText = fs.readFileSync(path.join(GAME_DIR, 'service-worker.js'), 'utf8');
  const mainText = fs.readFileSync(path.join(GAME_DIR, 'src', 'tour-main.js'), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(path.join(GAME_DIR, 'manifest.webmanifest'), 'utf8'));

  // Strictly scoped to './' (monster-world-tour/ only). updateViaCache none so a bump is seen on reload.
  assert.match(mainText, /register\(\s*['"]\.\/service-worker\.js['"]\s*,\s*\{\s*scope:\s*['"]\.\/['"]\s*,\s*updateViaCache:\s*['"]none['"]\s*\}\s*\)/);
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './play.html');

  // Versioned cache names & old-cache cleanup restricted to mwt-*
  assert.match(swText, /const CACHE_VERSION = ['"]v\d+['"]/);
  assert.match(swText, /const CACHE_PREFIX = ['"]mwt-['"]/);
  assert.match(swText, /key\.startsWith\(CACHE_PREFIX\) && !ACTIVE_CACHES\.has\(key\)/);

  // Never touches localStorage / sessionStorage (strip comments before checking executable code)
  const swCode = swText.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(swCode, /\blocalStorage\b/);
  assert.doesNotMatch(swCode, /\bsessionStorage\b/);

  // Never caches broken responses or a followed redirect (302 that landed on 200)
  assert.match(swText, /response\.redirected === true/);
  assert.match(swText, /response\.ok && response\.status === 200 && response\.type === ['"]basic['"]/);
  assert.match(swText, /self\.skipWaiting\(\)/);
  assert.match(swText, /self\.clients\.claim\(\)/);
  // Live shell files are not rewritten in place; a bump uses the next cache name.
  assert.doesNotMatch(swText, /Refresh silently in background/);

  // Every SHELL_URLS entry exists on disk and fits well inside < 3 MB boot cap
  const match = swText.match(/const SHELL_URLS = \[([\s\S]*?)\];/);
  assert.ok(match, 'SHELL_URLS array not found in sw.js');
  const shellUrls = [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(shellUrls.length >= 20, 'Expected full shell precache list');

  let shellBytes = 0;
  for (const rel of shellUrls) {
    assert.ok(rel.startsWith('./'), `SHELL_URLS entry must be relative to ./ scope: ${rel}`);
    const full = path.resolve(GAME_DIR, rel);
    assert.ok(fs.existsSync(full), `Missing precache shell file: ${rel}`);
    shellBytes += fs.statSync(full).size;
  }
  assert.ok(shellBytes < 3 * 1024 * 1024, `Boot shell bytes (${shellBytes}) exceeded 3 MB cap`);

  // Every ES module transitively imported by src/tour-main.js must be in SHELL_URLS (prevents offline reload breakage)
  const importedModules = new Set();
  const walkImports = (rel) => {
    const full = path.resolve(GAME_DIR, rel);
    const norm = './' + path.relative(GAME_DIR, full).split(path.sep).join('/');
    if (importedModules.has(norm)) return;
    importedModules.add(norm);
    const src = fs.readFileSync(full, 'utf8');
    for (const im of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const target = path.resolve(path.dirname(full), im[1]);
      walkImports(path.relative(GAME_DIR, target));
    }
  };
  walkImports('src/tour-main.js');
  const shellSet = new Set(shellUrls);
  for (const mod of importedModules) {
    assert.ok(shellSet.has(mod), `Imported module missing from sw.js SHELL_URLS: ${mod}`);
  }

  // Shell + ALL runtime assets (flags + logos) must stay <= 14 MB total offline cap
  const allAssets = walkFiles(path.join(GAME_DIR, 'assets'));
  const assetBytes = allAssets.reduce((sum, f) => sum + fs.statSync(f).size, 0);
  const maxOfflineBytes = shellBytes + assetBytes;
  assert.ok(maxOfflineBytes <= 14 * 1024 * 1024, `Max offline bytes (${maxOfflineBytes}) exceeded 14 MB cap`);
});

test('Chunk 6 first mute tap is silent and a followed redirect is not cacheable', () => {
  const audio = fs.readFileSync(path.join(GAME_DIR, 'src', 'audio-roar.js'), 'utf8');
  const main = fs.readFileSync(path.join(GAME_DIR, 'src', 'tour-main.js'), 'utf8');
  const roarBlock = audio.slice(audio.indexOf('function unlockAndRoar'));
  assert.match(roarBlock, /if\s*\(\s*!muted\s*\)\s*\{[\s\S]*?synthesizeRoar\(/);
  assert.match(main, /skipMuteClick/);
  assert.match(main, /muteButtonFromEvent/);
  const html = fs.readFileSync(path.join(GAME_DIR, 'play.html'), 'utf8');
  assert.match(html, /mwt_sw_reload/);
  const inline = html.slice(html.indexOf('<script>'), html.indexOf('</script>'));
  assert.doesNotMatch(inline, /localStorage/);
  assert.doesNotMatch(inline, /mwt_save_v1/);
});

test('Chunk 6 root Games hub tile & AGENTS.md SW versioning rule', () => {
  const hubHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
  assert.match(
    hubHtml,
    /<div class="grid-container">[\s\S]*<a\s+href="monster-world-tour\/play\.html"\s+class="grid-item">[^<]*Monster World Tour[^<]*<\/a>[\s\S]*<\/div>/
  );

  const agentsMd = fs.readFileSync(path.join(REPO_ROOT, 'AGENTS.md'), 'utf8');
  assert.match(agentsMd, /CACHE_VERSION/i);
  assert.match(agentsMd, /localStorage/i);
});
