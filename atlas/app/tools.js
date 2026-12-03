// Note Atlas: calculators for the course. Each tool names the chapter that teaches it; the app shows
// the tools of the chapters you have reached (Settings). Add new tools to Tools.list as chapters
// arrive, with the chapter number that introduces them.
'use strict';

// The conditional jumps of Chapter 4 ("cmp, test and conditional jumps"), with their short opcodes.
const JCC = [
  { m: 'je', alt: 'jz', when: 'a == b (result zero)', flags: 'ZF = 1', kind: 'either', op: 0x74, inv: 'jne', test: f => f.ZF },
  { m: 'jne', alt: 'jnz', when: 'a != b', flags: 'ZF = 0', kind: 'either', op: 0x75, inv: 'je', test: f => !f.ZF },
  { m: 'jl', alt: 'jnge', when: 'a < b', flags: 'SF ≠ OF', kind: 'signed', op: 0x7c, inv: 'jge', test: f => f.SF !== f.OF },
  { m: 'jle', alt: 'jng', when: 'a <= b', flags: 'ZF = 1 or SF ≠ OF', kind: 'signed', op: 0x7e, inv: 'jg', test: f => f.ZF || f.SF !== f.OF },
  { m: 'jg', alt: 'jnle', when: 'a > b', flags: 'ZF = 0 and SF = OF', kind: 'signed', op: 0x7f, inv: 'jle', test: f => !f.ZF && f.SF === f.OF },
  { m: 'jge', alt: 'jnl', when: 'a >= b', flags: 'SF = OF', kind: 'signed', op: 0x7d, inv: 'jl', test: f => f.SF === f.OF },
  { m: 'jb', alt: 'jc, jnae', when: 'a < b', flags: 'CF = 1', kind: 'unsigned', op: 0x72, inv: 'jae', test: f => f.CF },
  { m: 'jbe', alt: 'jna', when: 'a <= b', flags: 'CF = 1 or ZF = 1', kind: 'unsigned', op: 0x76, inv: 'ja', test: f => f.CF || f.ZF },
  { m: 'ja', alt: 'jnbe', when: 'a > b', flags: 'CF = 0 and ZF = 0', kind: 'unsigned', op: 0x77, inv: 'jbe', test: f => !f.CF && !f.ZF },
  { m: 'jae', alt: 'jnb, jnc', when: 'a >= b', flags: 'CF = 0', kind: 'unsigned', op: 0x73, inv: 'jb', test: f => !f.CF },
  { m: 'js', alt: '', when: 'result negative', flags: 'SF = 1', kind: 'signed', op: 0x78, inv: 'jns', test: f => f.SF },
  { m: 'jns', alt: '', when: 'result not negative', flags: 'SF = 0', kind: 'signed', op: 0x79, inv: 'js', test: f => !f.SF },
];
const JCC_ALIASES = { jz: 'je', jnz: 'jne', jnge: 'jl', jng: 'jle', jnle: 'jg', jnl: 'jge', jc: 'jb', jnae: 'jb', jna: 'jbe', jnbe: 'ja', jnb: 'jae', jnc: 'jae' };
function findJcc(name) {
  const n = String(name || '').trim().toLowerCase();
  return JCC.find(j => j.m === (JCC_ALIASES[n] || n)) || null;
}

