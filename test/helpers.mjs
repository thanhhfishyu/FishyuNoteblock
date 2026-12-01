// Test helpers: build synthetic MIDI / NBS files and read back NBT output.

// ------------------------------------------------------------------ MIDI writer
const vlq = (v) => {
  if (!(v >= 0)) throw new Error('negative MIDI delta');
  const out = [v & 0x7f];
  while ((v >>= 7)) out.unshift((v & 0x7f) | 0x80);
  return out;
};

/**
 * tracks: [{ name?, ch, prog?, notes: [{ beat, len, pitch, vel? }] }]
 * bpm: number, or [{ beat, bpm }] for tempo changes
 */
export function makeMidi(tracks, { bpm = 120, tpq = 480 } = {}) {
  const u16 = (v) => [(v >> 8) & 255, v & 255];
  const u32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
  const chunk = (id, body) => [...Buffer.from(id), ...u32(body.length), ...body];
  const tempoList = Array.isArray(bpm) ? bpm : [{ beat: 0, bpm }];

  const trackChunks = [];
  // Conductor track with tempo changes.
  {
    const evs = tempoList.map((t) => {
      const us = Math.round(60e6 / t.bpm);
      return { tick: Math.round(t.beat * tpq), bytes: [0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255] };
    });
    trackChunks.push(chunk('MTrk', serialize(evs)));
  }
  for (const tr of tracks) {
    const evs = [];
    if (tr.name) {
      const nm = [...Buffer.from(tr.name)];
      evs.push({ tick: 0, bytes: [0xff, 0x03, ...vlq(nm.length), ...nm] });
    }
    if (tr.prog != null) evs.push({ tick: 0, bytes: [0xc0 | tr.ch, tr.prog] });
    for (const n of tr.notes) {
      const on = Math.round(n.beat * tpq), off = Math.round((n.beat + (n.len || 0.5)) * tpq);
      evs.push({ tick: on, order: 1, bytes: [0x90 | tr.ch, n.pitch, n.vel ?? 100] });
      evs.push({ tick: off, order: 0, bytes: [0x80 | tr.ch, n.pitch, 0] });
    }
    trackChunks.push(chunk('MTrk', serialize(evs)));
  }
  const header = chunk('MThd', [...u16(1), ...u16(trackChunks.length), ...u16(tpq)]);
  return toArrayBuffer([...header, ...trackChunks.flat()]);

  function serialize(evs) {
    evs.sort((a, b) => a.tick - b.tick || (a.order ?? 0) - (b.order ?? 0));
    const out = [];
    let last = 0;
    for (const e of evs) { out.push(...vlq(e.tick - last), ...e.bytes); last = e.tick; }
    out.push(0, 0xff, 0x2f, 0);
    return out;
  }
}

// ------------------------------------------------------------------ NBS writer (format v5)
/** notes: [{ tick, layer, ins, key, vel? }] */
export function makeNbs(notes, { tempo = 10, title = 'Test', layers = 1 } = {}) {
  const b = [];
  const i16 = (v) => b.push(v & 255, (v >> 8) & 255);
  const i32 = (v) => b.push(v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255);
  const u8 = (v) => b.push(v & 255);
  const str = (s) => { const x = [...Buffer.from(s)]; i32(x.length); b.push(...x); };
  const len = notes.reduce((m, n) => Math.max(m, n.tick), 0) + 1;
  i16(0); u8(5); u8(16); i16(len); i16(layers);
  str(title); str('author'); str(''); str('');
  i16(Math.round(tempo * 100));
  u8(0); u8(10); u8(4);
  i32(0); i32(0); i32(0); i32(0); i32(0);
  str('');
  u8(0); u8(0); i16(0);
  const byTick = new Map();
  for (const n of notes) { if (!byTick.has(n.tick)) byTick.set(n.tick, []); byTick.get(n.tick).push(n); }
  let tick = -1;
  for (const t of [...byTick.keys()].sort((a, c) => a - c)) {
    i16(t - tick); tick = t;
    let layer = -1;
    for (const n of byTick.get(t).sort((a, c) => a.layer - c.layer)) {
      i16(n.layer - layer); layer = n.layer;
      u8(n.ins); u8(n.key); u8(n.vel ?? 100); u8(100); i16(0);
    }
    i16(0);
  }
  i16(0);
  for (let i = 0; i < layers; i++) { str('L' + i); u8(0); u8(100); u8(100); }
  u8(0);
  return toArrayBuffer(b);
}

