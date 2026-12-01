// Note Atlas: importing what Ghidra found (Chapter 7). atlas\ghidra\ExportToAtlas.java writes a
// JSON file with the program's functions and strings and the XREFs between them. Importing merges
// it into the open program's notes:
//   - you pick the strings that matter (as with Pick strings); the functions that reference them
//     come along, linked to them (the function "references" the string);
//   - optionally every other function too, and the "calls" links between imported functions;
//   - nothing you wrote is overwritten: a function already in your notes at the same RVA keeps
//     your name, purpose and confidence; only empty fields are filled.
// A journal entry records what was imported, from which file and hash.
'use strict';

async function importFromGhidra() {
  const doc = state.doc;
  const f = await chooseFile('.json');
  if (!f) return;
  let data;
  try { data = JSON.parse(await f.text()); } catch (e) { return alertBox('Import from Ghidra', 'That file is not JSON.'); }
  if (!data || data.format !== 'ghidra-atlas-import') return alertBox('Import from Ghidra', 'That is not an export from ExportToAtlas.java (Chapter 7 shows how to run it).');
  if (data.version > 1) return alertBox('Import from Ghidra', 'This export comes from a newer ExportToAtlas.java. Rebuild the kit to update the Atlas.');
  const sha = String(data.sha256 || '').toLowerCase();
  const mismatch = sha && doc.target.sha256 && sha !== doc.target.sha256.toLowerCase();

  const fns = data.functions || [], strs = data.strings || [];
  const fnByRva = new Map(fns.map(x => [Addr.key(x.rva), x]));
  const opts = { all: false, thunks: false, calls: true };
  const picked = new Set();
  const filter = h('input', { type: 'search', placeholder: 'Filter, such as "password" or "%s"', 'aria-label': 'Filter strings' });
  const list = h('div', { class: 'pick-list' });
  const draw = () => {
    const q = filter.value.toLowerCase();
    list.replaceChildren(...strs.map((s, i) => [s, i]).filter(([s]) => !q || s.text.toLowerCase().includes(q)).slice(0, 500).map(([s, i]) => h('label', { class: 'pick' },
      h('input', { type: 'checkbox', checked: picked.has(i), onchange: e => { if (e.target.checked) picked.add(i); else picked.delete(i); } }),
      h('code', {}, s.rva), ' ', h('span', { class: 'enc' }, s.encoding === 'ASCII' ? '' : 'wide'), ' ', s.text,
      s.refs && s.refs.length ? h('span', { class: 'hint' }, ' · used by ' + s.refs.length + ' function' + (s.refs.length > 1 ? 's' : '')) : null)));
  };
  filter.addEventListener('input', draw);
  draw();
  const nonThunk = fns.filter(x => !x.thunk).length;
  dialog('Import from Ghidra: ' + (data.program || f.name), [
    mismatch ? h('p', { class: 'warn' }, 'The SHA-256 in this export (' + sha.slice(0, 16) + '…) is not the one in your Target (' + doc.target.sha256.slice(0, 16) + '…). It may be a different build of the program.') : null,
    h('p', { class: 'muted' }, fns.length + ' functions and ' + strs.length + ' strings. Tick the strings that matter; the functions that use them are imported and linked to them.'),
    filter, list,
    kv(opts, [['all', 'Also import every other function (' + nonThunk + ')', 'check'], ['thunks', 'Include import stubs (thunks)', 'check'],
      ['calls', 'Link functions to the functions they call', 'check']], true),
  ], 'Import', () => {
    const res = mergeGhidra(doc, data, [...picked].map(i => strs[i]), opts, fnByRva);
    changed();
    if (location.hash.match(/^#\/p\/[^/]+$/)) rerenderAll(); else route();
    alertBox('Import from Ghidra', 'Added ' + res.newFns + ' function(s) and ' + res.newStrs + ' string(s), filled in ' + res.filled + ' empty field(s), and added ' + res.links + ' link(s). Nothing you wrote was changed.');
  });
}

function mergeGhidra(doc, data, pickedStrings, opts, fnByRva) {
  const res = { newFns: 0, newStrs: 0, filled: 0, links: 0 };
  if (data.imageBase && (!doc.target.imageBase || doc.target.imageBase === '0x140000000')) doc.target.imageBase = data.imageBase;
  if (data.sha256 && !doc.target.sha256) { doc.target.sha256 = data.sha256; res.filled++; }
  const byRva = list => new Map(doc[list].filter(r => Addr.key(r.offset) != null).map(r => [Addr.key(r.offset), r]));
  const myFns = byRva('functions'), myStrs = byRva('strings');
  const ensureFn = gf => {
    const k = Addr.key(gf.rva);
    let fn = myFns.get(k);
    if (fn) {
      if (!fn.name) { fn.name = gf.name; res.filled++; }
      if (!fn.end && gf.end) { fn.end = gf.end; res.filled++; }
      return fn;
    }
    fn = { uid: uid(), links: [], history: [], offset: Num.hex(k), end: gf.end || '', name: gf.name, purpose: '', confidence: 'hypothesis',
      how: 'Imported from Ghidra' + (gf.thunk ? ' (import stub)' : ''), source: 'ghidra' };
    doc.functions.push(fn); myFns.set(k, fn); res.newFns++;
    return fn;
  };
  const link = (from, to, rel) => { if (!from.links.some(l => l.to === to.uid && l.rel === rel)) { from.links.push({ to: to.uid, rel }); res.links++; } };
  for (const s of pickedStrings) {
    const k = Addr.key(s.rva);
    let st = myStrs.get(k);
    if (!st) {
      st = { uid: uid(), links: [], offset: Num.hex(k), encoding: s.encoding || 'ASCII', text: s.text, note: '', source: 'ghidra' };
      doc.strings.push(st); myStrs.set(k, st); res.newStrs++;
    }
    for (const r of s.refs || []) { const gf = fnByRva.get(Addr.key(r)); if (gf) link(ensureFn(gf), st, 'xref'); }
  }
  if (opts.all) for (const gf of data.functions || []) if (opts.thunks || !gf.thunk) ensureFn(gf);
  if (opts.calls) {
    for (const gf of data.functions || []) {
      const me = myFns.get(Addr.key(gf.rva));
      if (!me) continue;
      for (const c of gf.calls || []) { const callee = myFns.get(Addr.key(c)); if (callee && callee !== me) link(me, callee, 'calls'); }
    }
  }
  doc.journal.push({ uid: uid(), links: [], time: nowIso(), kind: 'free', investigation: '', expectation: '', observation: '', interpretation: '', next: '',
    text: 'Imported from Ghidra (`' + (data.program || '?') + '`, exported ' + (data.exported || '?') + (data.sha256 ? ', SHA-256 `' + String(data.sha256).slice(0, 16) + '…`' : '') + '): ' +
      res.newFns + ' new function(s), ' + res.newStrs + ' new string(s), ' + res.links + ' link(s).' });
  return res;
}
