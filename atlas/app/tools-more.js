// Note Atlas: calculators for Chapters 10 to 21. Each one explains its result, like the others in
// tools.js, whose helpers (Tools.ui) these reuse. They are added to Tools.list with their chapter.
'use strict';

(() => {
  const { field, inp, sel, table, out, live, msg, explain } = Tools.ui;
  const hx = (v, d) => Num.hex(v, d);

  // Chapter 10: where the Windows x64 calling convention puts an argument.
  function argLocation(box) {
    const idx = inp('5', '1, 2, 3...'), kind = sel([['int', 'integer or pointer'], ['fp', 'double or float']], 'int'), o = out();
    box.append(field('Argument number', idx, 'Counting from 1, left to right in the C call.'), field('Type', kind), o);
    live([idx, kind], () => {
      const i = parseInt(idx.value, 10);
      if (!(i >= 1 && i <= 40)) return msg(o, 'Enter an argument number from 1 to 40.');
      const fp = kind.value === 'fp';
      const regs = fp ? ['XMM0', 'XMM1', 'XMM2', 'XMM3'] : ['RCX', 'RDX', 'R8', 'R9'];
      const rows = [], why = [];
      if (i <= 4) {
        rows.push(['Passed in', regs[i - 1]], ['Its home (shadow space), in the callee after push rbp / mov rbp, rsp', '[rbp+' + hx(0x10 + 8 * (i - 1)) + ']']);
        why.push('The first four arguments go in registers, by position: RCX, RDX, R8, R9 for integers and pointers, XMM0 to XMM3 for doubles. Argument ' + i + ' uses the ' + ['first', 'second', 'third', 'fourth'][i - 1] + ' slot whatever its type.');
        why.push('The caller still reserves 32 bytes of shadow space above the return address; a function built at -O0 often copies its register arguments there first.');
      } else {
        const k = BigInt(i - 5);
        rows.push(['At the call (the caller writes it)', '[rsp+' + hx(0x20n + 8n * k) + ']'], ['In the callee, at its first instruction', '[rsp+' + hx(0x28n + 8n * k) + ']'],
          ['In the callee, after push rbp / mov rbp, rsp', '[rbp+' + hx(0x30n + 8n * k) + ']']);
        why.push('Arguments 5 and up go on the stack, 8 bytes each, above the 32-byte shadow space. The caller stores the 5th at [rsp+0x20] before the call.');
        why.push('The call pushes the return address (8 bytes), so in the callee the same slot is 8 further from RSP; push rbp adds another 8 once RBP is set up.');
      }
      why.push('A return value comes back in ' + (fp ? 'XMM0' : 'RAX (EAX for an int)') + '. Compilers may use different layouts at -O2, but the slots for arguments are fixed by the convention.');
      o.replaceChildren(table(['Where', 'Location'], rows), explain(why));
    });
  }

  // Chapter 11: recover the divisor from a magic-number multiply.
  function magicDivision(box) {
    const m = inp('0xCCCCCCCD', 'the constant in the mov before mul or imul'), sh = inp('3', 'the shr or sar after it'), hi = sel([['32', 'mul/imul, result taken from EDX (high half)'], ['64', 'mul with 64-bit result taken from RDX'], ['0', 'the shift is applied to the whole product']], '32'), o = out();
    box.append(field('Multiplier', m), field('Shift', sh, 'The shift on the high half, such as shr edx, 3.'), field('Which half', hi), o);
    live([m, sh, hi], () => {
      const M = Num.parse(m.value, true), s = Num.parse(sh.value, false);
      if (M == null || M <= 0n || s == null || s < 0n) return msg(o, 'Enter the multiplier and the shift.');
      const S = BigInt(+hi.value) + s;
      const two = 1n << S;
      const d = (two + M / 2n) / M;   // nearest whole divisor
      if (d <= 0n) return msg(o, 'That gives no divisor; check the shift.');
      // Test the guess on a spread of inputs.
      const tests = [0n, 1n, 7n, 9n, 10n, 99n, 100n, 12345n, 65535n, 1000000n, 0x7FFFFFFFn, 0xFFFFFFFFn];
      const bad = tests.filter(x => ((x * M) >> S) !== x / d);
      o.replaceChildren(table(['', 'Value'], [['Total shift', String(S) + ' bits'], ['2^shift / multiplier', (Number(two) / Number(M)).toFixed(6)], ['Divisor', String(d)], ['Checked on sample inputs', bad.length ? 'fails for ' + bad.slice(0, 3).join(', ') : 'matches x / ' + d]]),
        explain(['Dividing is slow, so the compiler multiplies by about 2^' + S + ' / d and shifts right by ' + S + ': x * ' + hx(M) + ' >> ' + S + ' gives x / ' + d + '.',
          'So d ≈ 2^shift / multiplier = ' + d + '. The check above runs the same multiply and shift on sample values and compares with real division.',
          bad.length ? 'It fails for some inputs: look for a fix-up (an add, a sub or a second shift) after the multiply, or a signed version (imul and sar, then a sub of the sign bit).'
            : 'Signed division adds a sar and subtracts the sign bit; a remainder (x % d) follows with an imul by d and a sub.']));
    });
  }

  // Chapter 13: IEEE 754 doubles and floats.
  function ieee(box) {
    const v = inp('3.14', 'a number such as 2.5, or hex bits such as 0x400921FB54442D18'), size = sel([['64', 'double (8 bytes)'], ['32', 'float (4 bytes)']], '64'), o = out();
    box.append(field('Value or bits', v, 'Hex with 0x is read as the raw bits; anything else as a number.'), field('Size', size), o);
    live([v, size], () => {
      const bits = +size.value, nb = bits / 8, buf = new DataView(new ArrayBuffer(8));
      const t = v.value.trim();
      if (/^0x[0-9a-f]+$/i.test(t)) {
        const b = BigInt(t);
        if (bits === 64) buf.setBigUint64(0, BigInt.asUintN(64, b)); else buf.setUint32(0, Number(BigInt.asUintN(32, b)));
      } else {
        const n = Number(t);
        if (!t || Number.isNaN(n) && !/^nan$/i.test(t)) return msg(o, 'Enter a number or 0x bits.');
        if (bits === 64) buf.setFloat64(0, n); else buf.setFloat32(0, n);
      }
      const raw = bits === 64 ? buf.getBigUint64(0) : BigInt(buf.getUint32(0));
      const value = bits === 64 ? buf.getFloat64(0) : buf.getFloat32(0);
      const expBits = bits === 64 ? 11 : 8, manBits = bits === 64 ? 52 : 23, bias = bits === 64 ? 1023 : 127;
      const sign = Number(raw >> BigInt(bits - 1)), exp = Number((raw >> BigInt(manBits)) & ((1n << BigInt(expBits)) - 1n)), man = raw & ((1n << BigInt(manBits)) - 1n);
      const le = Num.leBytes(raw, nb).join(' ');
      o.replaceChildren(table(['', 'Value'], [['Value', String(value)], ['Bits (hex)', hx(raw, nb * 2)], ['Bytes in memory (little-endian)', le],
        ['Sign', String(sign)], ['Exponent field', exp + ' (' + (exp - bias) + ' after removing the bias ' + bias + ')'], ['Mantissa field', hx(man)]]),
      explain(['A ' + (bits === 64 ? 'double' : 'float') + ' is 1 sign bit, ' + expBits + ' exponent bits and ' + manBits + ' fraction bits. Value = (−1)^sign × 1.fraction × 2^(exponent − ' + bias + ').',
        exp === 0 ? 'An exponent field of 0 means zero or a tiny (subnormal) number.' : exp === (1 << expBits) - 1 ? 'An exponent of all ones means infinity or NaN.' : 'Here 2^' + (exp - bias) + ' sets the scale and the fraction the digits.',
        'In a dump, look for these bytes in .rdata: the compiler loads double constants from there with movsd xmm0, [rip+...]. ' + (bits === 64 ? 'A double whose last bytes are 40 or 3F is often a small everyday number.' : '')]));
    });
  }

  // Chapter 15: decode a jump table as GCC writes it (32-bit offsets from the table's start).
  function jumpTable(box) {
    const tbl = inp('0x4100', 'the table\'s RVA, from lea reg, [rip+...]'), bytes = h('textarea', { class: 'mono', rows: 3, spellcheck: 'false' }, '60 d0 ff ff 6c d0 ff ff 78 d0 ff ff 84 d0 ff ff');
    const first = inp('11', 'the case value of entry 0 (after the sub)'), kind = sel([['rel', '4-byte offsets from the table (movsxd + add)'], ['abs', '8-byte absolute addresses']], 'rel'), base = inp('0x140000000', 'image base, for absolute entries'), o = out();
    box.append(field('Table RVA', tbl), field('Entries (bytes, from a dump)', bytes), field('First case value', first), field('Entry kind', kind), field('Image base', base), o);
    live([tbl, bytes, first, kind, base], () => {
      const t = Num.parse(tbl.value, true), b = Num.bytes(bytes.value), f = Num.parse(first.value, false), ib = Num.parse(base.value, true);
      if (t == null || !b || f == null) return msg(o, 'Enter the table RVA, its bytes and the first case value.');
      const w = kind.value === 'rel' ? 4 : 8;
      const rows = [];
      for (let i = 0; i + w <= b.length; i += w) {
        let v = 0n; for (let j = w - 1; j >= 0; j--) v = (v << 8n) | BigInt(b[i + j]);
        const target = kind.value === 'rel' ? t + Num.toSigned(v, 32) : v - (ib || 0n);
        rows.push([String(f + BigInt(i / w)), hx(v, w * 2), hx(target)]);
      }
      const counts = {}; rows.forEach(r => { counts[r[2]] = (counts[r[2]] || 0) + 1; });
      const shared = Object.entries(counts).filter(([, n]) => n > 1).map(([a]) => a);
      o.replaceChildren(table(['Case', 'Entry', 'Target RVA'], rows),
        explain([kind.value === 'rel' ? 'MinGW GCC stores each entry as a signed 32-bit offset from the table: movsxd rax, [rdx+rax*4] reads it, add rax, rdx adds the table address, jmp rax goes there.' : 'Here each entry is a full 8-byte address; subtract the image base for the RVA.',
          'Before the jump, the code subtracts the lowest case (sub eax, ' + f + ') and checks the range with cmp and ja; anything outside goes to default.',
          shared.length ? 'Targets used by several cases (' + shared.join(', ') + ') are usually default, or cases that share code.' : 'Every case has its own target.']));
    });
  }

  // Chapter 17: an entry in a table of records or pointers.
  function tableIndex(box) {
    const base = inp('0x9040', 'the table\'s RVA'), stride = inp('8', 'bytes per entry (8 for a pointer table)'), v = inp('3', 'an index, or an address'), mode = sel([['index', 'I have an index'], ['addr', 'I have an address in the table']], 'index'), o = out();
    box.append(field('Table RVA', base), field('Entry size', stride, 'The scale in [rax*8] or the imul before the access.'), field('Index or address', v), field('Which', mode), o);
    live([base, stride, v, mode], () => {
      const b = Num.parse(base.value, true), s = Num.parse(stride.value, false), x = Num.parse(v.value, mode.value === 'addr');
      if (b == null || s == null || s <= 0n || x == null) return msg(o, 'Enter all three.');
      if (mode.value === 'index') {
        o.replaceChildren(table(['', 'Value'], [['Entry address (RVA)', hx(b + x * s)], ['Byte offset into the table', hx(x * s)]]),
          explain(['Entry i is at base + i × size: ' + hx(b) + ' + ' + x + ' × ' + s + ' = ' + hx(b + x * s) + '.', 'In a table of string pointers, read 8 bytes there (little-endian) to get the string\'s address.']));
      } else {
        const off = x - b, i = off / s, rest = off % s;
        o.replaceChildren(table(['', 'Value'], [['Index', String(i)], ['Bytes into that entry', String(rest)]]),
          explain(['Index = (address − base) / size = ' + off + ' / ' + s + ' = ' + i + (rest ? ', with ' + rest + ' bytes left: a field inside entry ' + i + '.' : '.')]));
      }
    });
  }

  // Chapter 19: lay out a struct the way 64-bit Windows compilers do (LLP64).
  const TYPES = { char: 1, 'unsigned char': 1, uint8_t: 1, int8_t: 1, bool: 1, short: 2, 'unsigned short': 2, uint16_t: 2, int16_t: 2, wchar_t: 2,
    int: 4, 'unsigned int': 4, unsigned: 4, uint32_t: 4, int32_t: 4, long: 4, 'unsigned long': 4, float: 4,
    'long long': 8, 'unsigned long long': 8, uint64_t: 8, int64_t: 8, double: 8, size_t: 8 };
  function parseFields(text) {
    const out = [];
    for (const raw of text.split('\n')) {
      const line = raw.replace(/\/\/.*$|;/g, '').trim();
      if (!line) continue;
      const m = line.match(/^(.+?)\s*(\*+)?\s*([A-Za-z_]\w*)\s*(\[(\d+)\])?$/);
      if (!m) return { error: 'Can\'t read "' + raw.trim() + '". Write one field per line: type name, such as int count or char name[16].' };
      const type = m[1].trim().replace(/\s+/g, ' '), ptr = !!m[2], n = m[5] ? +m[5] : 1;
      const size = ptr ? 8 : TYPES[type];
      if (!size) return { error: 'Unknown type "' + type + '". Use char, short, int, long, long long, float, double, a pointer (*) or a fixed-size type such as uint32_t.' };
      out.push({ type: type + (ptr ? ' ' + m[2] : ''), name: m[3], size: size * n, align: size, count: n });
    }
    return { fields: out };
  }
  function layout(fields) {
    let off = 0, maxA = 1;
    const rows = [];
    for (const f of fields) {
      const pad = (f.align - off % f.align) % f.align;
      if (pad) rows.push({ pad, at: off });
      off += pad; rows.push(Object.assign({ offset: off }, f)); off += f.size; maxA = Math.max(maxA, f.align);
    }
    const tail = (maxA - off % maxA) % maxA;
    if (tail) rows.push({ pad: tail, at: off });
    return { rows, size: off + tail, align: maxA };
  }
  function structLayout(box) {
    const src = h('textarea', { class: 'mono', rows: 6, spellcheck: 'false' }, 'char code[6]\nint quantity\ndouble price\nshort shelf\nstruct part *next');
    const o = out();
    box.append(field('Fields, one per line', src, 'C declarations, such as int count or char name[16]. Any pointer is 8 bytes.'), o);
    live([src], () => {
      const p = parseFields(src.value.replace(/struct\s+\w+\s*\*/g, 'void *'));
      if (p.error) return msg(o, p.error);
      if (!p.fields.length) return msg(o, 'Enter some fields.');
      const L = layout(p.fields.map(f => Object.assign({}, f, { align: f.type.includes('*') ? 8 : f.align })));
      const pads = L.rows.filter(r => r.pad).reduce((n, r) => n + r.pad, 0);
      o.replaceChildren(table(['Offset', 'Size', 'Field'], L.rows.map(r => r.pad ? [hx(r.at), String(r.pad), '(padding)'] : [hx(r.offset), String(r.size), r.type + ' ' + r.name + (r.count > 1 ? '[' + r.count + ']' : '')])),
        h('p', {}, 'Total size ', h('code', {}, String(L.size) + ' (' + hx(L.size) + ')'), ', aligned to ', h('code', {}, String(L.align)), ', with ', h('code', {}, String(pads)), ' bytes of padding.'),
        explain(['Each field starts at a multiple of its own size (its alignment): a short at an even offset, an int at a multiple of 4, a double or a pointer at a multiple of 8.',
          'Gaps before a field are padding; the struct\'s total size is rounded up to its largest alignment, so arrays of it stay aligned. That total is the stride you see in [rax*size] or an imul.',
          'On 64-bit Windows long is 4 bytes (LLP64), unlike Linux. Reordering fields from largest to smallest removes most padding.']));
    });
  }

  // Chapter 20: where a field is at runtime.
  function fieldAddress(box) {
    const p = inp('000001F4A2C31E60', 'the pointer, from a register or the stack'), off = inp('0x18', 'the field\'s offset in the struct'), size = sel([[8, '8 bytes (pointer, long long, double)'], [4, '4 bytes (int, float)'], [2, '2 bytes (short)'], [1, '1 byte (char)']], 8), o = out();
    box.append(field('Struct pointer', p), field('Field offset', off), field('Field size', size), o);
    live([p, off, size], () => {
      const a = Num.parse(p.value, true), f = Num.parse(off.value, true);
      if (a == null || f == null) return msg(o, 'Enter the pointer and the offset.');
      o.replaceChildren(table(['', 'Value'], [['Field address', hx(a + f, 16)], ['In x64dbg', 'Ctrl+G, then ' + hx(a + f, 16) + ', or the dump: ' + (+size.value === 8 ? 'qword' : +size.value === 4 ? 'dword' : +size.value === 2 ? 'word' : 'byte') + ' ptr [' + (hx(a, 16)) + '+' + hx(f) + ']']]),
        explain(['A field is at struct pointer + offset, exactly what [rcx+' + hx(f) + '] means in the disassembly.',
          'For a linked list, read the next pointer (8 bytes, little-endian) at its offset and repeat with that address; 0 ends the list.',
          'Heap addresses change every run, so record offsets and the struct\'s layout, not the addresses.']));
    });
  }

  // Chapter 21: which flags are set in a value.
  function flagDecoder(box) {
    const v = inp('0x0000002D', 'the value, from a register or memory'), defs = h('textarea', { class: 'mono', rows: 5, spellcheck: 'false' }, 'READ = 0x01\nWRITE = 0x02\nEXEC = 0x04\nADMIN = 0x08\nLOCKED = 0x20');
    const mode = sel([['flags', 'flags: any combination of bits'], ['enum', 'enum: exactly one value']], 'flags'), o = out();
    box.append(field('Value', v), field('Names and values', defs, 'One per line: NAME = value. Copy them from the Enums and flags part of your notes.'), field('Kind', mode), o);
    live([v, defs, mode], () => {
      const x = Num.parse(v.value, true);
      if (x == null) return msg(o, 'Enter a value.');
      const items = [];
      for (const line of defs.value.split('\n')) { const m = line.match(/^\s*([A-Za-z_]\w*)\s*=\s*(\S+)/); if (m) { const n = Num.parse(m[2], false); if (n != null) items.push([m[1], n]); } }
      if (!items.length) return msg(o, 'Enter at least one NAME = value line.');
      if (mode.value === 'enum') {
        const hit = items.find(([, n]) => n === x);
        return o.replaceChildren(table(['Value', 'Name'], [[hx(x), hit ? hit[0] : '(not one of these)']]),
          explain(['An enum holds exactly one of its values, so compare the whole number: cmp eax, ' + hx(x) + ' / je.', hit ? '' : 'An unknown value may be a member you haven\'t named yet, or a flags field after all.']));
      }
      let rest = x;
      const rows = items.map(([n, bit]) => { const on = (x & bit) === bit && bit !== 0n; if (on) rest &= ~bit; return [n, hx(bit), on ? 'set' : '—']; });
      o.replaceChildren(table(['Flag', 'Mask', 'In ' + hx(x)], rows), rest ? h('p', { class: 'warn' }, 'Bits not named above: ' + hx(rest) + ' (binary ' + Num.bin(rest, 32).replace(/^[0 ]+(?=1)/, '') + ').') : null,
        explain(['A flag is set when value AND mask equals the mask: test eax, ' + hx(items[0][1]) + ' / jne is the usual "is it set?" check.',
          'OR sets a flag (or eax, mask), AND with the inverted mask clears it (and eax, ~mask), XOR toggles it.',
          'In Ghidra, a flags enum (with Equates, Chapter 21) shows these names in the Listing instead of the numbers.']));
    });
  }

  Tools.list.push(
    { id: 'arg-location', chapter: 10, title: 'Where an argument lives', about: 'The register or stack slot of a function argument under the Windows x64 calling convention', render: argLocation },
    { id: 'magic-division', chapter: 11, title: 'Magic-number division', about: 'Recover the divisor behind a multiply and shift in optimized code', render: magicDivision },
    { id: 'ieee', chapter: 13, title: 'Floating-point bits', about: 'A double or float as bytes, sign, exponent and fraction, and back', render: ieee },
    { id: 'jump-table', chapter: 15, title: 'Jump-table decoder', about: 'Turn a switch\'s table bytes into case → target', render: jumpTable },
    { id: 'table-index', chapter: 17, title: 'Table index and address', about: 'Which entry of a table an address is, and where entry i lives', render: tableIndex },
    { id: 'struct-layout', chapter: 19, title: 'Struct layout', about: 'Field offsets, padding and size on 64-bit Windows', render: structLayout },
    { id: 'field-address', chapter: 20, title: 'Field address', about: 'Where a struct field is at runtime, from the struct pointer', render: fieldAddress },
    { id: 'flag-decoder', chapter: 21, title: 'Flag and enum decoder', about: 'Which named flags are set in a value, or which enum member it is', render: flagDecoder });
  Tools.list.sort((a, b) => a.chapter - b.chapter);
  window.StructTools = { parseFields, layout };
})();
