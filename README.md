# WordFrequencySprint

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/nonicon/WordFrequencySprint/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/nonicon/WordFrequencySprint/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

The ten most frequent lowercase words in a text, found as fast as Node's
standard library allows.

## What it does

`main.ts` reads the single test file from the input directory
(`/input/<id>.in`, or `$MAKEFUN_INPUT_DIR` when set) and writes the answer
to the matching file in the output directory (`/output/<id>.out`, or
`$MAKEFUN_OUTPUT_DIR`). The input is ASCII text: lowercase words (`a` to
`z`) separated by whitespace (spaces, tabs, LFs and CRs, in any runs,
including at either end of the file). The output lists the ten most
frequent words, one per line as `<word> <count>`, ordered by count
descending and then by word in ascending lexicographic order. With fewer
than ten distinct words, all of them are listed.

## How it is fast

- **One pass over the bytes.** The file is read once as a `Buffer` and
  scanned byte by byte. No word string is allocated while counting, and
  there is no regular expression or splitting step.
- **A hash table over the raw bytes.** Words are counted in a custom
  open-addressing table. Each entry remembers the offset and length of a
  word's first occurrence, its count and its hash, so a repeat is
  recognised by comparing bytes in place inside the original buffer. The
  full word is always compared — never just its hash — so different words
  that share a hash are still counted separately, and words of any length
  (including thousands of letters) work.
- **Native comparison for long words.** Words longer than twelve letters
  are compared with `Buffer.compare`, a native memcmp, instead of a
  JavaScript loop.
- **No full sort.** The top ten are selected in a single pass over the
  distinct words, keeping a sorted list of at most ten. Once the list is
  full, words below the tenth count are skipped outright, and ties at the
  tenth count are settled by comparing the words' bytes, so the
  lexicographic tie-break is exact.
- **Counts in a typed array.** Counts live in an `Int32Array`, so counts
  well past 65,535 are exact, and words such as `constructor` need no
  special casing.

## Running it

Node.js 22 or later, standard library only, nothing to install:

```sh
MAKEFUN_INPUT_DIR=/path/to/input MAKEFUN_OUTPUT_DIR=/path/to/output node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
