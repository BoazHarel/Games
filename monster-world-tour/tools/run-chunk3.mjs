#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');

function runStep(label, cmd, args) {
  console.log(`\n=== ${label} ===`);
  const res = spawnSync(cmd, args, { cwd: REPO_ROOT, stdio: 'inherit' });
  if (res.status !== 0) {
    process.exit(res.status || 1);
  }
}

runStep('1/2 Node unit tests (Chunk 1 + Chunk 3)', 'node', [
  '--test',
  'monster-world-tour/tools/sim.test.mjs',
  'monster-world-tour/tools/chunk3.test.mjs',
]);

runStep('2/2 Playwright smoke, audio-unlock, Android emulation & screenshots', 'node', [
  'monster-world-tour/tools/smoke-chunk3.mjs',
  '--screenshots',
  'monster-world-tour/proof/chunk3',
  '--log',
  'monster-world-tour/proof/chunk3/smoke.log',
]);

console.log('\nALL CHUNK 3 AUTOMATED TESTS PASSED.');
