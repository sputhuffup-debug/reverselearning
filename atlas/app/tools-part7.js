// Note Atlas: calculators for Part 7 (Chapters 24 to 29): C++ names (24), relocations and string tables (25), export name hashes (26), 32-bit arguments (27). Each one explains its result, like the
// others in tools.js, whose helpers (Tools.ui) these reuse. They are added to Tools.list with
// their chapter.
'use strict';

// A small decoder for GCC's (Itanium C++ ABI) mangled names: enough for the names, vtables,
// typeinfo and member functions of Chapter 24's programs. Templates and abbreviations (S_, I...E)
// are left to c++filt, which the Devkit shell has.
const CppNames = (() => {
  const BUILTIN = { v: 'void', b: 'bool', c: 'char', a: 'signed char', h: 'unsigned char', s: 'short', t: 'unsigned short', i: 'int', j: 'unsigned int',
    l: 'long', m: 'unsigned long', x: 'long long', y: 'unsigned long long', f: 'float', d: 'double', e: 'long double', w: 'wchar_t', z: '...' };
  class Unsupported extends Error {}
  function parser(text) {
    let i = 0;
    const peek = () => text[i] || '';
    const sourceName = () => {
      const m = /^\d+/.exec(text.slice(i));
      if (!m) throw new Unsupported('expected a length');
      i += m[0].length;
      const n = +m[0], name = text.slice(i, i + n);
      if (name.length !== n) throw new Unsupported('name runs past the end');
      i += n;
      return name;
    };
    // <name>: a nested name N [K] ... E, std:: (St), or one source name. Returns { parts, isConst, special }.
    function name() {
      if (peek() === 'N') {
        i++;
        let isConst = false;
        while (peek() === 'K' || peek() === 'V' || peek() === 'r') { if (peek() === 'K') isConst = true; i++; }
        const parts = [];
        let special = null;
        while (peek() && peek() !== 'E') {
          if (text.startsWith('St', i)) { parts.push('std'); i += 2; continue; }
          if (/^[CD][0-5]/.test(text.slice(i, i + 2))) {
            const k = text.slice(i, i + 2); i += 2;
            const cls = parts[parts.length - 1] || '?';
            special = k;
            parts.push(k[0] === 'C' ? cls : '~' + cls);
            continue;
          }
          if (/\d/.test(peek())) { parts.push(sourceName()); continue; }
          if (peek() === 'B' && parts.length) { i++; parts[parts.length - 1] += '[abi:' + sourceName() + ']'; continue; }   // an ABI tag, such as B5cxx11
          throw new Unsupported('templates or abbreviations');
        }
        if (peek() !== 'E') throw new Unsupported('unterminated nested name');
        i++;
        return { parts, isConst, special };
      }
      if (text.startsWith('St', i)) { i += 2; return { parts: ['std', sourceName()], isConst: false, special: null }; }
      if (/\d/.test(peek())) return { parts: [sourceName()], isConst: false, special: null };
      throw new Unsupported('templates or abbreviations');
    }
    function type() {
      const c = peek();
      if (c === 'P') { i++; return type() + '*'; }
      if (c === 'R') { i++; return type() + '&'; }
      if (c === 'O') { i++; return type() + '&&'; }
      if (c === 'K') { i++; return type() + ' const'; }
      if (BUILTIN[c]) { i++; return BUILTIN[c]; }
      if (c === 'N' || /\d/.test(c) || text.startsWith('St', i)) return name().parts.join('::');
      throw new Unsupported('a type the Atlas does not decode');
    }
    return { name, type, done: () => i >= text.length, rest: () => text.slice(i) };
  }
  // Returns { text, kind, notes } or { error }.
  function demangle(input) {
    const s = String(input || '').trim().replace(/^_+(?=_Z)/, '');
    try {
      const special = { _ZTV: 'vtable for ', _ZTI: 'typeinfo for ', _ZTS: 'typeinfo name for ' };
      for (const [k, label] of Object.entries(special)) {
        if (s.startsWith(k)) {
          const p = parser(s.slice(k.length)); const t = p.type();
          if (!p.done()) throw new Unsupported('extra characters');
          return { text: label + t, kind: k.slice(2) };
        }
      }
      if (s.startsWith('_Z')) {
        const p = parser(s.slice(2));
        const n = p.name();
        const params = [];
        while (!p.done()) params.push(p.type());
        const list = params.length === 1 && params[0] === 'void' ? '' : params.join(', ');
        return { text: n.parts.join('::') + '(' + list + ')' + (n.isConst ? ' const' : ''), kind: 'function', special: n.special, isConst: n.isConst, params };
      }
      // A typeinfo name string as it sits in .rdata, such as 9Barometer or N7weather6SensorE.
      const p = parser(s); const t = p.type();
      if (!p.done()) throw new Unsupported('extra characters after ' + t);
      return { text: t, kind: 'type' };
    } catch (e) {
      if (e instanceof Unsupported) return { error: e.message };
      throw e;
    }
  }
  return { demangle };
})();