function toArrayBuffer(arr) {
  const u = Uint8Array.from(arr);
  return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength);
}

// ------------------------------------------------------------------ NBT reader
export function readNbt(u8) {
  const d = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let p = 0;
  const str = () => { const l = d.getUint16(p); p += 2; const s = Buffer.from(u8.subarray(p, p + l)).toString('utf8'); p += l; return s; };
  const payload = (t) => {
    switch (t) {
      case 1: return d.getInt8(p++);
      case 2: { const v = d.getInt16(p); p += 2; return v; }
      case 3: { const v = d.getInt32(p); p += 4; return v; }
      case 4: { const v = d.getBigInt64(p); p += 8; return v; }
      case 5: { const v = d.getFloat32(p); p += 4; return v; }
      case 6: { const v = d.getFloat64(p); p += 8; return v; }
      case 7: { const n = d.getInt32(p); p += 4; const v = u8.slice(p, p + n); p += n; return v; }
      case 8: return str();
      case 9: { const et = d.getUint8(p++); const n = d.getInt32(p); p += 4; const v = []; for (let i = 0; i < n; i++) v.push(payload(et)); return v; }
      case 10: { const o = {}; for (;;) { const tt = d.getUint8(p++); if (tt === 0) break; const k = str(); o[k] = payload(tt); } return o; }
      case 11: { const n = d.getInt32(p); p += 4; const v = []; for (let i = 0; i < n; i++) { v.push(d.getInt32(p)); p += 4; } return v; }
      case 12: { const n = d.getInt32(p); p += 4; const v = []; for (let i = 0; i < n; i++) { v.push(d.getBigUint64(p)); p += 8; } return v; }
      default: throw new Error('Unknown NBT tag ' + t + ' at ' + p);
    }
  };
  const t = d.getUint8(p++);
  if (t !== 10) throw new Error('Root is not a compound');
  const name = str();
  const value = payload(10);
  if (p !== u8.length) throw new Error(`Trailing bytes: read ${p} of ${u8.length}`);
  return { name, value };
}

const stateOf = (e) => e.Name + (e.Properties ? '[' + Object.keys(e.Properties).sort().map((k) => k + '=' + e.Properties[k]).join(',') + ']' : '');

/** Decode a litematic region back to a Map("x,y,z" -> state string). */
export function decodeLitematic(root) {
  const [regionName] = Object.keys(root.Regions);
  const r = root.Regions[regionName];
  const { x: SX, y: SY, z: SZ } = r.Size;
  const pal = r.BlockStatePalette.map(stateOf);
  const bits = BigInt(Math.max(2, Math.ceil(Math.log2(pal.length))));
  const mask = (1n << bits) - 1n;
  const longs = r.BlockStates;
  const out = new Map();
  for (let i = 0; i < SX * SY * SZ; i++) {
    const start = BigInt(i) * bits;
    const li = Number(start >> 6n), off = start & 63n;
    let v = longs[li] >> off;
    if (off + bits > 64n) v |= longs[li + 1] << (64n - off);
    v &= mask;
    if (v === 0n) continue;
    const x = i % SX, z = Math.floor(i / SX) % SZ, y = Math.floor(i / (SX * SZ));
    out.set(`${x},${y},${z}`, pal[Number(v)]);
  }
  return { out, size: { x: SX, y: SY, z: SZ }, palette: pal };
}

/** Decode a Sponge v2 schematic back to a Map("x,y,z" -> state string). */
export function decodeSchem(root) {
  const { Width: SX, Height: SY, Length: SZ } = root;
  const pal = [];
  for (const [k, v] of Object.entries(root.Palette)) pal[v] = k;
  const data = root.BlockData;
  const out = new Map();
  let p = 0;
  for (let i = 0; i < SX * SY * SZ; i++) {
    let v = 0, shift = 0, b;
    do { b = data[p++]; v |= (b & 0x7f) << shift; shift += 7; } while (b & 0x80);
    if (pal[v] === 'minecraft:air') continue;
    const x = i % SX, z = Math.floor(i / SX) % SZ, y = Math.floor(i / (SX * SZ));
    out.set(`${x},${y},${z}`, pal[v]);
  }
  if (p !== data.length) throw new Error('BlockData has trailing bytes');
  return { out, size: { x: SX, y: SY, z: SZ } };
}
