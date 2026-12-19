// Run with: node --test
// Small checks for the helpers behind the track table and the balancing step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const NB = createRequire(import.meta.url)('../core.js');
const notes = (...pitches) => pitches.map((pitch) => ({ pitch }));

// ------------------------------------------------------------------ octave balancing
test('bestOctave shifts a part into the instrument range', () => {
  // harp plays MIDI 54..78
  assert.equal(NB.bestOctave({ notes: notes(42, 50, 60) }, 'harp'), 1);
  assert.equal(NB.bestOctave({ notes: notes(90, 95) }, 'harp'), -2);
  assert.equal(NB.bestOctave({ notes: notes(66, 70) }, 'harp'), 0);
});

test('bestOctave keeps no shift when no octave does better', () => {
  // 54 and 100 are too far apart: every shift leaves at least one note outside
  assert.equal(NB.bestOctave({ notes: notes(54, 100) }, 'harp'), 0);
  assert.equal(NB.bestOctave({ notes: [] }, 'harp'), 0);
});

test('bestOctave leaves percussion and unknown instruments alone', () => {
  assert.equal(NB.bestOctave({ notes: notes(20, 21) }, 'basedrum'), 0);
  assert.equal(NB.bestOctave({ notes: notes(20, 21) }, 'not_an_instrument'), 0);
});

test('outOfRangeCount counts notes outside the range after the octave shift', () => {
  const part = { kind: 'midi', isDrum: false, instrument: 'harp', octave: 0, notes: notes(53, 54, 78, 79) };
  assert.equal(NB.outOfRangeCount(part), 2);
  assert.equal(NB.outOfRangeCount({ ...part, octave: -1, notes: notes(60, 70, 90) }), 1);
});

test('outOfRangeCount ignores drums, percussion and NBS parts', () => {
  const far = notes(0, 127);
  assert.equal(NB.outOfRangeCount({ kind: 'midi', isDrum: true, instrument: 'harp', octave: 0, notes: far }), 0);
  assert.equal(NB.outOfRangeCount({ kind: 'midi', isDrum: false, instrument: 'snare', octave: 0, notes: far }), 0);
  assert.equal(NB.outOfRangeCount({ kind: 'nbs', notes: far }), 0);
});

// ------------------------------------------------------------------ lanes
test('lanesNeeded uses the top position only when it is allowed', () => {
  const harp = (k) => Array.from({ length: k }, () => ({ inst: 'harp' }));
  // one lane holds 2 side note blocks, plus 1 on top for blocks that can be powered
  assert.equal(NB.lanesNeeded(harp(3), true), 1);
  assert.equal(NB.lanesNeeded(harp(3), false), 2);
  assert.equal(NB.lanesNeeded(harp(4), true), 2);
  // glass (hi-hat) cannot be powered, so it never sits on top
  assert.equal(NB.lanesNeeded([{ inst: 'hat' }, { inst: 'hat' }, { inst: 'hat' }], true), 2);
  assert.equal(NB.lanesNeeded([], true), 1);
});

// ------------------------------------------------------------------ export and labels
test('stateString sorts block properties', () => {
  assert.equal(NB.stateString({ name: 'minecraft:dirt', props: null }), 'minecraft:dirt');
  assert.equal(
    NB.stateString({ name: 'minecraft:note_block', props: { powered: 'false', note: '5', instrument: 'harp' } }),
    'minecraft:note_block[instrument=harp,note=5,powered=false]',
  );
});

test('track labels name the channel, the GM family and the NBS instruments', () => {
  try {
    NB.setLang('en');
    assert.equal(NB.partSub({ kind: 'midi', ch: 1, program: 33 }), 'Channel 2 · Bass #33');
    assert.equal(NB.partSub({ kind: 'nbs', notes: [{ inst: 'harp' }, { inst: 'bass' }, { inst: 'harp' }] }), 'Harp / Piano, Bass');
    assert.equal(NB.gridName(3), '1/8 triplets');
    // a grid that is not in the list falls back to a plain fraction
    assert.equal(NB.gridName(5), '1/20');
  } finally { NB.setLang('vi'); }
});
