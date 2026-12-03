// Note Atlas: parts of the notes for Chapters 10 to 21 that hold small tables of their own:
// stack frames (10), switch tables (15), structs (19, with type archives from 20) and enums and
// flags (21). Each is a list of cards; each card has a few header fields and one or more tables.
// Protections (9) and the script log (23) are plain tables, defined in app.js's SECTIONS.
'use strict';

// One card list. spec: { list, head: [[key, label, type, opts]], subs: [{ key, title, cols, blank }], extra(rec), make(), addText }
function cardList(sec, spec) {
  const doc = state.doc, items = doc[spec.list];
  const cards = items.map((rec, i) => {
    const head = h('div', { class: 'card-head wrap' },
      spec.head.map(([key, label, type, opts]) => h('label', { class: 'inline card-field' + (type === 'text' && !opts ? ' grow' : '') }, label, ' ',
        editor(rec, key, type, Object.assign({ label, onchange: () => { if (spec.onChange) spec.onChange(rec, cardEl); } }, opts || {})))),
      linkButton(rec),
      h('button', { class: 'icon', title: 'Remove', 'aria-label': 'Remove ' + sec.title, onclick: () => { items.splice(i, 1); pruneLinks(doc); changed(); rerender(sec.id); } }, '×'));
    const subs = spec.subs.map(sub => {
      const rows = rec[sub.key] = rec[sub.key] || [];
      const body = h('tbody', {}, rows.map((row, ri) => h('tr', {},
        sub.cols.map(c => h('td', { class: 'col-' + c.type }, editor(row, c.key, c.type, { label: c.label, options: c.options, onchange: () => { if (spec.onChange) spec.onChange(rec, cardEl); } }))),
        h('td', { class: 'row-actions' },
          h('button', { class: 'icon', title: 'Move up', 'aria-label': 'Move up', disabled: ri === 0, onclick: () => { rows.splice(ri - 1, 0, rows.splice(ri, 1)[0]); changed(); rerender(sec.id); } }, '↑'),
          h('button', { class: 'icon', title: 'Remove row', 'aria-label': 'Remove row', onclick: () => { rows.splice(ri, 1); changed(); rerender(sec.id); } }, '×')))));
      return h('div', { class: 'card-sub' }, h('h4', {}, sub.title),
        h('div', { class: 'table-wrap' }, h('table', { class: 'edit' }, h('thead', {}, h('tr', {}, sub.cols.map(c => h('th', {}, thLabel(c.label))), h('th', {}))), body)),
        h('div', { class: 'table-tools' }, h('button', { class: 'btn btn-small', onclick: () => { rows.push(sub.blank()); changed(); rerender(sec.id); } }, 'Add a row'),
          sub.tools ? sub.tools(rec) : null));
    });
    const extraBox = h('div', { class: 'card-extra' });
    const cardEl = h('div', { class: 'card', 'data-uid': rec.uid, 'data-offset': rec.offset || '' }, head, subs, extraBox);
    if (spec.extra) extraBox.replaceChildren(...[].concat(spec.extra(rec)).filter(Boolean));
    cardEl.refresh = () => { if (spec.extra) extraBox.replaceChildren(...[].concat(spec.extra(rec)).filter(Boolean)); };
    return cardEl;
  });
  return [...cards, h('div', { class: 'table-tools' }, h('button', { class: 'btn', onclick: () => { items.push(spec.make()); changed(); rerender(sec.id); } }, spec.addText),
    spec.hint ? h('span', { class: 'hint' }, spec.hint) : null)];
}
const refreshCard = (rec, el) => { if (el && el.refresh) el.refresh(); };
const codeDialog = (title, text) => dialog(title, [h('p', { class: 'muted' }, 'In Ghidra: Data Type Manager → the program\'s archive → right-click → Parse C Source…, or File → Parse C Source. Copy this text:'),
  h('pre', {}, h('code', {}, text)), h('button', { class: 'btn', onclick: () => { try { navigator.clipboard.writeText(text); } catch (e) { /* select by hand */ } } }, 'Copy')]);
const cIdent = s => (String(s || '').replace(/[^A-Za-z0-9_]/g, '_').replace(/^(\d)/, '_$1') || 'unnamed');

