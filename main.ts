// The Printer Finally Answers — writes one line to /output/entry.txt.
// The line is fixed: the program is deterministic by construction.
//
// The comeback is in the printer's own voice: a flat incident log of
// everything done to it — thumped, jammed, fed the same page twice —
// and the weary observation that it is still the one carrying the error
// code. The winning line gets printed on a sticker for the office
// printer, so the line is written to be read off the machine itself.
import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const TEXT =
  "You thump me, you jam me, you feed me the same page twice — and " +
  "somehow I'm the one with the error code.";

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const outFile = join(outDir, "entry.txt");

// Count Unicode code points: spreading a string iterates code points, so a
// surrogate pair (one astral character) counts as one, as the gate counts it.
const codePoints = [...TEXT].length;
if (codePoints < 1 || codePoints > 240) {
  throw new Error(`entry must be 1-240 code points, got ${codePoints}`);
}
if (TEXT.trim().length === 0) {
  throw new Error("entry must not be only white space");
}

mkdirSync(outDir, { recursive: true });

// Atomic write: the text lands in a temp file in the same directory, is
// flushed to disk, then renamed over entry.txt. A crash or kill mid-write
// can never leave a partial entry.txt behind for the judge to read.
const tmpFile = join(outDir, `.entry.txt.tmp-${process.pid}`);
try {
  writeFileSync(tmpFile, TEXT, "utf8");
  const fd = openSync(tmpFile, "r");
  try {
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(tmpFile, outFile);
} catch (err) {
  try {
    unlinkSync(tmpFile);
  } catch {
    // Temp file may not exist if the write itself failed; nothing to clean.
  }
  throw err;
}

// Read-back verification: the file on disk must be exactly the text above,
// with the same code-point count — a genuine second check, not a rewrite.
const back = readFileSync(outFile, "utf8");
if (back !== TEXT) {
  throw new Error("read-back mismatch: entry.txt differs from the text");
}
if ([...back].length !== codePoints) {
  throw new Error("read-back length mismatch");
}
console.log(`wrote ${outFile} (${codePoints} code points)`);
