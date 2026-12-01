// Note Atlas: predict-first practice for the calculators (Chapters 3 and 4).
// Each card shows a small problem, asks for a prediction, checks it, then explains the reasoning,
// and can send the same values to the calculator to experiment. The point is the mental model,
// not the answer.
'use strict';

const Quiz = (() => {
  const rnd = n => Math.floor(Math.random() * n);
  const pick = a => a[rnd(a.length)];
  const hx = (v, d) => Num.hex(v, d);
  const byte = () => BigInt(rnd(256));

  // Each generator returns { tool, prompt, kind: 'text'|'choice', choices, check(answer), answer, why: [lines], fill: [[inputIndex, value], ...] }
  const gens = {
    numbers() {
      const bits = pick([8, 8, 16]);
      const v = BigInt(rnd(1 << bits));
      const signed = Num.toSigned(v, bits);
      const askSigned = (v >> BigInt(bits - 1)) & 1n ? Math.random() < 0.7 : false;
      const digits = v.toString(16).padStart(bits / 4, '0');
      const why = ['Each hex digit is worth 16 times the digit to its right: ' + digits.split('').map((c, i) => c + '×16^' + (digits.length - 1 - i)).join(' + ') + ' = ' + v + '.'];
      if (askSigned) why.push('The top bit (bit ' + (bits - 1) + ') is 1, so as a signed ' + bits + '-bit number it is negative: ' + v + ' − ' + (1n << BigInt(bits)) + ' = ' + signed + '.');
      else if ((v >> BigInt(bits - 1)) & 1n) why.push('Read as signed it would be ' + signed + ', because the top bit is set.');
      return {
        tool: 'numbers', prompt: [h('code', {}, hx(v, bits / 4)), ' as a ' + bits + '-bit ' + (askSigned ? 'signed' : 'unsigned') + ' number is what in decimal?'], kind: 'text',
        check: a => Num.parse(a, false) === (askSigned ? signed : v), answer: String(askSigned ? signed : v), why,
        fill: [[0, hx(v, bits / 4)], [1, String(bits)]],
      };
    },
    byteOrder() {
      const b = [byte(), byte(), pick([0n, 0n, byte()]), 0n];
      let v = 0n; b.forEach((x, i) => { v |= x << BigInt(8 * i); });
      const hexb = b.map(x => x.toString(16).padStart(2, '0'));
      return {
        tool: 'byte-order', prompt: ['A dump shows the 4 bytes ', h('code', {}, hexb.join(' ')), '. What 32-bit value do they hold on x86 (hex)?'], kind: 'text',
        check: a => Num.parse(a, true) === v, answer: hx(v, 8),
        why: ['x86 is little-endian: the byte at the lowest address is the lowest byte of the value.', 'So read the bytes backwards: ' + hexb.slice().reverse().join(' ') + ' → ' + hx(v, 8) + '.'],
        fill: [[0, hexb.join(' ')]],
      };
    },
    xor() {
      const d = byte(), k = byte(), r = d ^ k;
      const bin = x => x.toString(2).padStart(8, '0').replace(/(.{4})/, '$1 ');
      return {
        tool: 'xor', prompt: [h('code', {}, hx(d, 2)), ' XOR ', h('code', {}, hx(k, 2)), ' is what (hex)?'], kind: 'text',
        check: a => Num.parse(a, true) === r, answer: hx(r, 2),
        why: ['XOR compares the bits one by one: the result bit is 1 where the two bits differ.', bin(d) + '  (' + hx(d, 2) + ')', bin(k) + '  (' + hx(k, 2) + ')', bin(r) + '  (' + hx(r, 2) + ')',
          'XOR the result with ' + hx(k, 2) + ' again and you get ' + hx(d, 2) + ' back: that is why the same key hides and recovers data.'],
        fill: [[0, hx(d, 2).slice(2)], [2, hx(k, 2).slice(2)]],
      };
    },
    subRegisters() {
      const r0 = BigInt.asUintN(64, (BigInt(rnd(2 ** 31)) << 33n) ^ BigInt(rnd(2 ** 31)) ^ 0x8877665544332211n);
      const w = pick(['eax', 'ax', 'al', 'ah']);
      const v = w === 'eax' ? BigInt(rnd(2 ** 31)) : w === 'ax' ? BigInt(rnd(65536)) : byte();
      let r1;
      if (w === 'eax') r1 = v; else if (w === 'ax') r1 = (r0 & ~0xffffn) | v; else if (w === 'al') r1 = (r0 & ~0xffn) | v; else r1 = (r0 & ~0xff00n) | (v << 8n);
      const why = w === 'eax' ? ['Writing a 32-bit register (EAX) clears the top 32 bits of RAX. So RAX becomes just the new value.']
        : ['Writing ' + w.toUpperCase() + ' changes only its ' + (w === 'ax' ? '16' : '8') + ' bits' + (w === 'ah' ? ' (bits 8 to 15)' : '') + '; the rest of RAX keeps its old value.'];
      why.push('RAX: ' + hx(r0, 16) + ' → ' + hx(r1, 16) + '.');
      return {
        tool: 'sub-registers', prompt: ['RAX is ', h('code', {}, hx(r0, 16)), '. After ', h('code', {}, 'mov ' + w + ', ' + hx(v)), ', what is RAX (hex)?'], kind: 'text',
        check: a => Num.parse(a, true) === r1, answer: hx(r1, 16), why,
        fill: [[0, hx(r0, 16)], [1, w], [2, hx(v)]],
      };
    },
    flags() {
      const bits = 32;
      const vals = [[5n, 5n], [4n, 5n], [7n, 3n], [0xFFFFFFFFn, 1n], [1n, 0xFFFFFFFFn], [0x80000000n, 1n], [0n, 0n], [3n, 0x80000000n]];
      const [a, b] = pick(vals);
      const j = pick(JCC.slice(0, 10));
      const f = Tools.flagsOf('cmp', a, b, bits);
      const taken = !!j.test(f);
      return {
        tool: 'compare', prompt: [h('code', {}, 'cmp eax, ebx'), ' with EAX = ', h('code', {}, hx(a, 8)), ' and EBX = ', h('code', {}, hx(b, 8)), ', then ', h('code', {}, j.m), '. Does it jump?'],
        kind: 'choice', choices: ['jumps', 'falls through'], check: x => (x === 'jumps') === taken, answer: taken ? 'jumps' : 'falls through',
        why: Tools.explainFlags('cmp', a, b, bits).concat([j.m + ' jumps if ' + j.when + ', which it reads from ' + j.flags + ' (' + j.kind + '). Here that is ' + (taken ? 'true, so it jumps.' : 'false, so it falls through.')]),
        fill: [[0, 'cmp'], [1, hx(a, 8)], [2, hx(b, 8)], [3, '32']],
      };
    },
  };
  const toolOf = { numbers: 'numbers', 'byte-order': 'byteOrder', xor: 'xor', 'sub-registers': 'subRegisters', compare: 'flags' };

  // A practice card for one tool; onTry(fill) sends the values to the calculator.
  function card(toolId, onTry) {
    const gen = gens[toolOf[toolId]];
    if (!gen) return null;
    const box = h('div', { class: 'quiz' });
    const next = () => {
      const q = gen();
      const answer = h('input', { type: 'text', class: 'mono', placeholder: 'Your prediction', 'aria-label': 'Your prediction' });
      const result = h('div', { class: 'quiz-result', hidden: true });
      const reveal = (ok, given) => {
        result.hidden = false;
        result.replaceChildren(
          ok == null ? h('p', {}, 'Answer: ', h('code', {}, q.answer)) : h('p', { class: ok ? 'yes' : 'no' }, ok ? 'Right: ' : 'Not quite. You said ' + given + '; the answer is ', h('code', {}, q.answer), '.'),
          h('div', { class: 'explain' }, h('strong', {}, 'Why'), h('ul', {}, q.why.map(l => h('li', {}, l)))),
          h('div', { class: 'table-tools' }, h('button', { class: 'btn', onclick: () => onTry(q.tool, q.fill) }, 'Try it in the calculator'), h('button', { class: 'btn', onclick: next }, 'Another one')));
      };
      const controls = q.kind === 'choice'
        ? q.choices.map(c => h('button', { class: 'btn', onclick: () => reveal(q.check(c), c) }, c))
        : [answer, h('button', { class: 'btn btn-primary', onclick: () => { if (answer.value.trim()) reveal(q.check(answer.value), answer.value); } }, 'Check')];
      answer.addEventListener('keydown', e => { if (e.key === 'Enter' && answer.value.trim()) reveal(q.check(answer.value), answer.value); });
      box.replaceChildren(h('div', { class: 'quiz-head' }, h('strong', {}, 'Predict first. '), ...q.prompt),
        h('div', { class: 'table-tools' }, ...controls, h('button', { class: 'btn-link', onclick: () => reveal(null) }, 'Show the answer')), result);
    };
    next();
    return box;
  }
  return { card, gens };
})();
