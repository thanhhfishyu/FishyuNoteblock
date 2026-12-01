// Run with: node --test
// End-to-end checks: parse -> balance -> layout -> redstone simulation -> export -> read back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { makeMidi, makeNbs, readNbt, decodeLitematic, decodeSchem } from './helpers.mjs';

const NB = createRequire(import.meta.url)('../core.js');

// Same steps the page runs in compute().
function build(song, opts = {}) {
  const { tempo = 100, transpose = 0, lanes = 'auto', top = true, stack = false, mode = 'square', maxX = 0, maxZ = 0, maxY = 0 } = opts;
  const b = NB.buildSlots(song, { tempo, transpose });
  let n = lanes;
  if (n === 'auto') { let need = 1; b.slots.forEach((s) => { need = Math.max(need, NB.lanesNeeded(s.notes, top)); }); n = Math.min(3, need); }
  const lay = NB.autoLayout(b.slots, { lanes: n, top, stack, mode, maxX, maxZ, maxY });
  return { ...b, lay };
}

function assertBuildOk(song, opts, label) {
  const { slots, lay } = build(song, opts);
  assert.ok(slots.length > 0, `${label}: no slots`);
  assert.ok(lay && !lay.error, `${label}: layout failed (${lay && lay.error})`);
  const v = NB.verify(lay, slots);
  assert.ok(v.ok, `${label}: redstone check failed ${JSON.stringify({ errors: v.errors, bad: v.bad, missing: v.missing, multi: v.multi, blocked: v.blocked, extraHits: v.extraHits })}`);
  if (opts.mode === 'limit') {
    assert.ok(lay.size.x <= opts.maxX && lay.size.y <= opts.maxY && lay.size.z <= opts.maxZ, `${label}: size ${JSON.stringify(lay.size)} exceeds limit`);
  }
  return { slots, lay };
}

// ------------------------------------------------------------------ songs
const melody = makeMidi([{
  name: 'Lead', ch: 0, prog: 0,
  // two octaves up and down, plus notes far outside the harp range
  notes: [...Array(32).keys()].map((i) => ({ beat: i / 2, pitch: 48 + ((i * 5) % 40) })),
}]);

const chords = makeMidi([
  { name: 'Piano', ch: 0, prog: 0, notes: [...Array(16).keys()].flatMap((i) => [60, 64, 67, 72].map((p) => ({ beat: i, pitch: p + (i % 4) }))) },
  { name: 'Bass', ch: 1, prog: 33, notes: [...Array(16).keys()].map((i) => ({ beat: i, pitch: 36 + (i % 5) })) },
  { name: 'Strings', ch: 2, prog: 48, notes: [...Array(16).keys()].flatMap((i) => [76, 79].map((p) => ({ beat: i, pitch: p }))) },
]);

const drums = makeMidi([
  { name: 'Drums', ch: 9, notes: [...Array(32).keys()].map((i) => ({ beat: i / 2, pitch: [36, 38, 42, 46, 49][i % 5] })) },
  { name: 'Lead', ch: 0, prog: 80, notes: [...Array(16).keys()].map((i) => ({ beat: i, pitch: 60 + i })) },
]);

const tempoChange = makeMidi([
  { name: 'Lead', ch: 0, prog: 0, notes: [...Array(24).keys()].map((i) => ({ beat: i / 2, pitch: 60 + (i % 12) })) },
], { bpm: [{ beat: 0, bpm: 100 }, { beat: 6, bpm: 150 }] });

const longSong = makeMidi([
  { name: 'Lead', ch: 0, prog: 0, notes: [...Array(240).keys()].map((i) => ({ beat: i / 2, pitch: 60 + ((i * 7) % 24) })) },
  { name: 'Bass', ch: 1, prog: 33, notes: [...Array(60).keys()].map((i) => ({ beat: i * 2, pitch: 40 + (i % 7) })) },
]);

