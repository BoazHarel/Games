import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

// Gal is a boy. A female pronoun counts only when he is the nearest person
// or animal it can attach to. Roxy, Oren, and animals keep their own she/her.
// The walk stays inside monster-world-tour/ and skips this file's fixtures.
// docs/ and discovery-room/ are out of scope.

const SELF = resolve(fileURLToPath(import.meta.url));
const MWT_ROOT = resolve(dirname(SELF), "..");
const NOUN_WINDOW = 12;
const PRONOUN_LOOKAHEAD = 8;

const WORD = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;
const SENTENCE = /[^.!?\n]*[.!?]+|[^.!?\n]+/g;

const OTHER_SUBJECTS = new Set([
  "roxy", "oren", "daniel", "boaz", "piper",
  "mother", "mama", "mom", "father", "dad",
  "rabbit", "bunny", "hen", "chick", "cow", "calf", "goose", "gosling",
  "horse", "foal", "giraffe", "cat", "kitten", "sheep", "lamb",
  "elephant", "deer", "fawn", "camel", "goat", "bird", "songbird",
  "puppy", "dog", "pig", "piglet", "hippo", "zebra", "lion", "monkey",
  "parrot", "chameleon", "lemur", "orangutan", "peacock", "donkey",
  "rooster", "scarecrow", "teddy", "otter", "beaver", "fish", "frog",
  "duck", "whale", "bee", "butterfly", "turtle", "crab",
]);

const SKIP_DIRS = new Set([".git", "node_modules"]);
const BINARY_EXT = new Set([
  ".webp", ".png", ".jpg", ".jpeg", ".gif", ".ico", ".mp3", ".mp4", ".webm",
  ".wav", ".ogg", ".woff", ".woff2", ".ttf", ".otf", ".eot", ".glb", ".gltf",
  ".zip", ".gz", ".pdf", ".wasm", ".bin",
]);

