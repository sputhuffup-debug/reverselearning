// Note Atlas: reads the triage facts of a Windows program in the browser, so you don't type them by
// hand: size, SHA-256, PE32 or PE32+, machine, subsystem, image base, entry point, sections (with
// permissions and entropy), imports and strings. Chapter 2 explains each one. The file never
// leaves the browser; only what you keep is saved in the notes.
'use strict';

const PE = (() => {
  const MACHINES = { 0x14c: 'x86 (32-bit)', 0x8664: 'x86-64', 0xaa64: 'ARM64', 0x1c4: 'ARM Thumb-2' };
  const SUBSYSTEMS = { 1: 'native', 2: 'window (GUI)', 3: 'console', 9: 'Windows CE', 10: 'EFI application' };

  const hex = (n, width) => '0x' + BigInt(n).toString(16).padStart(width || 1, '0');

  function entropy(bytes) {
    if (!bytes.length) return 0;
    const counts = new Array(256).fill(0);
    for (const b of bytes) counts[b]++;
    let e = 0;
    for (const c of counts) if (c) { const p = c / bytes.length; e -= p * Math.log2(p); }
    return e;
  }

  function cstr(u8, off, max) {
    let s = '';
    for (let i = off; i < u8.length && i < off + (max || 512); i++) { if (!u8[i]) break; s += String.fromCharCode(u8[i]); }
    return s;
  }

  function parse(buffer) {
    const u8 = new Uint8Array(buffer);
    const dv = new DataView(buffer);
    const r = { ok: false, errors: [] };
    if (u8.length < 0x40 || u8[0] !== 0x4d || u8[1] !== 0x5a) { r.errors.push('No "MZ" at the start: this is not a Windows program.'); return r; }
    const peOff = dv.getUint32(0x3c, true);
    if (peOff + 24 > u8.length || dv.getUint32(peOff, true) !== 0x4550) { r.errors.push('No "PE" signature where the DOS header points.'); return r; }
    const coff = peOff + 4;
    const machine = dv.getUint16(coff, true);
    const nsec = dv.getUint16(coff + 2, true);
    const stamp = dv.getUint32(coff + 4, true);
    const optSize = dv.getUint16(coff + 16, true);
    const chars = dv.getUint16(coff + 18, true);
    const opt = coff + 20;
    const magic = dv.getUint16(opt, true);
    const plus = magic === 0x20b;
    if (magic !== 0x10b && !plus) { r.errors.push('Unknown optional header magic ' + hex(magic)); return r; }
    const entry = dv.getUint32(opt + 16, true);
    const base = plus ? dv.getBigUint64(opt + 24, true) : BigInt(dv.getUint32(opt + 28, true));
    const subsystem = dv.getUint16(opt + 68, true);
    const dllChars = dv.getUint16(opt + 70, true);
    const ndirs = dv.getUint32(opt + (plus ? 108 : 92), true);
    const dirs = opt + (plus ? 112 : 96);

    const sections = [];
    const secTable = opt + optSize;
    for (let k = 0; k < nsec; k++) {
      const s = secTable + k * 40;
      if (s + 40 > u8.length) break;
      let name = '';
      for (let j = 0; j < 8 && u8[s + j]; j++) name += String.fromCharCode(u8[s + j]);
      const vsize = dv.getUint32(s + 8, true), va = dv.getUint32(s + 12, true);
      const rawSize = dv.getUint32(s + 16, true), rawPtr = dv.getUint32(s + 20, true);
      const c = dv.getUint32(s + 36, true);
      const perms = (c & 0x40000000 ? 'R' : '-') + (c & 0x80000000 ? 'W' : '-') + (c & 0x20000000 ? 'X' : '-');
      const data = u8.subarray(rawPtr, Math.min(u8.length, rawPtr + rawSize));
      sections.push({ name, va, vsize, rawSize, rawPtr, perms, entropy: entropy(data) });
    }
    const rvaToOff = rva => {
      for (const s of sections) if (rva >= s.va && rva < s.va + Math.max(s.vsize, s.rawSize)) return rva - s.va + s.rawPtr;
      return -1;
    };
    const offToRva = off => {
      for (const s of sections) if (off >= s.rawPtr && off < s.rawPtr + s.rawSize) return off - s.rawPtr + s.va;
      return -1;
    };
    const sectionOf = rva => (sections.find(s => rva >= s.va && rva < s.va + Math.max(s.vsize, s.rawSize)) || {}).name || '';

    const imports = [];
    if (ndirs > 1) {
      const impRva = dv.getUint32(dirs + 8, true);
      let d = impRva ? rvaToOff(impRva) : -1;
      for (let guard = 0; d >= 0 && d + 20 <= u8.length && guard < 512; guard++, d += 20) {
        const oft = dv.getUint32(d, true), nameRva = dv.getUint32(d + 12, true), ft = dv.getUint32(d + 16, true);
        if (!oft && !nameRva && !ft) break;
        const dll = cstr(u8, rvaToOff(nameRva), 256);
        let t = rvaToOff(oft || ft);
        const step = plus ? 8 : 4;
        for (let n = 0; t >= 0 && t + step <= u8.length && n < 4096; n++, t += step) {
          const lo = dv.getUint32(t, true), hi = plus ? dv.getUint32(t + 4, true) : 0;
          if (!lo && !hi) break;
          const byOrdinal = plus ? (hi & 0x80000000) !== 0 : (lo & 0x80000000) !== 0;
          const fn = byOrdinal ? '#' + (lo & 0xffff) : cstr(u8, rvaToOff(lo & 0x7fffffff) + 2, 256);
          imports.push({ dll, name: fn, iat: ft + n * step });
        }
      }
    }

    Object.assign(r, {
      ok: true, size: u8.length, plus, kind: (plus ? 'PE32+' : 'PE32') + (chars & 0x2000 ? ' DLL' : ' executable'),
      machine: MACHINES[machine] || hex(machine), subsystem: SUBSYSTEMS[subsystem] || String(subsystem),
      timestamp: stamp ? new Date(stamp * 1000).toISOString().replace('.000Z', 'Z') : '',
      imageBase: hex(base), entry: hex(entry), entrySection: sectionOf(entry),
      aslr: (dllChars & 0x40) !== 0, nx: (dllChars & 0x100) !== 0,
      sections, imports, rvaToOff, offToRva, sectionOf, bytes: u8
    });
    return r;
  }

  // Printable runs of at least min characters, as ASCII and as UTF-16LE (Chapter 3, "Text in a dump").
  function strings(u8, offToRva, min, limit) {
    min = min || 5; limit = limit || 4000;
    const out = [];
    const printable = b => (b >= 0x20 && b < 0x7f) || b === 9;
    let start = -1;
    for (let i = 0; i <= u8.length && out.length < limit; i++) {
      if (i < u8.length && printable(u8[i])) { if (start < 0) start = i; continue; }
      if (start >= 0 && i - start >= min) out.push({ fileOffset: start, encoding: 'ASCII', text: String.fromCharCode(...u8.subarray(start, Math.min(i, start + 400))) });
      start = -1;
    }
    start = -1;
    for (let i = 0; i + 1 <= u8.length && out.length < limit; i += 2) {
      if (i + 1 < u8.length && printable(u8[i]) && u8[i + 1] === 0) { if (start < 0) start = i; continue; }
      if (start >= 0 && (i - start) / 2 >= min) {
        let s = '';
        for (let j = start; j < i && s.length < 400; j += 2) s += String.fromCharCode(u8[j]);
        out.push({ fileOffset: start, encoding: 'UTF-16LE', text: s });
      }
      start = -1;
    }
    for (const s of out) { const rva = offToRva ? offToRva(s.fileOffset) : -1; s.rva = rva; }
    return out.sort((a, b) => a.fileOffset - b.fileOffset);
  }

  async function sha256(buffer) {
    if (!(window.crypto && crypto.subtle)) return '';
    const d = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(d), b => b.toString(16).padStart(2, '0')).join('');
  }

  return { parse, strings, sha256, entropy, hex };
})();