const nbs = makeNbs([...Array(40).keys()].flatMap((i) => [
  { tick: i * 2, layer: 0, ins: i % 16, key: 33 + (i % 25) },
  ...(i % 4 === 0 ? [{ tick: i * 2, layer: 1, ins: 1, key: 40 }] : []),
]), { tempo: 10, layers: 2 });

// ------------------------------------------------------------------ parsing
test('parseMidi reads tracks, programs and drums', () => {
  const s = NB.parseMidi(drums);
  assert.equal(s.kind, 'midi');
  const d = s.parts.find((p) => p.isDrum);
  assert.ok(d, 'drum part found');
  assert.equal(d.notes.length, 32);
  const lead = s.parts.find((p) => !p.isDrum);
  assert.equal(lead.program, 80);
  assert.equal(lead.notes.length, 16);
});

test('parseMidi applies tempo changes', () => {
  const s = NB.parseMidi(tempoChange);
  const t = s.parts[0].notes.map((n) => n.t);
  // first 12 notes at 100 bpm (0.3 s per half beat), the rest at 150 bpm (0.2 s)
  assert.ok(Math.abs(t[1] - t[0] - 0.3) < 1e-6);
  assert.ok(Math.abs(t[13] - t[12] - 0.2) < 1e-6);
});

test('parseMidi rejects non-MIDI data', () => {
  assert.throws(() => NB.parseMidi(new Uint8Array(32).buffer));
});

test('parseNbs reads notes, layers and instruments', () => {
  const s = NB.parseNbs(nbs);
  assert.equal(s.kind, 'nbs');
  assert.equal(s.title, 'Test');
  assert.equal(s.parts.length, 2);
  assert.equal(s.parts[0].notes.length, 40);
  assert.equal(s.parts[1].notes.length, 10);
  assert.deepEqual(new Set(s.parts[0].notes.map((n) => n.inst)), new Set(NB.INST_ORDER));
});

// ------------------------------------------------------------------ balancing
test('buildSlots keeps every note inside 0..24 clicks', () => {
  for (const buf of [melody, chords, drums, longSong]) {
    const { slots } = NB.buildSlots(NB.parseMidi(buf), { tempo: 100, transpose: 0 });
    for (const s of slots) for (const n of s.notes) {
      assert.ok(n.click >= 0 && n.click <= 24, `click ${n.click}`);
      assert.ok(NB.INST[n.inst], `unknown instrument ${n.inst}`);
    }
  }
});

test('out-of-range notes switch instrument and keep their pitch', () => {
  const song = NB.parseMidi(melody);
  const { slots, swapped } = NB.buildSlots(song, { tempo: 100, transpose: 0 });
  assert.ok(swapped > 0, 'expected some instrument swaps');
  const wanted = song.parts[0].notes.map((n) => n.pitch + 12 * song.parts[0].octave);
  const got = slots.flatMap((s) => s.notes.map((n) => NB.INST[n.inst].low + n.click));
  // every played pitch must be one that was asked for (no silent octave shifts when a swap was possible)
  for (const g of got) assert.ok(wanted.some((w) => w === g || Math.abs(w - g) % 12 === 0), `pitch ${g}`);
});

test('tempo slider scales timing', () => {
  const song = NB.parseMidi(melody);
  const a = NB.buildSlots(song, { tempo: 100 }).slots;
  const b = NB.buildSlots(song, { tempo: 50 }).slots;
  assert.ok(Math.abs(b[b.length - 1].rt - 2 * a[a.length - 1].rt) <= 1);
});

// ------------------------------------------------------------------ layout + redstone simulation
const songs = { melody, chords, drums, tempoChange };
const configs = [];
for (const lanes of [1, 2, 3, 'auto']) for (const top of [true, false]) for (const stack of [false, true]) {
  for (const mode of ['square', 'line']) configs.push({ lanes, top, stack, mode });
}

for (const [name, buf] of Object.entries(songs)) {
  test(`circuit plays on time: ${name} (all lane/top/stack/mode combos)`, () => {
    const song = NB.parseMidi(buf);
    for (const c of configs) assertBuildOk(song, c, `${name} ${JSON.stringify(c)}`);
  });
}

