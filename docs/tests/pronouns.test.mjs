import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');

function getScopedFiles() {
  const decisionsDir = path.join(REPO_ROOT, 'docs', 'decisions');
  const decisionFiles = fs.readdirSync(decisionsDir)
    .filter((name) => name.endsWith('.md'))
    .sort()
    .map((name) => path.join('docs', 'decisions', name));

  return [
    'AGENTS.md',
    path.join('docs', 'monster-world-tour', 'PLAN.md'),
    ...decisionFiles,
  ];
}

test('AGENTS.md states Gal and Daniel pronouns explicitly', () => {
  const agentsText = fs.readFileSync(path.join(REPO_ROOT, 'AGENTS.md'), 'utf8');
  assert.match(agentsText, /Gal is a boy \(he\/him\)\./);
  assert.match(agentsText, /Daniel is a boy \(he\/him\)\./);
});

test('Docs and AGENTS.md never refer to Gal with she/her/hers', () => {
  const files = getScopedFiles();
  assert.ok(files.length >= 3, 'Expected AGENTS.md, PLAN.md, and docs/decisions/*');

  const galRegex = /\bGal\b/g;
  const wrongPronounRegex = /\b(she|her|hers)\b/i;
  const violations = [];

  for (const relPath of files) {
    const fullPath = path.join(REPO_ROOT, relPath);
    const text = fs.readFileSync(fullPath, 'utf8');
    const lines = text.split(/\r?\n/);

    // Check any single line/paragraph mentioning Gal
    lines.forEach((line, idx) => {
      if (/\bGal\b/.test(line) && wrongPronounRegex.test(line)) {
        violations.push(`${relPath}:${idx + 1} -> ${line.trim()}`);
      }
    });

    // Check +/- 200-char context windows around every occurrence of Gal (catches multi-line paragraphs)
    let match;
    while ((match = galRegex.exec(text)) !== null) {
      const start = Math.max(0, match.index - 200);
      const end = Math.min(text.length, match.index + 200);
      const snippet = text.slice(start, end);
      const bad = snippet.match(wrongPronounRegex);
      if (bad) {
        const lineNum = text.slice(0, match.index).split(/\r?\n/).length;
        violations.push(`${relPath}:${lineNum} (near "Gal", found "${bad[0]}")`);
      }
    }
  }

  assert.deepEqual(violations, [], `Found female pronouns near Gal:\n${violations.join('\n')}`);
});
