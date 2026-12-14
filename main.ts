// WordFrequencySprint: the ten most frequent lowercase words in a text.
//
// The input is ASCII text made of lowercase words (a-z) separated by
// whitespace (spaces, tabs, LFs and CRs). The answer is the ten words with
// the highest counts, one per line as "<word> <count>", ordered by count
// descending and then by word in ascending lexicographic (byte) order.
//
// Speed notes:
// - The file is read once as a Buffer and scanned byte by byte; no word
//   string is ever allocated while counting.
// - Words are counted in a custom open-addressing hash table. Each entry
//   stores the offset and length of the word's first occurrence, its count
//   and its hash, so a repeat is recognised by comparing bytes in place.
//   The full word is always compared, never just its hash, so distinct
//   words that happen to share a hash are still counted separately.
// - Long words are compared with Buffer.compare (a native memcmp) instead
//   of a JavaScript loop.
// - The top ten are selected in one pass over the distinct words, keeping
//   only a ten-element list; the distinct words are never fully sorted.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The input directory holds exactly one test file, "<id>.in".
const names = readdirSync(inputDir);
let inputName = names[0];
for (const name of names) {
  if (name.endsWith(".in")) {
    inputName = name;
    break;
  }
}
const buf = readFileSync(inputDir + "/" + inputName);
const n = buf.length;

// Hash table sizing: start with one slot per eight input bytes, which is
// near the distinct-word count of prose-like text, and grow (rehashing
// from the stored hashes) whenever the load factor passes one half, which
// keeps probe chains short even when almost every word is distinct.
let cap = 8192;
while (cap < n / 8 && cap < 262144) cap <<= 1;
let mask = cap - 1;
let slots = new Int32Array(cap); // entry index + 1, 0 means empty

// Entries are packed four to a word in one typed array for cache locality:
// [offset, length, count, hash]. The entry array grows on its own schedule,
// separately from the slot array, so a large slot table does not force a
// large entry allocation when there are few distinct words.
let entryCap = cap < 32768 ? cap : 32768;
let entries = new Int32Array(entryCap * 4);
let distinct = 0;

function growSlots() {
  cap <<= 1;
  mask = cap - 1;
  slots = new Int32Array(cap);
  for (let e = 0; e < distinct; e++) {
    const h = entries[e * 4 + 3] >>> 0;
    let idx = (h ^ (h >>> 16)) & mask;
    while (slots[idx] !== 0) idx = (idx + 1) & mask;
    slots[idx] = e + 1;
  }
}

let i = 0;
while (i < n) {
  let c = buf[i];
  if (c < 97 || c > 122) {
    i++;
    continue;
  }
  // Scan one word, hashing its bytes as they pass. Reading past the end of
  // the buffer yields undefined, which fails the letter test, so a word at
  // the very end of the file needs no special case.
  const start = i;
  let h = 0;
  do {
    h = (Math.imul(h, 31) + c) | 0;
    c = buf[++i];
  } while (c >= 97 && c <= 122);
  const len = i - start;
  i++; // skip the single delimiter the scan stopped on, if there is one
  const hash = (h ^ len) >>> 0;

  let idx = ((hash ^ (hash >>> 16)) >>> 0) & mask;
  for (;;) {
    const slot = slots[idx];
    if (slot === 0) {
      if (distinct === entryCap) {
        const bigger = new Int32Array(entryCap * 8);
        bigger.set(entries);
        entries = bigger;
        entryCap <<= 1;
      }
      const e = distinct++;
      const b = e * 4;
      slots[idx] = e + 1;
      entries[b] = start;
      entries[b + 1] = len;
      entries[b + 2] = 1;
      entries[b + 3] = hash | 0;
      if (distinct * 2 > cap) growSlots();
      break;
    }
    const b = (slot - 1) * 4;
    if ((entries[b + 3] >>> 0) === hash && entries[b + 1] === len) {
      const off = entries[b];
      let equal = true;
      if (len > 12) {
        equal = buf.compare(buf, off, off + len, start, start + len) === 0;
      } else {
        for (let k = 0; k < len; k++) {
          if (buf[off + k] !== buf[start + k]) {
            equal = false;
            break;
          }
        }
      }
      if (equal) {
        entries[b + 2]++;
        break;
      }
    }
    idx = (idx + 1) & mask;
  }
}

// Select the top ten in one pass over the distinct words. The list stays
// sorted by count descending, then word ascending; once it holds ten
// words, anything below the tenth count is skipped without a comparison,
// and ties at the tenth count are settled by comparing the words' bytes.
const top: number[][] = [];
let worstCount = -1;
for (let e = 0; e < distinct; e++) {
  const b = e * 4;
  const off = entries[b];
  const len = entries[b + 1];
  const count = entries[b + 2];
  if (top.length === 10 && count < worstCount) continue;
  let pos = top.length;
  while (pos > 0) {
    const prev = top[pos - 1];
    if (count > prev[2]) {
      pos--;
      continue;
    }
    if (count === prev[2]) {
      const shared = len < prev[1] ? len : prev[1];
      let cmp = 0;
      for (let k = 0; k < shared; k++) {
        const diff = buf[off + k] - buf[prev[0] + k];
        if (diff !== 0) {
          cmp = diff;
          break;
        }
      }
      if (cmp === 0) cmp = len - prev[1];
      if (cmp < 0) {
        pos--;
        continue;
      }
    }
    break;
  }
  if (pos < 10) {
    top.splice(pos, 0, [off, len, count]);
    if (top.length > 10) top.length = 10;
    if (top.length === 10) worstCount = top[9][2];
  }
}

let out = "";
for (const [off, len, count] of top) {
  out += buf.toString("latin1", off, off + len) + " " + count + "\n";
}

const outputName = inputName.endsWith(".in")
  ? inputName.slice(0, -3) + ".out"
  : inputName + ".out";
try {
  writeFileSync(outputDir + "/" + outputName, out);
} catch {
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(outputDir + "/" + outputName, out);
}