// --- Chapter 10: stack frames -----------------------------------------------------------
const ARG_REGS = ['RCX', 'RDX', 'R8', 'R9'], FP_REGS = ['XMM0', 'XMM1', 'XMM2', 'XMM3'];
function argSlot(i, type) {
  const fp = /double|float/.test(type || '');
  if (i <= 4) return (fp ? FP_REGS : ARG_REGS)[i - 1];
  return '[rbp+' + Num.hex(0x30 + 8 * (i - 5)) + ']';
}
function framesBody(sec) {
  return cardList(sec, {
    list: 'frames', addText: 'Add a stack frame', hint: 'One card per function you study: its arguments, its locals and what it returns.',
    make: () => ({ uid: uid(), links: [], name: '', offset: '', frameSize: '', returns: '', args: [], locals: [] }),
    head: [['name', 'Function', 'mono'], ['offset', 'RVA', 'addr'], ['frameSize', 'Frame size', 'mono', { placeholder: 'sub rsp, 0x40' }], ['returns', 'Returns', 'text', { placeholder: 'int in EAX' }]],
    subs: [
      { key: 'args', title: 'Arguments', cols: [COL('index', '#', 'mono'), COL('type', 'Type', 'mono'), COL('name', 'Name', 'mono'), COL('where', 'Where', 'mono'), COL('note', 'Note')],
        blank: () => ({ index: '', type: 'int', name: '', where: '', note: '' }),
        tools: rec => h('button', { class: 'btn btn-small', title: 'Fill the Where column from the argument number and type (Windows x64)', onclick: () => {
          rec.args.forEach((a, k) => { if (!a.index) a.index = String(k + 1); if (!a.where) a.where = argSlot(+a.index || k + 1, a.type); });
          changed(); rerender(sec.id);
        } }, 'Fill in where each argument is') },
      { key: 'locals', title: 'Locals', cols: [COL('where', 'Where', 'mono'), COL('size', 'Size', 'mono'), COL('type', 'Type', 'mono'), COL('name', 'Name', 'mono'), COL('note', 'Note')],
        blank: () => ({ where: '', size: '', type: '', name: '', note: '' }) },
    ],
    extra: rec => {
      const stackArgs = rec.args.filter(a => +a.index > 4).length;
      return h('p', { class: 'hint' }, 'Arguments 1 to 4 arrive in RCX, RDX, R8, R9 (XMM0 to XMM3 for doubles); from the 5th they are on the stack at [rbp+0x30], [rbp+0x38]… after push rbp / mov rbp, rsp.' +
        (stackArgs ? ' This function takes ' + stackArgs + ' on the stack.' : ''));
    },
  });
}

// --- Chapter 15: switch tables --------------------------------------------------------------
function switchesBody(sec) {
  return cardList(sec, {
    list: 'switches', addText: 'Add a switch', hint: 'Decode the table bytes with the Jump-table decoder on the Tools page, then record each case here.',
    make: () => ({ uid: uid(), links: [], offset: '', table: '', first: '', count: '', fallback: '', note: '', cases: [] }),
    head: [['offset', 'Jump (RVA)', 'addr'], ['table', 'Table (RVA)', 'addr'], ['first', 'Lowest case', 'mono'], ['count', 'Cases', 'mono'], ['fallback', 'Default goes to', 'addr'], ['note', 'Note', 'text']],
    subs: [{ key: 'cases', title: 'Cases', cols: [COL('value', 'Case', 'mono'), COL('target', 'Target (RVA)', 'addr'), COL('meaning', 'What it does')],
      blank: () => ({ value: '', target: '', meaning: '' }) }],
  });
}