test('circuit plays on time: NBS file', () => {
  const song = NB.parseNbs(nbs);
  for (const c of configs) assertBuildOk(song, c, `nbs ${JSON.stringify(c)}`);
});

test('long song fits a limited area by climbing floors', () => {
  const song = NB.parseMidi(longSong);
  for (const stack of [false, true]) for (const lanes of [1, 2]) {
    const opts = { lanes, top: true, stack, mode: 'limit', maxX: 32, maxZ: 32, maxY: 40 };
    const { lay } = assertBuildOk(song, opts, `long ${JSON.stringify(opts)}`);
    assert.ok(lay.floors > 1, 'expected more than one floor');
  }
});

test('area too small returns a readable error instead of a broken circuit', () => {
  const song = NB.parseMidi(longSong);
  const { lay } = build(song, { lanes: 1, mode: 'limit', maxX: 20, maxZ: 6, maxY: 4 });
  assert.ok(lay && typeof lay.error === 'string');
});

test('note blocks always have air above them', () => {
  const { lay } = build(NB.parseMidi(chords), { lanes: 3, top: true });
  for (const np of lay.notePos) assert.equal(lay.cells.get(`${np.x},${np.y + 1},${np.z}`), undefined);
});

// ------------------------------------------------------------------ export
const meta = { dataVersion: 3955, name: 'Test song', author: 'test', description: 'd' };
const cellsAsStates = (lay) => new Map([...lay.cells].map(([k, b]) => [k, NB.stateString(b)]));

test('litematic round-trips every block', () => {
  for (const [buf, opts] of [[chords, { lanes: 3, top: true }], [longSong, { lanes: 2, mode: 'limit', maxX: 32, maxZ: 32, maxY: 40, stack: true }]]) {
    const { lay } = build(NB.parseMidi(buf), opts);
    const { name, value } = readNbt(NB.toLitematic(lay, meta));
    assert.equal(name, '');
    assert.equal(value.MinecraftDataVersion, 3955);
    assert.equal(value.Metadata.TotalBlocks, lay.cells.size);
    const dec = decodeLitematic(value);
    assert.deepEqual(dec.size, lay.size);
    assert.deepEqual(dec.out, cellsAsStates(lay));
  }
});

test('litematic version follows the data version', () => {
  const { lay } = build(NB.parseMidi(melody));
  assert.equal(readNbt(NB.toLitematic(lay, { ...meta, dataVersion: 3700 })).value.Version, 6);
  assert.equal(readNbt(NB.toLitematic(lay, { ...meta, dataVersion: 4556 })).value.Version, 7);
});

test('schem round-trips every block', () => {
  const { lay } = build(NB.parseMidi(drums), { lanes: 2, top: true, stack: true });
  const { name, value } = readNbt(NB.toSchem(lay, meta));
  assert.equal(name, 'Schematic');
  assert.equal(value.Version, 2);
  assert.equal(value.DataVersion, 3955);
  const dec = decodeSchem(value);
  assert.deepEqual(dec.size, lay.size);
  assert.deepEqual(dec.out, cellsAsStates(lay));
});

// ------------------------------------------------------------------ timing (song ticks per second)
const pct = (song, tps) => 100 * tps / song.timing.tps;

test('NBS timing reports the file tempo', () => {
  const song = NB.parseNbs(makeNbs([{ tick: 0, layer: 0, ins: 0, key: 45 }, { tick: 3, layer: 0, ins: 0, key: 46 }], { tempo: 12.5 }));
  assert.equal(song.timing.source, 'nbs');
  assert.equal(song.timing.tps, 12.5);
});

test('MIDI timing finds BPM and the coarsest grid the notes sit on', () => {
  const eighths = NB.parseMidi(makeMidi([{ ch: 0, notes: [...Array(16).keys()].map((i) => ({ beat: i / 2, pitch: 60 })) }], { bpm: 120 }));
  assert.equal(eighths.timing.bpm, 120);
  assert.equal(eighths.timing.k, 2);
  assert.equal(eighths.timing.tps, 4);
  const triplets = NB.parseMidi(makeMidi([{ ch: 0, notes: [...Array(12).keys()].map((i) => ({ beat: i / 3, pitch: 60 })) }], { bpm: 90 }));
  assert.equal(triplets.timing.k, 3);
  assert.equal(triplets.timing.tps, 4.5);
  assert.equal(triplets.timing.changes, 0);
  assert.equal(NB.parseMidi(tempoChange).timing.changes, 1);
});