(() => {
  const { field, inp, sel, table, out, live, msg, explain } = Tools.ui;
  const hx = (v, d) => Num.hex(v, d);

  // Chapter 24: GCC's C++ names, and which vtable slot a virtual call uses.
  function cppNames(box) {
    const mode = sel([['name', 'Decode a mangled name'], ['slot', 'Which slot does a virtual call use?']], 'name');
    const nm = inp('_ZNK9Barometer4readEi', '_ZN..., _ZTV..., or a typeinfo name such as 9Barometer');
    const off = inp('0x10', 'the offset in call [rax+0x10] or add rdx, 0x10'), vp = inp('', 'optional: the vtable pointer, as stored in the object');
    const dtor = sel([['yes', 'yes (two destructor slots come first)'], ['no', 'no']], 'yes');
    const fName = field('Name', nm, 'From a symbol, Ghidra\'s Symbol Tree, or a typeinfo name string in .rdata.');
    const fOff = field('Offset into the vtable', off), fVp = field('vtable pointer (optional)', vp, 'The first 8 bytes of the object, which the constructor wrote.');
    const fDtor = field('Virtual destructor?', dtor);
    const o = out();
    box.append(field('Question', mode), fName, fOff, fVp, fDtor, o);
    live([mode, nm, off, vp, dtor], () => {
      const slot = mode.value === 'slot';
      fName.hidden = slot; fOff.hidden = !slot; fVp.hidden = !slot; fDtor.hidden = !slot;
      if (!slot) {
        const r = CppNames.demangle(nm.value);
        if (r.error) return o.replaceChildren(h('p', { class: 'warn' }, 'The Atlas can\'t decode this one (' + r.error + '). Run c++filt in the Devkit shell: echo \'' + nm.value.trim() + '\' | c++filt, or c++filt -t for a typeinfo name.'));
        const why = [];
        if (r.kind === 'TV') why.push('_ZTV is a vtable: offset-to-top, a typeinfo pointer, then one function pointer per virtual function. Objects point 16 bytes in, at the first function.');
        else if (r.kind === 'TI') why.push('_ZTI is a typeinfo object: a vtable pointer of its own, a pointer to the name string, and for a derived class a pointer to the base class\'s typeinfo.');
        else if (r.kind === 'TS') why.push('_ZTS is the name string itself. Stripping keeps it, because RTTI (dynamic_cast, exceptions) needs it at runtime.');
        else if (r.kind === 'type') why.push('A typeinfo name: each name is its length and its letters; N ... E wraps a name with a namespace or class before it. These strings stay in a stripped program.');
        else {
          why.push('_Z starts a mangled name. N ... E holds the qualified name, each part written as its length and its letters; the letters after E are the parameter types (i = int, c = char, d = double, P = pointer, K = const, R = reference).');
          if (r.isConst) why.push('K right after N marks a const member function: it promises not to change *this.');
          if (r.special && r.special[0] === 'C') why.push(r.special + ' is a constructor (C1 builds a complete object, C2 the base part; GCC often makes them the same code).');
          if (r.special === 'D0') why.push('D0 is the deleting destructor: it destroys the object, then calls operator delete. delete p calls it through the vtable.');
          if (r.special === 'D1' || r.special === 'D2') why.push(r.special + ' is a destructor that doesn\'t free the memory (D1 for a complete object, D2 for a base part).');
          if (r.kind === 'function' && r.text.includes('::')) why.push('A member function receives this as a hidden first argument, so on Windows x64 this arrives in RCX and the listed parameters start in RDX.');
        }
        return o.replaceChildren(table(['Mangled', 'Means'], [[nm.value.trim(), r.text]]), explain(why));
      }
      const k = Num.parse(off.value, true);
      if (k == null || k < 0n) return msg(o, 'Enter the offset from the virtual call, such as 0x10.');
      if (k % 8n) return o.replaceChildren(h('p', { class: 'warn' }, hx(k) + ' is not a multiple of 8, so it is not a vtable slot on 64-bit Windows. Check the instruction again.'));
      const n = k / 8n, rows = [['Slot', n.toString() + ' (offset ' + hx(k) + ' / 8)']];
      const why = ['The object\'s first 8 bytes hold the vtable pointer; a virtual call loads it (mov rax, [rcx]), then the function at vtable + offset (call [rax+' + hx(k) + ']).'];
      if (dtor.value === 'yes') {
        if (n < 2n) { rows.push(['What it is', n === 0n ? 'the destructor that doesn\'t free (D1)' : 'the deleting destructor (D0): delete p']); why.push('GCC puts a virtual destructor first, as two slots: D1 (destroy) and D0 (destroy, then free). delete p calls slot 1.'); }
        else { rows.push(['Virtual function', 'number ' + (n - 1n).toString() + ' after the destructors, in the order the class declares them']); why.push('With a virtual destructor, slots 0 and 1 are the destructors, so slot ' + n + ' is other virtual function number ' + (n - 1n) + ', counting the base class\'s functions first.'); }
      } else why.push('Slots follow the order the virtual functions are declared, base class first, then new ones the derived class adds.');
      const V = vp.value.trim() ? Num.parse(vp.value, true) : null;
      if (V != null) {
        rows.push(['Slot entry (read 8 bytes here)', hx(V + k, 16)], ['typeinfo pointer', hx(V - 8n, 16) + ' (vtable pointer − 8)'], ['offset-to-top', hx(V - 16n, 16) + ' (vtable pointer − 16; 0 for single inheritance)']);
        why.push('The 8 bytes before the first slot point to the class\'s typeinfo; follow it to the name string, which names the class even in a stripped program.');
      }
      why.push('A derived class that doesn\'t override a function keeps the base class\'s function in that slot.');
      o.replaceChildren(table(['', 'Value'], rows), explain(why));
    });
  }

  // Chapter 25: a .reloc block's entries, and which STRING block holds a string ID.
  function peBits(box) {
    const mode = sel([['reloc', 'Decode a base relocation block'], ['string', 'Which STRING resource holds a string ID?']], 'reloc');
    const bytes = inp('00 90 00 00 0C 00 00 00 20 A0 28 A0', 'hex bytes from the start of a block in .reloc'), sid = inp('2025', 'the ID passed to LoadString');
    const fB = field('Block bytes', bytes, 'From PE-bear, ImHex or objdump -s -j .reloc: 4 bytes page RVA, 4 bytes block size, then 2-byte entries.'), fS = field('String ID', sid);
    const o = out();
    box.append(field('Question', mode), fB, fS, o);
    live([mode, bytes, sid], () => {
      const rel = mode.value === 'reloc';
      fB.hidden = !rel; fS.hidden = rel;
      if (!rel) {
        const n = Num.parse(sid.value, false);
        if (n == null || n < 0n || n > 0xffffn) return msg(o, 'Enter a string ID from 0 to 65535.');
        const block = n / 16n + 1n, first = (block - 1n) * 16n;
        return o.replaceChildren(table(['', 'Value'], [['STRING resource ID (block)', block.toString()], ['Strings in that block', first + ' to ' + (first + 15n)], ['Position in the block', (n - first).toString() + ' (0 to 15)']]),
          explain(['A STRING resource holds 16 strings. Block number = ID / 16 + 1 (integer division), and the string is entry ID mod 16 in it.',
            'Each entry is a 2-byte length followed by that many UTF-16 characters; empty slots are a length of 0. So LoadString(' + n + ') reads block ' + block + ', skips ' + (n - first) + ' entries and copies the next.',
            'In the Devkit shell, windres program.exe prints the resources back as an .rc file, with the string table in readable form.']));
      }
      const hexes = bytes.value.replace(/0x/gi, '').match(/[0-9a-f]{2}/gi) || [];
      if (hexes.length < 8) return msg(o, 'Paste at least the 8-byte block header: page RVA and block size.');
      const b = hexes.map(x => parseInt(x, 16));
      const u32 = i => (b[i] | b[i + 1] << 8 | b[i + 2] << 16 | b[i + 3] << 24) >>> 0;
      const page = u32(0), size = u32(4);
      const n = Math.max(0, Math.min((size - 8) / 2, (b.length - 8) / 2));
      const TYPES = { 0: 'ABSOLUTE (padding, skip)', 3: 'HIGHLOW (32-bit address)', 10: 'DIR64 (64-bit address)' };
      const rows = [];
      for (let k = 0; k < n; k++) {
        const e = b[8 + 2 * k] | b[9 + 2 * k] << 8, type = e >> 12, off = e & 0xfff;
        rows.push([String(k), hx(BigInt(e), 4), TYPES[type] || ('type ' + type), type ? hx(BigInt(page + off)) : '']);
      }
      const why = ['A block covers one 4 KB page: its first 4 bytes are the page\'s RVA (' + hx(BigInt(page)) + '), the next 4 the block\'s size in bytes (' + size + ', so ' + ((size - 8) / 2) + ' entries).',
        'Each entry is 2 bytes: the top 4 bits are the type, the low 12 bits the offset in the page. The RVA it fixes is page RVA + offset.',
        'DIR64 means "an 8-byte absolute address is stored here": when Windows loads the image at another base, it adds the difference to it. A table of pointers or a vtable needs one entry per pointer.',
        'Type 0 entries pad the block to a multiple of 4 bytes and fix nothing.'];
      if ((b.length - 8) / 2 < (size - 8) / 2) why.push('You pasted ' + ((b.length - 8) / 2) + ' of the block\'s ' + ((size - 8) / 2) + ' entries.');
      o.replaceChildren(table(['#', 'Entry', 'Type', 'Fixes the address stored at RVA'], rows), explain(why));
    });
  }

  // Chapter 26: hashes of export names, as code that finds functions without their names uses them.
  const HASHES = {
    ror13: { label: 'ROR 13, add (h = ror(h, 13) + c)', fn: str => { let h = 0; for (const c of str) h = (((h >>> 13) | (h << 19)) + c.charCodeAt(0)) >>> 0; return h; },
      how: 'For each character: rotate the 32-bit hash right by 13 bits, then add the character. Look for ror r32, 0xd (or shr 13 and shl 19 with an or) and an add in a loop over a name.' },
    djb2: { label: 'djb2 (h = h * 33 + c, start 5381)', fn: str => { let h = 5381; for (const c of str) h = (Math.imul(h, 33) + c.charCodeAt(0)) >>> 0; return h; },
      how: 'Start at 5381 (0x1505); for each character multiply by 33 (often shl 5 then add) and add the character.' },
    fnv1a: { label: 'FNV-1a 32 (h ^= c; h *= 0x01000193)', fn: str => { let h = 0x811c9dc5; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; return h; },
      how: 'Start at 0x811c9dc5; for each character XOR it in, then multiply by 0x01000193. Both constants are distinctive in a disassembly.' },
    sdbm: { label: 'sdbm (h = c + (h << 6) + (h << 16) - h)', fn: str => { let h = 0; for (const c of str) h = (c.charCodeAt(0) + (h << 6) + (h << 16) - h) >>> 0; return h; },
      how: 'For each character: the character plus the hash shifted left by 6 and by 16, minus the hash.' },
  };
  function apiHash(box) {
    const algo = sel(Object.entries(HASHES).map(([k, v]) => [k, v.label]), 'ror13');
    const names = h('textarea', { rows: 6, class: 'mono', spellcheck: 'false', placeholder: 'One name per line: the export names from PE-bear, objdump -p or the Exports part' });
    names.value = 'vault_name\nvault_open\nvault_seal_amber\nvault_seal_cobalt\nvault_seal_ivory';
    const want = inp('', 'the constant the code compares with, such as 0x7f4b5829'), o = out();
    box.append(field('Hash', algo), field('Names', names), field('Hash to find (optional)', want), o);
    live([algo, names, want], () => {
      const H = HASHES[algo.value];
      const list = names.value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
      if (!list.length) return msg(o, 'Paste some names, one per line.');
      const target = want.value.trim() ? Num.parse(want.value, true) : null;
      let hit = null;
      const rows = list.map(n => { const v = BigInt(H.fn(n)); if (target != null && v === target) hit = n; return [n, hx(v, 8), target != null && v === target ? 'this one' : '']; });
      const why = [H.how, 'Code that hides which functions it uses walks a DLL\'s export names, hashes each one and compares it with a stored constant, instead of calling GetProcAddress with a readable name. Hash every export name of that DLL with the same algorithm, and the match names the function.',
        'Check the details in the code before you trust a match: the start value, upper or lower case, whether the terminating zero is hashed, and whether the DLL name is mixed in.'];
      if (target != null) why.unshift(hit ? hx(target, 8) + ' is the hash of ' + hit + '.' : 'None of these names hashes to ' + hx(target, 8) + ' with this algorithm: try another algorithm, or more names (all of the DLL\'s exports).');
      o.replaceChildren(table(['Name', 'Hash', target != null ? 'Match' : ''], rows), explain(why));
    });
  }

  // Chapter 27: where a 32-bit function's arguments are, and who removes them.
  function args32(box) {
    const conv = sel([['cdecl', 'cdecl (C functions; the caller cleans up)'], ['stdcall', 'stdcall (Windows API; the callee cleans up)'], ['fastcall', 'fastcall (first two in ECX, EDX)'], ['thiscall', 'thiscall (C++ member functions; this in ECX)']], 'cdecl');
    const sizes = inp('4 4 4', 'each argument\'s size in bytes, left to right: 4 for int or a pointer, 8 for long long or double'), o = out();
    box.append(field('Convention', conv), field('Argument sizes', sizes, 'Left to right, as in the C call. A char or short still takes 4 bytes on the stack.'), o);
    live([conv, sizes], () => {
      const list = sizes.value.trim().split(/[\s,]+/).filter(Boolean).map(Number);
      if (!list.length || list.some(n => ![1, 2, 4, 8].includes(n))) return msg(o, 'Enter each argument\'s size: 1, 2, 4 or 8.');
      const c = conv.value, rows = [], why = [];
      let regs = c === 'fastcall' ? ['ECX', 'EDX'] : c === 'thiscall' ? ['ECX'] : [];
      let stack = 0;
      list.forEach((n, i) => {
        const size = n === 8 ? 8 : 4;
        if (regs.length && size === 4) {
          rows.push([String(i + 1) + (c === 'thiscall' && i === 0 ? ' (this)' : ''), regs.shift(), '', '']);
        } else {
          rows.push([String(i + 1), 'stack', '[esp+' + hx(BigInt(stack)) + '] at the call', '[ebp+' + hx(BigInt(8 + stack)) + '] in the callee']);
          stack += size;
        }
      });
      const cleanup = c === 'cdecl' ? 'the caller: add esp, ' + hx(BigInt(stack)) + ' after the call (or GCC reuses a fixed area and does nothing)' : stack ? 'the callee: ret ' + hx(BigInt(stack)) : 'nothing to remove: ret';
      rows.push(['Cleanup', cleanup, '', ''], ['Decorated name', c === 'cdecl' ? '_name' : c === 'stdcall' ? '_name@' + stack : c === 'fastcall' ? '@name@' + list.reduce((a, n) => a + (n === 8 ? 8 : 4), 0) : 'mangled C++ name', '', '']);
      why.push('32-bit code passes arguments on the stack, pushed right to left, so the first one is lowest: at [esp] when the call starts and at [ebp+8] once the callee has done push ebp / mov ebp, esp ([ebp+4] is the return address).');
      if (c === 'fastcall') why.push('fastcall puts the first two 4-byte arguments in ECX and EDX; anything else, and any 8-byte argument, goes on the stack.');
      if (c === 'thiscall') why.push('thiscall passes this in ECX (MSVC and MinGW GCC for C++ member functions); the other arguments go on the stack and the callee removes them.');
      if (c !== 'cdecl') why.push('The callee removes its stack arguments with ret N, so a function ending in ret ' + hx(BigInt(stack)) + ' took ' + stack + ' bytes of arguments: a strong clue to stdcall or fastcall, and to how many arguments there are.');
      else why.push('cdecl leaves the arguments for the caller to remove, so the function ends with a plain ret. That is what makes variable-argument functions such as printf possible.');
      why.push('A result comes back in EAX, a 64-bit one in EDX:EAX, and a float or double in ST(0), the x87 register stack.');
      o.replaceChildren(table(['Argument', 'Where', 'At the call', 'In the callee'], rows), explain(why));
    });
  }

  Tools.list.push(
    { id: 'args32', chapter: 27, title: '32-bit arguments', about: 'Where each argument of a 32-bit function is (stack slots or ECX/EDX), who removes them and its decorated name, for cdecl, stdcall, fastcall and thiscall', render: args32 },
    { id: 'api-hash', chapter: 26, title: 'Export name hashes', about: 'Hash a list of export names (ROR 13, djb2, FNV-1a, sdbm) and find the one a constant in the code stands for', render: apiHash },
    { id: 'pe-bits', chapter: 25, title: 'Relocations and string tables', about: 'Decode a .reloc block into the RVAs it fixes, or find the STRING resource block that holds a string ID', render: peBits },
    { id: 'cpp-names', chapter: 24, title: 'C++ names and virtual calls', about: 'Decode a GCC mangled name or typeinfo name, or find which vtable slot a virtual call uses', render: cppNames });
  Tools.list.sort((a, b) => a.chapter - b.chapter);
  window.CppNames = CppNames;
})();