// --- Chapters 19 and 20: structs ---------------------------------------------------------------
function structCheck(rec) {
  const f = rec.fields.map(x => ({ o: Num.parse(x.offset, true), s: Num.parse(x.size, false), x })).filter(x => x.o != null && x.s != null && x.s > 0n).sort((a, b) => (a.o < b.o ? -1 : 1));
  const notes = [];
  let end = 0n;
  for (const x of f) {
    if (x.o > end) notes.push('gap of ' + (x.o - end) + ' bytes at ' + Num.hex(end) + ' (padding, or a field you haven\'t found)');
    if (x.o < end) notes.push((x.x.name || 'a field') + ' at ' + Num.hex(x.o) + ' overlaps the field before it');
    if (x.o + x.s > end) end = x.o + x.s;
  }
  const size = Num.parse(rec.size, true);
  if (size != null && end > size) notes.push('the fields end at ' + Num.hex(end) + ', past the size ' + Num.hex(size));
  else if (size != null && end < size) notes.push(String(size - end) + ' bytes after the last field (tail padding, or more fields)');
  return { end, notes };
}
function structToC(rec) {
  const name = cIdent(rec.name);
  const f = rec.fields.map(x => ({ o: Num.parse(x.offset, true), s: Num.parse(x.size, false), x })).filter(x => x.o != null && x.s != null).sort((a, b) => (a.o < b.o ? -1 : 1));
  const L = ['struct ' + name + ' {'];
  let at = 0n, pad = 0;
  for (const x of f) {
    if (x.o > at) { L.push('    char pad' + pad++ + '[' + (x.o - at) + '];    /* ' + Num.hex(at) + ' */'); at = x.o; }
    if (x.o < at) continue;   // overlapping: left out
    const type = x.x.type || 'char', fname = cIdent(x.x.name || 'field_' + x.o.toString(16));
    const elem = window.StructTools ? (StructTools.parseFields(type + ' ' + fname).fields || [])[0] : null;
    const arr = elem && BigInt(elem.size) < x.s && x.s % BigInt(elem.size) === 0n ? '[' + (x.s / BigInt(elem.size)) + ']' : '';
    L.push('    ' + type + ' ' + fname + arr + ';    /* ' + Num.hex(x.o) + ' */');
    at = x.o + x.s;
  }
  const size = Num.parse(rec.size, true);
  if (size != null && size > at) L.push('    char pad' + pad + '[' + (size - at) + '];    /* ' + Num.hex(at) + ' */');
  L.push('};');
  return L.join('\n');
}
function structsBody(sec) {
  const head = [['name', 'Name', 'mono'], ['size', 'Size', 'mono', { placeholder: '0x28' }], ['note', 'Note', 'text']];
  if (reached() >= 20) head.splice(2, 0, ['archive', 'Type archive', 'mono', { placeholder: 'warehouse.gdt' }]);
  return cardList(sec, {
    list: 'structs', addText: 'Add a struct', hint: 'Record each field as you find it (the offset in [rcx+0x10], the size from the access). Gaps and overlaps are flagged.',
    make: () => ({ uid: uid(), links: [], name: '', size: '', archive: '', note: '', fields: [] }),
    head,
    subs: [{ key: 'fields', title: 'Fields', cols: [COL('offset', 'Offset', 'mono'), COL('size', 'Size', 'mono'), COL('type', 'Type', 'mono'), COL('name', 'Name', 'mono'), COL('note', 'How you know')],
      blank: () => ({ offset: '', size: '', type: '', name: '', note: '' }),
      tools: rec => [h('button', { class: 'btn btn-small', onclick: () => { rec.fields.sort((a, b) => { const x = Num.parse(a.offset, true), y = Num.parse(b.offset, true); return x == null ? 1 : y == null ? -1 : x < y ? -1 : x > y ? 1 : 0; }); changed(); rerender(sec.id); } }, 'Sort by offset'),
        h('button', { class: 'btn btn-small', onclick: () => codeDialog('struct ' + (rec.name || ''), structToC(rec)) }, 'Copy as C')] }],
    onChange: refreshCard,
    extra: rec => { const c = structCheck(rec); return c.notes.length ? h('ul', { class: 'struct-notes' }, c.notes.map(n => h('li', {}, n))) : (rec.fields.length ? h('p', { class: 'hint' }, 'No gaps or overlaps.') : null); },
  });
}

// --- Chapter 21: enums and flags ----------------------------------------------------------
function enumToC(rec) {
  const name = cIdent(rec.name);
  return 'typedef enum ' + name + ' {\n' + rec.members.filter(m => m.name).map(m => '    ' + cIdent(m.name) + ' = ' + (m.value || '0')).join(',\n') + '\n} ' + name + ';';
}
function decodeWith(rec, value) {
  const v = Num.parse(value, true);
  if (v == null) return '';
  const ms = rec.members.map(m => [m.name, Num.parse(m.value, false)]).filter(([n, x]) => n && x != null);
  if (rec.kind === 'enum') { const hit = ms.find(([, x]) => x === v); return hit ? hit[0] : 'not a member'; }
  let rest = v; const on = [];
  for (const [n, x] of ms) if (x !== 0n && (v & x) === x) { on.push(n); rest &= ~x; }
  return (on.length ? on.join(' | ') : 'no named flags') + (rest ? ' + unnamed bits ' + Num.hex(rest) : '');
}
function enumsBody(sec) {
  return cardList(sec, {
    list: 'enums', addText: 'Add an enum or flags set', hint: 'An enum holds one value; flags combine bits. Name each value once you know what it means.',
    make: () => ({ uid: uid(), links: [], name: '', kind: 'flags', size: '4', note: '', members: [], test: '' }),
    head: [['name', 'Name', 'mono'], ['kind', 'Kind', 'select', { options: ['flags', 'enum'] }], ['size', 'Bytes', 'select', { options: ['1', '2', '4', '8'] }], ['note', 'Note', 'text']],
    subs: [{ key: 'members', title: 'Values', cols: [COL('name', 'Name', 'mono'), COL('value', 'Value', 'mono'), COL('note', 'How you know')],
      blank: () => ({ name: '', value: '', note: '' }),
      tools: rec => h('button', { class: 'btn btn-small', onclick: () => codeDialog('enum ' + (rec.name || ''), enumToC(rec)) }, 'Copy as C') }],
    onChange: refreshCard,
    extra: rec => {
      const res = h('code', {}, decodeWith(rec, rec.test));
      const i = h('input', { type: 'text', class: 'mono', value: rec.test || '', placeholder: 'a value, such as 0x2D', 'aria-label': 'Decode a value' });
      i.addEventListener('input', () => { rec.test = i.value; changed(); res.textContent = decodeWith(rec, i.value); });
      return h('div', { class: 'table-tools' }, h('span', {}, 'Decode a value:'), i, h('span', {}, '→'), res);
    },
  });
}

const PART_BODIES = { frames: framesBody, switches: switchesBody, structs: structsBody, enums: enumsBody };
