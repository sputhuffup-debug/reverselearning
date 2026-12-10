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

    // Chapter 25: the data directories, the TLS callbacks the loader runs before the entry point,
    // and the resources (type, ID, size), read from the resource tree's three levels.
    const DIR_NAMES = ['Export', 'Import', 'Resource', 'Exception', 'Security (certificates)', 'Base relocation', 'Debug', 'Architecture',
      'Global pointer', 'TLS', 'Load configuration', 'Bound import', 'IAT', 'Delay import', 'CLR runtime', 'Reserved'];
    const dataDirs = [];
    for (let k = 0; k < Math.min(ndirs, 16); k++) {
      const d = dirs + k * 8;
      if (d + 8 > u8.length) break;
      const rva = dv.getUint32(d, true), size = dv.getUint32(d + 4, true);
      dataDirs.push({ index: k, name: DIR_NAMES[k], rva, size, section: k === 4 ? '(file offset)' : sectionOf(rva) });
    }
    const tlsCallbacks = [];
    const tlsDir = dataDirs[9];
    if (tlsDir && tlsDir.rva && tlsDir.size) {
      const t = rvaToOff(tlsDir.rva);
      if (t >= 0 && t + (plus ? 40 : 24) <= u8.length) {
        const cbVa = plus ? dv.getBigUint64(t + 24, true) : BigInt(dv.getUint32(t + 12, true));
        if (cbVa) {
          let c = rvaToOff(Number(cbVa - base));
          for (let n = 0; c >= 0 && n < 64; n++, c += plus ? 8 : 4) {
            const va = plus ? dv.getBigUint64(c, true) : BigInt(dv.getUint32(c, true));
            if (!va) break;
            tlsCallbacks.push(Number(va - base));
          }
        }
      }
    }
    const RES_TYPES = { 1: 'CURSOR', 2: 'BITMAP', 3: 'ICON', 4: 'MENU', 5: 'DIALOG', 6: 'STRING', 7: 'FONTDIR', 8: 'FONT', 9: 'ACCELERATOR', 10: 'RCDATA',
      11: 'MESSAGETABLE', 12: 'GROUP_CURSOR', 14: 'GROUP_ICON', 16: 'VERSION', 24: 'MANIFEST' };
    const resources = [];
    const resDir = dataDirs[2];
    if (resDir && resDir.rva && resDir.size) {
      const root = rvaToOff(resDir.rva);
      const resName = (base0, field) => {
        if (field & 0x80000000) {
          const o = base0 + (field & 0x7fffffff), n = dv.getUint16(o, true);
          let t = ''; for (let j = 0; j < n && j < 64; j++) t += String.fromCharCode(dv.getUint16(o + 2 + 2 * j, true));
          return t;
        }
        return field & 0xffff;
      };
      const entries = off => {
        const out = [];
        if (off < 0 || off + 16 > u8.length) return out;
        const count = dv.getUint16(off + 12, true) + dv.getUint16(off + 14, true);
        for (let k = 0; k < count && k < 256; k++) {
          const e = off + 16 + k * 8;
          if (e + 8 > u8.length) break;
          out.push({ name: dv.getUint32(e, true), target: dv.getUint32(e + 4, true) });
        }
        return out;
      };
      if (root >= 0) {
        for (const ty of entries(root)) {
          if (!(ty.target & 0x80000000)) continue;
          const tName = resName(root, ty.name);
          for (const id of entries(root + (ty.target & 0x7fffffff))) {
            if (!(id.target & 0x80000000)) continue;
            for (const lang of entries(root + (id.target & 0x7fffffff))) {
              if (lang.target & 0x80000000) continue;
              const de = root + lang.target;
              if (de + 16 > u8.length) continue;
              resources.push({ type: typeof tName === 'number' ? (RES_TYPES[tName] || String(tName)) : tName, typeId: tName,
                id: resName(root, id.name), lang: lang.name & 0xffff, rva: dv.getUint32(de, true), size: dv.getUint32(de + 4, true) });
            }
          }
        }
      }
    }

    // Chapter 26: the export table. Each function has an ordinal (base + its index); some also have a
    // name. An RVA inside the export directory itself is a forwarder string, such as "NTDLL.RtlAllocateHeap".
    const exports = [];
    let exportName = '';
    const expDir = dataDirs[0];
    if (expDir && expDir.rva && expDir.size) {
      const e = rvaToOff(expDir.rva);
      if (e >= 0 && e + 40 <= u8.length) {
        exportName = cstr(u8, rvaToOff(dv.getUint32(e + 12, true)), 256);
        const ordBase = dv.getUint32(e + 16, true), nFun = dv.getUint32(e + 20, true), nNames = dv.getUint32(e + 24, true);
        const fOff = rvaToOff(dv.getUint32(e + 28, true)), nOff = rvaToOff(dv.getUint32(e + 32, true)), oOff = rvaToOff(dv.getUint32(e + 36, true));
        const names = {};
        for (let k = 0; k < Math.min(nNames, 65536) && nOff >= 0 && oOff >= 0; k++) {
          const idx = dv.getUint16(oOff + 2 * k, true);
          names[idx] = cstr(u8, rvaToOff(dv.getUint32(nOff + 4 * k, true)), 256);
        }
        for (let k = 0; k < Math.min(nFun, 65536) && fOff >= 0; k++) {
          const rva = dv.getUint32(fOff + 4 * k, true);
          if (!rva) continue;
          const fwd = rva >= expDir.rva && rva < expDir.rva + expDir.size ? cstr(u8, rvaToOff(rva), 256) : '';
          exports.push({ ordinal: ordBase + k, name: names[k] || '', rva: fwd ? 0 : rva, forwarder: fwd });
        }
      }
    }

    Object.assign(r, {
      dataDirs, tlsCallbacks, resources, exports, exportName,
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