function isGal(word) {
  return /^Gal(?:['’]s)?$/.test(word);
}

function isFemalePronoun(word) {
  const low = word.toLowerCase().replaceAll("’", "'");
  return low === "she" || low === "her" || low === "hers" || low === "herself"
    || low === "she's" || low === "she'd" || low === "she'll";
}

function isFemaleNoun(word) {
  const low = word.toLowerCase();
  return low === "girl" || low === "girls" || low === "daughter" || low === "daughters";
}

function isOtherSubject(word) {
  const low = word.replace(/['’]s$/i, "").toLowerCase();
  if (OTHER_SUBJECTS.has(low)) return true;
  if (low.endsWith("ies") && OTHER_SUBJECTS.has(`${low.slice(0, -3)}y`)) return true;
  if (low.endsWith("es") && OTHER_SUBJECTS.has(low.slice(0, -2))) return true;
  if (low.endsWith("s") && OTHER_SUBJECTS.has(low.slice(0, -1))) return true;
  return false;
}

function wordsOf(text, base) {
  const words = [];
  for (const match of text.matchAll(WORD)) {
    words.push({ word: match[0], index: base + match.index });
  }
  return words;
}

function galAhead(words, index, limit) {
  const end = Math.min(words.length, index + 1 + limit);
  for (let i = index + 1; i < end; i++) {
    if (isOtherSubject(words[i].word)) return false;
    if (isGal(words[i].word)) return true;
  }
  return false;
}

function collect(words, inheritGal) {
  const hits = [];
  let last = inheritGal ? "gal" : null;
  const galAt = [];
  for (let i = 0; i < words.length; i++) {
    const token = words[i];
    if (isGal(token.word)) {
      last = "gal";
      galAt.push(i);
      continue;
    }
    if (isOtherSubject(token.word)) {
      last = "other";
      continue;
    }
    if (isFemaleNoun(token.word)) {
      const nearGal = galAt.some((at) => Math.abs(at - i) <= NOUN_WINDOW) || galAhead(words, i, NOUN_WINDOW);
      if (nearGal) hits.push(token);
      continue;
    }
    if (!isFemalePronoun(token.word)) continue;
    if (last === "gal") {
      hits.push(token);
      continue;
    }
    const otherBefore = words.slice(0, i).some((item) => isOtherSubject(item.word));
    if (!otherBefore && galAhead(words, i, PRONOUN_LOOKAHEAD)) hits.push(token);
  }
  const endedOnGal = last === "gal" && galAt.length > 0;
  return { hits, endedOnGal };
}

function findGalFemalePronouns(text) {
  const hits = [];
  let inheritGal = false;
  for (const match of text.matchAll(SENTENCE)) {
    const words = wordsOf(match[0], match.index);
    if (words.length === 0) continue;
    const found = collect(words, inheritGal);
    inheritGal = found.endedOnGal;
    hits.push(...found.hits);
  }
  return hits;
}

function lineAt(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function excerptAt(text, index) {
  const start = Math.max(0, index - 48);
  const end = Math.min(text.length, index + 48);
  return text.slice(start, end).replace(/\s+/g, " ").trim();
}

function readText(file) {
  if (BINARY_EXT.has(extname(file).toLowerCase())) return null;
  const buf = readFileSync(file);
  if (buf.includes(0)) return null;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return null;
  }
}

function walk(dir, visit) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walk(join(dir, entry.name), visit);
      continue;
    }
    if (!entry.isFile()) continue;
    visit(join(dir, entry.name));
  }
}

function scanMonsterWorldTourForGalFemalePronouns(root) {
  const hits = [];
  walk(root, (file) => {
    if (resolve(file) === SELF) return;
    const text = readText(file);
    if (text == null || !text.includes("Gal")) return;
    for (const hit of findGalFemalePronouns(text)) {
      hits.push({
        file: relative(root, file).split(sep).join("/"),
        line: lineAt(text, hit.index),
        word: hit.word,
        excerpt: excerptAt(text, hit.index),
      });
    }
  });
  hits.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  return hits;
}

function hitWords(hits) {
  return hits.map((hit) => hit.word);
}

function formatHit(hit) {
  return `${hit.file}:${hit.line} ${hit.word}: ${hit.excerpt}`;
}

test("Gal female-pronoun heuristic flags a wrong pronoun and ignores unrelated ones", () => {
  assert.deepEqual(hitWords(findGalFemalePronouns("Gal loves her trucks.")), ["her"]);
  assert.deepEqual(hitWords(findGalFemalePronouns("Gal loves logos. She points at the badge.")), ["She"]);
  assert.deepEqual(hitWords(findGalFemalePronouns("Gal did it himself and then herself.")), ["herself"]);
  assert.deepEqual(hitWords(findGalFemalePronouns("The logos are hers, says Gal.")), ["hers"]);
  assert.deepEqual(hitWords(findGalFemalePronouns("Gal is a girl.")), ["girl"]);
  assert.deepEqual(hitWords(findGalFemalePronouns("Boaz's daughter Gal loves cars.")), ["daughter"]);
  assert.deepEqual(hitWords(findGalFemalePronouns("Roxy cleans her dock while Gal watches.")), []);
  assert.deepEqual(hitWords(findGalFemalePronouns("A gentle mother rabbit watches her little bunny while Gal claps.")), []);
  assert.deepEqual(hitWords(findGalFemalePronouns("Oren ties her shoe and Gal waits.")), []);
  assert.deepEqual(hitWords(findGalFemalePronouns("Gal opens the shell cache.")), []);
  assert.deepEqual(hitWords(findGalFemalePronouns("A Galaxy shines and she is bright.")), []);
  assert.deepEqual(hitWords(findGalFemalePronouns("Daniel and Gal explore the room.")), []);
});

test("monster-world-tour text does not refer to Gal with female pronouns", () => {
  const own = findGalFemalePronouns(readFileSync(SELF, "utf8"));
  assert.ok(own.length > 0, "fixture strings must stay detectable so the skip is doing the work");
  const hits = scanMonsterWorldTourForGalFemalePronouns(MWT_ROOT);
  assert.equal(hits.some((hit) => hit.file.endsWith("gal-pronouns.test.js")), false);
  assert.equal(hits.length, 0, hits.map(formatHit).join("\n"));
});
