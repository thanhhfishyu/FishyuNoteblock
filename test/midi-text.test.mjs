// Run with: node --test
// Track names in MIDI files: UTF-8 (Vietnamese and other non-Latin names) and older Latin-1 files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { makeMidi } from './helpers.mjs';

const NB = createRequire(import.meta.url)('../core.js');
const oneNote = [{ beat: 0, pitch: 60 }];

test('UTF-8 track names are read correctly', () => {
  for (const name of ['Đàn piano', 'Sáo trúc', 'ピアノ', 'Lead']) {
    const song = NB.parseMidi(makeMidi([{ name, ch: 0, notes: oneNote }]));
    assert.equal(song.parts[0].name, name);
  }
});

test('Latin-1 track names from older files still load', () => {
  const buf = new Uint8Array(makeMidi([{ name: 'Cafe', ch: 0, notes: oneNote }]));
  // swap the "e" of Cafe for 0xE9, which is "é" in Latin-1 and not valid UTF-8 on its own
  const at = buf.findIndex((b, i) => b === 0x43 && buf[i + 1] === 0x61 && buf[i + 2] === 0x66 && buf[i + 3] === 0x65);
  assert.ok(at > 0);
  buf[at + 3] = 0xe9;
  assert.equal(NB.parseMidi(buf.buffer).parts[0].name, 'Café');
});

test('a track without a name gets a numbered one', () => {
  const song = NB.parseMidi(makeMidi([{ ch: 0, notes: oneNote }]));
  // the test files keep tempo in track 1, so the notes are in track 2
  assert.equal(song.parts[0].name, 'Track 2');
});