test('10 song ticks per second puts every note exactly on a redstone tick', () => {
  const nbsSong = NB.parseNbs(makeNbs([...Array(30).keys()].map((i) => ({ tick: i * 3 + (i % 2), layer: 0, ins: 0, key: 40 + (i % 20) })), { tempo: 12.5 }));
  const midiSong = NB.parseMidi(makeMidi([{ ch: 0, notes: [...Array(32).keys()].map((i) => ({ beat: i / 4, pitch: 60 + (i % 12) })) }], { bpm: 113 }));
  for (const song of [nbsSong, midiSong]) {
    const at10 = NB.buildSlots(song, { tempo: pct(song, 10) });
    assert.equal(at10.offTick, 0);
    // song tick i lands on redstone tick i
    const ticks = song.kind === 'nbs' ? song.parts[0].notes.map((n) => n.tk) : song.parts[0].notes.map((n) => n.tk / song.timing.gridTicks);
    assert.deepEqual(at10.slots.map((s) => s.rt), [...new Set(ticks.map((t) => t - ticks[0]))]);
    // the original speed of these songs does not line up with 0.1 s
    assert.ok(NB.buildSlots(song, { tempo: 100 }).offTick > 0);
  }
});

test('20 song ticks per second rounds notes on odd ticks', () => {
  const song = NB.parseNbs(makeNbs([...Array(20).keys()].map((i) => ({ tick: i, layer: 0, ins: 0, key: 45 })), { tempo: 10 }));
  const at20 = NB.buildSlots(song, { tempo: pct(song, 20) });
  assert.equal(at20.offTick, 10);
  assert.ok(Math.abs(at20.maxOff - 0.05) < 1e-9);
  // a note on every tick at 20 t/s means two notes per redstone tick: the repeated note merges
  assert.equal(at20.merged, 9);
  assert.equal(NB.buildSlots(song, { tempo: pct(song, 10) }).merged, 0);
});

test('quantize snaps off-grid MIDI notes onto the grid', () => {
  // sixteenth notes nudged slightly off the grid, like a live recording
  const song = NB.parseMidi(makeMidi([{ ch: 0, notes: [...Array(32).keys()].map((i) => ({ beat: 1 + i / 4 + (i % 3 - 1) * 0.012, pitch: 60 + (i % 12) })) }], { bpm: 150 }));
  assert.equal(song.timing.k, 4);
  const loose = NB.buildSlots(song, { tempo: pct(song, 10) });
  const tight = NB.buildSlots(song, { tempo: pct(song, 10), quantize: true });
  assert.ok(loose.offTick > 0);
  assert.equal(tight.offTick, 0);
  assert.deepEqual(tight.slots.map((s) => s.rt), [...Array(32).keys()]);
});

// ------------------------------------------------------------------ language
test('messages follow the selected language', () => {
  try {
    NB.setLang('en');
    assert.throws(() => NB.parseMidi(new Uint8Array(32).buffer), /Not a valid MIDI file/);
    assert.equal(NB.instName('snare'), 'Snare drum');
    assert.equal(NB.partSub(NB.parseMidi(drums).parts.find((p) => p.isDrum)), 'Drums (channel 10)');
    const { lay } = build(NB.parseMidi(longSong), { lanes: 1, mode: 'limit', maxX: 20, maxZ: 6, maxY: 4 });
    assert.match(lay.error, /blocks|too long/);
    NB.setLang('vi');
    assert.equal(NB.instName('snare'), 'Trống snare');
    assert.equal(NB.gridName(4), 'móc kép (1/16)');
  } finally { NB.setLang('vi'); }
});