const Tools = (() => {
  const field = (label, input, hint) => h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), input, hint ? h('span', { class: 'hint' }, hint) : null);
  const inp = (value, placeholder, cls) => h('input', { type: 'text', class: 'mono ' + (cls || ''), value: value || '', placeholder: placeholder || '', spellcheck: 'false' });
  const sel = (options, value) => h('select', {}, options.map(o => h('option', { value: o[0], selected: String(o[0]) === String(value) }, o[1])));
  const table = (head, rows) => h('table', {}, h('thead', {}, h('tr', {}, head.map(x => h('th', {}, x)))),
    h('tbody', {}, rows.map(r => h('tr', {}, r.map((c, i) => h('td', {}, c instanceof Node ? c : i === 0 ? String(c) : h('code', {}, String(c))))))));
  const out = () => h('div', { class: 'tool-out' });
  const sizes = [[8, '8 bits (byte, char)'], [16, '16 bits (short)'], [32, '32 bits (int)'], [64, '64 bits (long long, pointer)']];
  const live = (inputs, fn) => { inputs.forEach(i => i.addEventListener('input', fn)); fn(); };
  const msg = (o, text) => { o.replaceChildren(h('p', { class: 'muted' }, text)); };
  // The reasoning behind a result, so a calculator teaches instead of only answering.
  const explain = lines => h('div', { class: 'explain' }, h('strong', {}, 'Why'), h('ul', {}, lines.filter(Boolean).map(l => h('li', {}, l))));

  function numbers(box) {
    const v = inp('0xFFFFFFFF', '0x1f, 31, 0b11111, -1'), size = sel(sizes, 32), o = out();
    box.append(field('Number', v, 'Hex with 0x (or h at the end), binary with 0b, otherwise decimal.'), field('Size', size), o);
    live([v, size], () => {
      const n = Num.parse(v.value, false), bits = +size.value;
      if (n == null) return msg(o, 'Not a number.');
      const u = Num.toUnsigned(n, bits), s = Num.toSigned(n, bits);
      const fits = n >= -(1n << BigInt(bits - 1)) && n <= Num.mask(bits);
      o.replaceChildren(table(['As', 'Value'], [
        ['Hex', Num.hex(u, bits / 4)], ['Unsigned decimal', u.toString()], ['Signed decimal (two\'s complement)', s.toString()],
        ['Binary', Num.bin(u, bits)], ['Bytes in memory (little-endian)', Num.leBytes(u, bits / 8).join(' ')],
      ]), fits ? null : h('p', { class: 'warn' }, 'This value doesn\'t fit in ' + bits + ' bits; the table shows the low ' + bits + ' bits.'),
      explain(numberWhy(u, s, bits)));
    });
  }
  function numberWhy(u, s, bits) {
    const digits = u.toString(16).padStart(bits / 4, '0').replace(/^0+(?=.)/, '');
    const neg = (u >> BigInt(bits - 1)) & 1n;
    return [
      digits.length <= 4 ? 'Hex to decimal: each digit is worth 16 times the one to its right, so ' + digits.split('').map((c, i) => c + '×16^' + (digits.length - 1 - i)).join(' + ') + ' = ' + u + '.' : 'One hex digit is 4 bits, so ' + bits + ' bits are ' + bits / 4 + ' hex digits.',
      neg ? 'The top bit (bit ' + (bits - 1) + ') is 1, so read as signed the value is negative: ' + u + ' − 2^' + bits + ' = ' + s + '. Which reading is right depends on the code that uses it (for example jl versus jb).'
        : 'The top bit (bit ' + (bits - 1) + ') is 0, so the signed and unsigned readings are the same.',
      'In memory x86 stores the lowest byte first (little-endian), so the bytes appear in the reverse order of the hex digits.',
    ];
  }

  function byteOrder(box) {
    const v = inp('d4 14 00 00', 'bytes as they appear in a dump'), o = out();
    box.append(field('Bytes', v, 'Up to 8 bytes, lowest address first, as hexdump or x64dbg shows them.'), o);
    live([v], () => {
      const b = Num.bytes(v.value);
      if (!b || b.length > 8) return msg(o, 'Type 1 to 8 bytes in hex, such as "d4 14 00 00".');
      let le = 0n, be = 0n;
      b.forEach((x, i) => { le |= BigInt(x) << BigInt(8 * i); be = (be << 8n) | BigInt(x); });
      const bits = b.length * 8;
      o.replaceChildren(table(['Read as', 'Hex', 'Unsigned', 'Signed'], [
        ['Little-endian (x86)', Num.hex(le, b.length * 2), le.toString(), Num.toSigned(le, bits).toString()],
        ['Big-endian', Num.hex(be, b.length * 2), be.toString(), Num.toSigned(be, bits).toString()],
      ]), explain(['x86 is little-endian: the byte at the lowest address is the lowest part of the value.',
        'So read the bytes backwards: ' + Num.bytesHex(b) + ' → ' + Num.bytesHex(b.slice().reverse()) + ' → ' + Num.hex(le, b.length * 2) + '.',
        'Big-endian (network order, many file formats) keeps them in order. The bytes alone never say which one was meant; the code that reads them does.']));
    });
  }

  function textBytes(box) {
    const t = h('textarea', { class: 'mono', rows: 2, spellcheck: 'false' }, 'Config line: ');
    const b = inp('', 'or paste bytes here: 4f 00 4b 00'), o = out();
    box.append(field('Text', t), field('Bytes', b, 'Fill one of the two.'), o);
    const run = (from) => {
      if (from === 'bytes' && b.value.trim()) {
        const arr = Num.bytes(b.value);
        if (!arr) return msg(o, 'Not hex bytes.');
        const ascii = arr.map(x => x >= 0x20 && x < 0x7f ? String.fromCharCode(x) : '.').join('');
        let wide = '';
        for (let i = 0; i + 1 < arr.length; i += 2) { const c = arr[i] | (arr[i + 1] << 8); wide += c >= 0x20 && c < 0x7f ? String.fromCharCode(c) : '.'; }
        o.replaceChildren(table(['Read as', 'Text'], [['ASCII (one byte a character)', ascii], ['UTF-16LE (two bytes a character)', wide]]));
        return;
      }
      const s = t.value;
      const ascii = Array.from(s, ch => ch.charCodeAt(0) & 0xff);
      const wide = []; for (const ch of s) { const c = ch.charCodeAt(0); wide.push(c & 0xff, c >> 8); }
      o.replaceChildren(table(['Encoding', 'Bytes', 'Length'], [
        ['ASCII, with the 00 terminator', Num.bytesHex(ascii.concat([0])), (ascii.length + 1) + ' bytes'],
        ['UTF-16LE (wide), with 00 00', Num.bytesHex(wide.concat([0, 0])), (wide.length + 2) + ' bytes'],
      ]));
    };
    t.addEventListener('input', () => { b.value = ''; run('text'); });
    b.addEventListener('input', () => run('bytes'));
    run('text');
  }

  function xor(box) {
    const d = h('textarea', { class: 'mono', rows: 2, spellcheck: 'false' }, '26 25 2c 2c 2f');
    const dk = sel([['hex', 'hex bytes'], ['text', 'text']], 'hex');
    const k = inp('42', 'key: hex bytes such as 42 or 13 37'), kk = sel([['hex', 'hex bytes'], ['text', 'text']], 'hex'), o = out();
    box.append(field('Data', d), field('Data is', dk), field('Key', k, 'A key shorter than the data repeats.'), field('Key is', kk), o);
    live([d, dk, k, kk], () => {
      const data = dk.value === 'hex' ? Num.bytes(d.value) : Array.from(d.value, c => c.charCodeAt(0) & 0xff);
      const key = kk.value === 'hex' ? Num.bytes(k.value) : Array.from(k.value, c => c.charCodeAt(0) & 0xff);
      if (!data || !data.length) return msg(o, 'Enter the data.');
      if (!key || !key.length) return msg(o, 'Enter a key.');
      const r = data.map((x, i) => x ^ key[i % key.length]);
      o.replaceChildren(table(['Result as', 'Value'], [['Hex', Num.bytesHex(r)], ['Text', r.map(x => x >= 0x20 && x < 0x7f ? String.fromCharCode(x) : '.').join('')]]),
        explain(['XOR works bit by bit: a result bit is 1 where the two bits differ, and 0 where they are the same.',
          ...data.slice(0, 3).map((x, i) => { const bin = v => v.toString(2).padStart(8, '0'); return 'Byte ' + i + ': ' + bin(x) + ' ^ ' + bin(key[i % key.length]) + ' = ' + bin(r[i]) + ' (' + Num.bytesHex([r[i]]) + ')'; }),
          'XOR undoes itself: XOR the result with the same key to get the data back. If you know one original byte, key = stored ^ original.']));
    });
  }

  function flagsOf(op, a, b, bits) {
    const m = Num.mask(bits), top = 1n << BigInt(bits - 1);
    const ua = Num.toUnsigned(a, bits), ub = Num.toUnsigned(b, bits);
    let r, CF = false, OF = false;
    if (op === 'cmp' || op === 'sub') {
      r = (ua - ub) & m; CF = ua < ub; OF = ((ua ^ ub) & (ua ^ r) & top) !== 0n;
    } else if (op === 'add') {
      const full = ua + ub; r = full & m; CF = full > m; OF = (~(ua ^ ub) & (ua ^ r) & top) !== 0n;
    } else { r = ua & ub; }
    return { r, ZF: r === 0n, SF: (r & top) !== 0n, CF, OF };
  }

  function compare(box) {
    const op = sel([['cmp', 'cmp a, b'], ['test', 'test a, b'], ['sub', 'sub a, b'], ['add', 'add a, b']], 'cmp');
    const a = inp('0xFFFFFFFF'), b = inp('1'), size = sel(sizes, 32), o = out();
    box.append(field('Instruction', op), field('a', a), field('b', b), field('Size', size), o);
    live([op, a, b, size], () => {
      const x = Num.parse(a.value), y = Num.parse(b.value), bits = +size.value;
      if (x == null || y == null) return msg(o, 'Enter two numbers.');
      const f = flagsOf(op.value, x, y, bits);
      const bit = v => h('code', { class: v ? 'on' : '' }, v ? '1' : '0');
      o.replaceChildren(
        table(['Result', 'ZF', 'SF', 'CF', 'OF'], [[Num.hex(f.r, bits / 4) + (op.value === 'cmp' || op.value === 'test' ? ' (thrown away)' : ''), bit(f.ZF), bit(f.SF), bit(f.CF), bit(f.OF)]]),
        h('p', {}, 'a reads as ', h('code', {}, Num.toSigned(x, bits).toString()), ' signed and ', h('code', {}, Num.toUnsigned(x, bits).toString()), ' unsigned; b as ',
          h('code', {}, Num.toSigned(y, bits).toString()), ' and ', h('code', {}, Num.toUnsigned(y, bits).toString()), '.'),
        explain(explainFlags(op.value, x, y, bits)),
        table(['Jump', 'Jumps if', 'Flags', 'Kind', 'Here'], JCC.map(j => [j.m + (j.alt ? ' (' + j.alt + ')' : ''), j.when, j.flags, j.kind,
          h('strong', { class: j.test(f) ? 'yes' : 'no' }, j.test(f) ? 'jumps' : 'falls through')])));
    });
  }

  // Why each flag came out the way it did, and what that means for the common jumps.
  function explainFlags(op, a, b, bits) {
    const f = flagsOf(op, a, b, bits);
    const ua = Num.toUnsigned(a, bits), ub = Num.toUnsigned(b, bits), sa = Num.toSigned(a, bits), sb = Num.toSigned(b, bits);
    const lines = [];
    if (op === 'cmp' || op === 'sub') lines.push(op + ' works out a − b = ' + Num.hex(f.r, bits / 4) + (op === 'cmp' ? ' and throws the result away; only the flags remain.' : '.'));
    else if (op === 'add') lines.push('add works out a + b = ' + Num.hex(f.r, bits / 4) + ' (kept to ' + bits + ' bits).');
    else lines.push('test works out a AND b = ' + Num.hex(f.r, bits / 4) + ', throws it away, and always clears CF and OF.');
    lines.push('ZF = ' + (f.ZF ? '1: the result is zero' + (op === 'cmp' ? ', so a and b are equal' : '') : '0: the result is not zero') + '. je jumps when ZF is 1, jne when it is 0.');
    lines.push('SF = ' + (f.SF ? 1 : 0) + ': it copies the top bit of the result.');
    if (op === 'cmp' || op === 'sub') {
      lines.push('CF = ' + (f.CF ? '1: as unsigned numbers ' + ua + ' is below ' + ub + ', so the subtraction borrowed' : '0: as unsigned numbers ' + ua + ' is not below ' + ub) + '. Unsigned jumps (jb, ja) read CF.');
      lines.push('OF = ' + (f.OF ? '1: the true signed result of ' + sa + ' − ' + sb + ' does not fit in ' + bits + ' bits' : '0: the signed result of ' + sa + ' − ' + sb + ' fits') + '. Signed jumps (jl, jg) compare SF with OF.');
      if ((ua < ub) !== (sa < sb)) lines.push('Signed and unsigned disagree here: a is ' + (sa < sb ? 'less' : 'not less') + ' than b as signed, but ' + (ua < ub ? 'below' : 'not below') + ' it as unsigned. That is why the jump the compiler chose tells you the C type.');
    } else if (op === 'add') {
      lines.push('CF = ' + (f.CF ? 1 : 0) + ': ' + (f.CF ? 'the unsigned sum carried out of the top bit.' : 'no carry out of the top bit.'));
      lines.push('OF = ' + (f.OF ? 1 : 0) + ': ' + (f.OF ? 'two values of the same sign gave a result of the other sign.' : 'the signed sum fits.'));
    }
    return lines;
  }

  function subRegisters(box) {
    const before = inp('0x1122334455667788', 'RAX before'), w = sel([['rax', 'mov rax, value'], ['eax', 'mov eax, value'], ['ax', 'mov ax, value'], ['al', 'mov al, value'], ['ah', 'mov ah, value']], 'eax');
    const v = inp('0xAABB'), o = out();
    box.append(field('RAX before', before), field('Instruction', w), field('Value', v), o);
    const pieces = r => [['RAX', Num.hex(r, 16)], ['EAX', Num.hex(r & 0xffffffffn, 8)], ['AX', Num.hex(r & 0xffffn, 4)], ['AH', Num.hex((r >> 8n) & 0xffn, 2)], ['AL', Num.hex(r & 0xffn, 2)]];
    live([before, w, v], () => {
      const r0 = Num.parse(before.value, true), x = Num.parse(v.value);
      if (r0 == null || x == null) return msg(o, 'Enter RAX and a value.');
      const r = Num.toUnsigned(r0, 64);
      let r1;
      switch (w.value) {
        case 'rax': r1 = Num.toUnsigned(x, 64); break;
        case 'eax': r1 = Num.toUnsigned(x, 32); break;                       // writing a 32-bit piece zeroes the top half
        case 'ax': r1 = (r & ~0xffffn) | Num.toUnsigned(x, 16); break;
        case 'al': r1 = (r & ~0xffn) | Num.toUnsigned(x, 8); break;
        default: r1 = (r & ~0xff00n) | (Num.toUnsigned(x, 8) << 8n);
      }
      const p0 = pieces(r), p1 = pieces(r1);
      o.replaceChildren(table(['Register', 'Before', 'After'], p0.map((p, i) => [p[0], p[1], p1[i][1]])),
        h('p', { class: 'muted' }, w.value === 'eax' ? 'A write to a 32-bit register clears the top 32 bits of the 64-bit register.' : w.value === 'rax' ? 'The whole register is replaced.' : 'Writing an 8- or 16-bit piece leaves the other bits alone.'));
    });
  }

  function rflags(box) {
    const v = inp('0x246', 'RFLAGS as x64dbg shows it'), o = out();
    const bits = [[0, 'CF', 'Carry'], [2, 'PF', 'Parity'], [4, 'AF', 'Adjust'], [6, 'ZF', 'Zero'], [7, 'SF', 'Sign'], [8, 'TF', 'Trap'], [9, 'IF', 'Interrupt'], [10, 'DF', 'Direction'], [11, 'OF', 'Overflow']];
    box.append(field('RFLAGS', v, 'Hex, as in x64dbg\'s register pane.'), o);
    live([v], () => {
      const n = Num.parse(v.value, true);
      if (n == null) return msg(o, 'Enter a hex value.');
      o.replaceChildren(table(['Bit', 'Flag', 'Name', 'Value'], bits.map(([b, f, name]) => [String(b), f, name, h('code', { class: (n >> BigInt(b)) & 1n ? 'on' : '' }, String((n >> BigInt(b)) & 1n))])));
    });
  }

  function ripRelative(box) {
    const at = inp('0x1400014e0', 'address of the instruction'), len = inp('7', 'instruction length in bytes'), disp = inp('0x2b1c', 'displacement: 0x2b1c, -0x10, or bytes 1c 2b 00 00'), o = out();
    box.append(field('Instruction address', at), field('Length', len, 'Count the instruction\'s bytes in the listing.'), field('Displacement', disp, 'The 32-bit number in the instruction, or its four bytes.'), o);
    live([at, len, disp], () => {
      const a = Num.parse(at.value, true), l = Num.parse(len.value, false);
      let d;
      const b = Num.bytes(disp.value);
      if (b && b.length === 4 && /\s/.test(disp.value.trim())) { d = 0n; b.forEach((x, i) => { d |= BigInt(x) << BigInt(8 * i); }); d = Num.toSigned(d, 32); }
      else d = Num.parse(disp.value, true);
      if (a == null || l == null || d == null) return msg(o, 'Enter all three.');
      const next = a + l, t = next + d;
      o.replaceChildren(table(['Step', 'Value'], [['Next instruction (RIP when it runs)', Num.hex(next)], ['+ displacement', d.toString() + ' (' + (d < 0 ? '-' + Num.hex(-d) : Num.hex(d)) + ')'], ['Target', Num.hex(t)]]),
        h('p', { class: 'muted' }, 'RIP-relative operands count from the end of the instruction, not its start (Chapter 5).'));
    });
  }

  function shortJump(box) {
    const at = inp('0x140001523', 'address of the jump'), b = inp('75 0e', 'its bytes, from the listing'), o = out();
    box.append(field('Jump address', at), field('Bytes', b, 'A short jump is 2 bytes (7x rel8); a near one is 6 bytes (0f 8x rel32).'), o);
    live([at, b], () => {
      const a = Num.parse(at.value, true), bytes = Num.bytes(b.value);
      if (a == null || !bytes) return msg(o, 'Enter the address and the bytes.');
      let j, len, rel;
      if (bytes.length >= 2 && bytes[0] >= 0x70 && bytes[0] <= 0x7f) { len = 2; rel = BigInt(bytes[1] << 24 >> 24); j = JCC.find(x => x.op === bytes[0]); }
      else if (bytes.length >= 6 && bytes[0] === 0x0f && bytes[1] >= 0x80 && bytes[1] <= 0x8f) {
        len = 6; rel = Num.toSigned(BigInt(bytes[2]) | BigInt(bytes[3]) << 8n | BigInt(bytes[4]) << 16n | BigInt(bytes[5]) << 24n, 32);
        j = JCC.find(x => x.op === bytes[1] - 0x10);
      } else if (bytes.length >= 2 && bytes[0] === 0xeb) { len = 2; rel = BigInt(bytes[1] << 24 >> 24); j = { m: 'jmp', when: 'always', flags: 'none' }; }
      else return msg(o, 'Not a jump this tool knows: expected 7x xx, 0f 8x xx xx xx xx or eb xx.');
      const target = a + BigInt(len) + rel;
      const rows = [['Instruction', (j ? j.m : '?') + ' ' + Num.hex(target)], ['Jumps if', j ? j.when + ' (' + j.flags + ')' : '?'], ['Falls through to', Num.hex(a + BigInt(len))]];
      const patches = [];
      if (len === 2 && j && j.m !== 'jmp') {
        const inv = findJcc(j.inv);
        patches.push(['Always jump', 'eb ' + Num.bytesHex([bytes[1]]), 'jmp ' + Num.hex(target)]);
        patches.push(['Never jump', '90 90', 'nop, nop']);
        if (inv) patches.push(['Opposite condition', Num.bytesHex([inv.op, bytes[1]]), inv.m + ' ' + Num.hex(target)]);
      } else if (len === 6 && j) {
        const r5 = Num.toUnsigned(rel + 1n, 32);   // jmp rel32 is 5 bytes, one shorter, so add 1; then a nop
        patches.push(['Always jump', 'e9 ' + Num.leBytes(r5, 4).join(' ') + ' 90', 'jmp ' + Num.hex(target) + ', nop']);
        patches.push(['Never jump', '90 90 90 90 90 90', 'six nops']);
      }
      o.replaceChildren(table(['', 'Value'], rows),
        patches.length ? h('div', {}, h('h4', {}, 'Patches of the same length'), table(['Effect', 'New bytes', 'Becomes'], patches)) : null);
    });
  }

  function addresses(box) {
    const base = inp('0x140000000', 'image base'), v = inp('0x1400014d4', 'an address or an offset'), o = out();
    box.append(field('Image base', base, 'From Ghidra\'s Memory Map or the PE header.'), field('Address or offset', v), o);
    live([base, v], () => {
      const b = Num.parse(base.value, true), x = Num.parse(v.value, true);
      if (b == null || x == null) return msg(o, 'Enter both.');
      const off = x >= b ? x - b : x;
      o.replaceChildren(table(['', 'Value'], [['Offset from the image base (for your notes)', Num.hex(off)], ['Address with this base', Num.hex(off + b)]]));
    });
  }

  // RVA, VA and file offset (Chapter 6). Uses the section table of one of your programs, or one you
  // type, because the file offset depends on where each section's bytes sit in the file.
  function addressKinds(box) {
    const prog = h('select', { 'aria-label': 'Sections from program' }, h('option', { value: '' }, 'Type the sections below'));
    const secs = h('textarea', { class: 'mono', rows: 3, spellcheck: 'false' }, '.text  0x1000 0x6c88 0x400 0x6e00\n.rdata 0x9000 0xe20 0x7400 0x1000\n.bss   0xc000 0xb80 0 0');
    const base = inp('0x140000000', 'image base'), v = inp('0x1400014d4'), kind = sel([['va', 'VA (address with the image base)'], ['rva', 'RVA (offset from the image base)'], ['file', 'File offset (position in the .exe)']], 'va'), o = out();
    box.append(field('Sections from', prog, 'Read the file in a program\'s Target part to fill its section table.'), field('Image base', base),
      field('Sections', secs, 'One per line: name, RVA, size in memory, file offset, size in file (as objdump -h shows them).'), field('Value', v), field('The value is a', kind), o);
    (async () => {
      try {
        for (const p of await api('GET', 'programs')) prog.appendChild(h('option', { value: p.id }, p.name || p.id));
      } catch (e) { /* no server: typing works */ }
    })();
    prog.addEventListener('change', async () => {
      if (!prog.value) return;
      const d = await api('GET', 'programs/' + encodeURIComponent(prog.value));
      base.value = (d.target && d.target.imageBase) || '0x140000000';
      secs.value = (d.sections || []).map(s => [s.name, s.va, s.vsize, s.rawOffset, s.rawSize].join(' ')).join('\n');
      run();
    });
    const run = () => {
      const b = Num.parse(base.value, true), x = Num.parse(v.value, true);
      if (b == null || x == null) return msg(o, 'Enter the image base and a value.');
      const doc = { sections: secs.value.split('\n').map(l => l.trim().split(/\s+/)).filter(p => p.length >= 5).map(p => ({ name: p[0], va: p[1], vsize: p[2], rawOffset: p[3], rawSize: p[4] })) };
      let rva, how = [];
      if (kind.value === 'va') { rva = x - b; how.push('RVA = VA − image base = ' + Num.hex(x) + ' − ' + Num.hex(b) + ' = ' + Num.hex(rva) + '.'); }
      else if (kind.value === 'rva') { rva = x; how.push('The value is already an RVA: an offset from wherever the image is loaded.'); }
      else {
        rva = AddrKinds.rvaOf(doc, x);
        if (rva == null) return o.replaceChildren(h('p', { class: 'warn' }, 'File offset ' + Num.hex(x) + ' is not inside any section\'s data in the file (it may be in the headers).'));
        how.push('The file offset falls in a section\'s data, so RVA = section RVA + (file offset − section file offset) = ' + Num.hex(rva) + '.');
      }
      const fo = AddrKinds.fileOffset(doc, rva);
      how.push('VA = image base + RVA = ' + Num.hex(b + rva) + '. With ASLR the base changes each run (x64dbg shows a different VA), but the RVA stays the same.');
      how.push(fo.off != null ? 'File offset: ' + fo.why + ' = ' + Num.hex(fo.off) + '. RVA and file offset are usually different numbers, because sections are laid out differently on disk and in memory.' : 'File offset: none (' + fo.why + ').');
      o.replaceChildren(table(['Kind', 'Value'], [['RVA', Num.hex(rva)], ['VA', Num.hex(b + rva)], ['File offset', fo.off != null ? Num.hex(fo.off) : '—'], ['Section', AddrKinds.sectionOf(doc, rva) || '—']]), explain(how));
    };
    live([base, v, kind, secs], run);
  }

  // movzx and movsx (Chapter 5): widening a byte or word, with zeros or with copies of its top bit.
  function extend(box) {
    const v = inp('0xF6', 'a byte or word, such as 0xF6'), from = sel([[8, '8 bits (byte)'], [16, '16 bits (word)']], 8), to = sel([[32, '32 bits (EAX)'], [64, '64 bits (RAX)']], 32), o = out();
    box.append(field('Value', v), field('From', from), field('To', to), o);
    live([v, from, to], () => {
      const n = Num.parse(v.value, true), fb = +from.value, tb = +to.value;
      if (n == null) return msg(o, 'Enter a value.');
      const u = Num.toUnsigned(n, fb), top = (u >> BigInt(fb - 1)) & 1n;
      const zx = u, sx = Num.toUnsigned(Num.toSigned(u, fb), tb);
      o.replaceChildren(table(['Instruction', 'Result', 'As a number'], [
        ['movzx (zero-extend)', Num.hex(zx, tb / 4), zx.toString() + ' (unsigned)'],
        ['movsx (sign-extend)', Num.hex(sx, tb / 4), Num.toSigned(sx, tb).toString() + ' (signed)'],
      ]), explain([
        'movzx fills the new upper bits with zeros, so the value stays ' + u + ': the C type was unsigned (unsigned char, uint8_t).',
        'movsx copies the top bit (bit ' + (fb - 1) + ', here ' + top + ') into every new bit, so the signed value stays ' + Num.toSigned(u, fb) + ': the C type was signed (char, short).',
        top ? 'The top bit is 1, so the two results differ. Seeing movsx rather than movzx tells you the variable is signed.' : 'The top bit is 0, so both give the same result here; try a value of 0x80 or more.',
      ]));
    });
  }

  // Ghidra and x64dbg addresses (Chapter 8): the same RVA under two different bases.
  function debuggerAddresses(box) {
    const gb = inp('0x140000000', 'Ghidra image base'), xb = inp('00007FF6A1B20000', 'x64dbg base this run'), v = inp('00007FF6A1B214D4', 'an address');
    const kind = sel([['x64dbg', 'an x64dbg address'], ['ghidra', 'a Ghidra address'], ['rva', 'an RVA']], 'x64dbg'), o = out();
    box.append(field('Ghidra image base', gb), field('x64dbg base (this run)', xb, 'In x64dbg: the Symbols tab, the base address of the .exe (it ends in 0000), as in Chapter 8.'),
      field('Address', v), field('It is', kind), o);
    live([gb, xb, v, kind], () => {
      const g = Num.parse(gb.value, true), x = Num.parse(xb.value, true), a = Num.parse(v.value, true);
      if (g == null || x == null || a == null) return msg(o, 'Enter both bases and an address.');
      const rva = kind.value === 'x64dbg' ? a - x : kind.value === 'ghidra' ? a - g : a;
      if (rva < 0n) return msg(o, 'That address is below its base: check which tool it came from.');
      o.replaceChildren(table(['Where', 'Address'], [['RVA (for your notes)', Num.hex(rva)], ['Ghidra', Num.hex(g + rva)], ['x64dbg (this run)', Num.hex(x + rva, 16)]]),
        explain(['RVA = ' + (kind.value === 'x64dbg' ? 'x64dbg address − x64dbg base' : kind.value === 'ghidra' ? 'Ghidra address − Ghidra base' : 'the value itself') + ' = ' + Num.hex(rva) + '.',
          'Ghidra loads the program at its preferred base; Windows (ASLR) picks a new base each run, which x64dbg shows. The RVA is the same in both, so add it to the other base.',
          'Restarting the program in x64dbg can change its base: update the base, not your notes.']));
    });
  }

  const list = [
    { id: 'numbers', chapter: 3, title: 'Number converter', about: 'Hex, decimal, binary and signed values of one number', render: numbers },
    { id: 'byte-order', chapter: 3, title: 'Byte order', about: 'Read bytes from a dump as a little-endian value', render: byteOrder },
    { id: 'text-bytes', chapter: 3, title: 'Text and bytes', about: 'ASCII and UTF-16LE bytes of a string, and back', render: textBytes },
    { id: 'xor', chapter: 3, title: 'XOR', about: 'XOR data with a repeating key', render: xor },
    { id: 'sub-registers', chapter: 4, title: 'Sub-registers', about: 'What writing EAX, AX, AH or AL does to RAX', render: subRegisters },
    { id: 'compare', chapter: 4, title: 'Flags and jumps', about: 'The flags cmp, test, sub or add sets, and which jumps are taken', render: compare },
    { id: 'rflags', chapter: 4, title: 'RFLAGS decoder', about: 'The flag bits in an RFLAGS value', render: rflags },
    { id: 'addresses', chapter: 2, title: 'Offsets and addresses', about: 'Convert between an address (VA) and its offset from the image base (RVA)', render: addresses },
    { id: 'address-kinds', chapter: 6, title: 'RVA, VA and file offset', about: 'Where a byte is in memory and where it is in the .exe on disk, worked out from the section table', render: addressKinds },
    { id: 'extend', chapter: 5, title: 'Zero and sign extension', about: 'What movzx and movsx make of a byte or word, and what that says about the C type', render: extend },
    { id: 'debugger-addresses', chapter: 8, title: 'Ghidra and x64dbg addresses', about: 'Convert between Ghidra, x64dbg and RVA when ASLR moves the program', render: debuggerAddresses },
    { id: 'rip-relative', chapter: 5, title: 'RIP-relative target', about: 'Work out where [rip+disp] points', render: ripRelative },
    { id: 'short-jump', chapter: 5, title: 'Jump decoder and patches', about: 'Decode a conditional jump and list same-length patches', render: shortJump },
  ];
  list.sort((a, b) => a.chapter - b.chapter);
  const ui = { field, inp, sel, table, out, live, msg, explain, sizes };
  return { list, flagsOf, explainFlags, ui };
})();
