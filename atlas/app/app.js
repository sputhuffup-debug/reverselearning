// Note Atlas: the app. One page, routed by the URL's #hash:
//   #/                      programs        #/p/<id>          a program's notes (editable)
//   #/p/<id>/report         the notes as a Markdown report      #/p/<id>/map  every recorded address, in order
//   #/tools                 calculators     #/search?q=...    search all notes      #/settings
// Notes are saved to the server as you type (one JSON file per program).
//
// Growing with the course: each part of the notes and each tool names the chapter that teaches it
// (SECTIONS below, Tools.list in tools.js). COURSE_CHAPTERS is the last chapter the app supports;
// Settings lets a student hide what comes after the chapter they have reached. When a new field is
// added, give it a default in blankProgram() and migrate(), so older notes files pick it up.
'use strict';

const COURSE_CHAPTERS = 5;
const SCHEMA = 1;
const STATUSES = [['triage', 'Triage'], ['analysis', 'Analysis'], ['solved', 'Solved'], ['parked', 'Parked']];

const state = { info: null, doc: null, id: null, list: [], saving: false, conflict: false, offline: false, ui: {} };

// --- settings (per browser) ---------------------------------------------------
const Settings = {
  get(k, d) { try { const v = localStorage.getItem('atlas.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('atlas.' + k, JSON.stringify(v)); } catch (e) { /* private window: settings last for this visit */ } },
};
const reached = () => Math.min(COURSE_CHAPTERS, Math.max(1, +Settings.get('chapter', COURSE_CHAPTERS) || COURSE_CHAPTERS));
function applyTheme() {
  const t = Settings.get('theme', 'auto');
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
}

// --- server -------------------------------------------------------------------
async function api(method, path, body) {
  const opt = { method, headers: { 'X-Atlas': '1' } };
  if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = typeof body === 'string' ? body : JSON.stringify(body); }
  let res;
  try { res = await fetch('/api/' + path, opt); } catch (e) { setOffline(true); throw new Error('The Atlas server is not running. Start Atlas.cmd again.'); }
  setOffline(false);
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = { error: text }; }
  if (!res.ok) { const err = new Error((data && data.error) || res.statusText); err.status = res.status; err.data = data; throw err; }
  return data;
}
function setOffline(v) {
  state.offline = v;
  const b = document.getElementById('offline');
  if (b) b.hidden = !v;
}

// --- the notes format -----------------------------------------------------------
// Every part of a program's notes. "table" parts are lists of rows with these columns.
const COL = (key, label, type, extra) => Object.assign({ key, label, type: type || 'text' }, extra || {});
const SECTIONS = [
  { id: 'target', chapter: 2, title: 'Target', about: 'The file, its hash and the goal you were given.' },
  { id: 'triage', chapter: 2, title: 'Triage', about: 'What kind of file it is, what stands out, and the first run.' },
  { id: 'sections', chapter: 2, title: 'Sections', table: true, about: 'Read from the file, or copy from objdump -h. Permissions are R(ead), W(rite), (e)X(ecute).',
    cols: [COL('name', 'Name', 'mono'), COL('va', 'Offset', 'addr'), COL('vsize', 'Size in memory', 'mono'), COL('rawSize', 'Size in file', 'mono'),
      COL('rawOffset', 'File offset', 'mono'), COL('perms', 'Perms', 'mono'), COL('entropy', 'Entropy', 'mono'), COL('note', 'Note')] },
  { id: 'imports', chapter: 2, title: 'Imports', table: true, filter: 'matters', about: 'Tick the imports that matter; leave the runtime noise unticked.',
    cols: [COL('matters', 'Matters', 'check'), COL('dll', 'DLL', 'mono'), COL('name', 'Function', 'mono'), COL('note', 'Why it matters')] },
  { id: 'strings', chapter: 2, title: 'Strings', table: true, about: 'Strings that matter, with their offsets. "Pick strings" lists every string in the file.',
    cols: [COL('offset', 'Offset', 'addr'), COL('encoding', 'Encoding', 'select', { options: ['ASCII', 'UTF-16LE'] }), COL('text', 'Text', 'mono'), COL('note', 'Note')] },
  { id: 'runs', chapter: 2, title: 'Runs', table: true, about: 'What you typed, what it printed, and the exit code.',
    cols: [COL('input', 'Input', 'mono'), COL('output', 'Output', 'monoarea'), COL('exit', 'Exit code', 'mono'), COL('note', 'Note')] },
  { id: 'functions', chapter: 2, title: 'Functions', table: true, about: 'Known means you checked it; guess means you haven\'t yet.',
    cols: [COL('offset', 'Offset', 'addr'), COL('name', 'Name', 'mono'), COL('purpose', 'Purpose'), COL('confidence', 'Confidence', 'select', { options: ['guess', 'known'] }), COL('how', 'How you know')] },
  { id: 'addresses', chapter: 2, title: 'Addresses', table: true, about: 'Interesting places in memory: data, buffers, strings, pointers, code.',
    cols: [COL('offset', 'Offset', 'addr'), COL('kind', 'Kind', 'select', { options: ['data', 'string', 'buffer', 'pointer', 'code', 'other'] }), COL('label', 'Label', 'mono'),
      COL('value', 'Value or bytes', 'mono'), COL('note', 'Note')] },
  { id: 'branches', chapter: 4, title: 'Branches', table: true, about: 'Conditional jumps that decide something. Choose the jump to fill in its condition.',
    cols: [COL('offset', 'Offset', 'addr'), COL('jump', 'Jump', 'jcc'), COL('bytes', 'Bytes', 'mono'), COL('condition', 'Jumps if'), COL('taken', 'When it jumps'), COL('fallthrough', 'When it falls through'), COL('note', 'Note')] },
  { id: 'listings', chapter: 5, title: 'Listings', about: 'Assembly you read, with your notes and the C it comes back to.' },
  { id: 'patches', chapter: 5, title: 'Patch plans', table: true, about: 'A patch keeps the same length. Plan it here before you make it.',
    cols: [COL('offset', 'Offset', 'addr'), COL('original', 'Bytes now', 'mono'), COL('replacement', 'New bytes', 'mono'), COL('effect', 'Effect'),
      COL('status', 'Status', 'select', { options: ['planned', 'applied', 'reverted'] })] },
  { id: 'hypotheses', chapter: 2, title: 'Hypotheses', table: true, numbered: 'H', about: 'Each guess with its evidence, the test you ran, what it showed, and your conclusion afterwards. Keep refuted guesses: they stop you testing the same idea twice.',
    cols: [COL('text', 'Hypothesis'), COL('evidence', 'Evidence'), COL('test', 'Test'), COL('showed', 'What the test showed'),
      COL('result', 'Result', 'select', { options: ['open', 'confirmed', 'refuted'] }), COL('revised', 'Revised conclusion')] },
  { id: 'answer', chapter: 2, title: 'Answer', about: 'The answer, and the shortest way to show it is right.' },
  { id: 'questions', chapter: 2, title: 'Open questions', table: true, about: 'Anything you saw but didn\'t explain.',
    cols: [COL('text', 'Question'), COL('answer', 'Answer, once you know'), COL('status', 'Status', 'select', { options: ['open', 'answered'] })] },
  { id: 'journal', chapter: 1, title: 'Journal', about: 'Dated notes in Markdown: what you tried, what you saw.' },
];
const visibleSections = () => SECTIONS.filter(s => s.chapter <= reached());

function blankProgram(name, extra) {
  const t = nowIso();
  return migrate(Object.assign({
    revision: 0, schema: SCHEMA, id: slug(name), name, chapter: '', status: 'triage', tags: [], created: t, updated: t,
    target: { file: '', size: '', sha256: '', date: t.slice(0, 10), analyst: Settings.get('analyst', ''), goal: '' },
  }, extra || {}));
}

// Fills in anything an older notes file lacks. Never removes fields, so nothing typed is lost.
function migrate(doc) {
  doc.schema = doc.schema || 1;
  doc.tags = Array.isArray(doc.tags) ? doc.tags : [];
  doc.target = Object.assign({ file: '', size: '', sha256: '', date: '', analyst: '', goal: '', imageBase: '0x140000000', kind: '', machine: '', subsystem: '', entry: '', timestamp: '' }, doc.target || {});
  doc.triage = Object.assign({ kind: '', sections: '', packed: 'unsure', packedWhy: '', imports: '', strings: '', firstRun: '' }, doc.triage || {});
  doc.answer = Object.assign({ text: '', proof: '' }, doc.answer || {});
  for (const s of SECTIONS) if (s.table && !Array.isArray(doc[s.id])) doc[s.id] = [];
  for (const x of doc.hypotheses) { if (x.showed == null) x.showed = ''; if (x.revised == null) x.revised = ''; }
  if (!Array.isArray(doc.listings)) doc.listings = [];
  if (!Array.isArray(doc.journal)) doc.journal = [];
  return doc;
}

// --- saving ---------------------------------------------------------------------
const saveSoon = debounce(save, 700);
function changed() {
  if (!state.doc) return;
  setSaveStatus('Unsaved changes');
  saveSoon();
}
async function save() {
  const doc = state.doc;
  if (!doc || state.conflict) return;
  if (state.saving) { saveSoon(); return; }
  state.saving = true;
  setSaveStatus('Saving…');
  const next = Object.assign({}, doc, { revision: doc.revision + 1, updated: nowIso() });
  try {
    const r = await api('PUT', 'programs/' + encodeURIComponent(doc.id), next);
    doc.revision = r.revision; doc.updated = next.updated;
    setSaveStatus('Saved');
    const item = state.list.find(x => x.id === doc.id);
    if (item) Object.assign(item, { name: doc.name, status: doc.status, updated: doc.updated });
    renderSidebar();
  } catch (e) {
    if (e.status === 409) {
      state.conflict = true;
      setSaveStatus('Not saved');
      showBanner('These notes were changed in another tab or window. Reload to see that version (your last edits here are not saved).', 'Reload', () => { state.conflict = false; state.doc = null; route(); });
    } else {
      setSaveStatus('Not saved: ' + e.message);
      setTimeout(() => { if (state.doc === doc) saveSoon(); }, 3000);
    }
  } finally { state.saving = false; }
}
function setSaveStatus(t) { const el = document.getElementById('save-status'); if (el) el.textContent = t; }
window.addEventListener('beforeunload', e => { if (saveSoon.pending() || state.saving) { saveSoon.flush(); e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); saveSoon.flush(); } });

function showBanner(text, action, fn) {
  const b = document.getElementById('banner');
  b.replaceChildren(h('span', {}, text), action ? h('button', { class: 'btn', onclick: () => { b.hidden = true; fn(); } }, action) : null,
    h('button', { class: 'btn-link', onclick: () => { b.hidden = true; } }, 'Dismiss'));
  b.hidden = false;
}

// --- editors ----------------------------------------------------------------------
function autoGrow(t) { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }

function editor(obj, key, type, opts) {
  opts = opts || {};
  const doc = state.doc;
  const set = v => { obj[key] = v; changed(); if (opts.onchange) opts.onchange(v); };
  if (type === 'check') return h('input', { type: 'checkbox', checked: !!obj[key], onchange: e => set(e.target.checked), 'aria-label': opts.label });
  if (type === 'select') {
    return h('select', { onchange: e => set(e.target.value), 'aria-label': opts.label }, (opts.options || []).map(o => h('option', { value: o, selected: obj[key] === o }, o)));
  }
  if (type === 'jcc') {
    const names = ['', ...JCC.map(j => j.m), 'jmp'];
    return h('select', { class: 'mono', 'aria-label': opts.label, onchange: e => set(e.target.value) }, names.map(n => h('option', { value: n, selected: (obj[key] || '') === n }, n || '…')));
  }
  if (type === 'area' || type === 'monoarea') {
    const t = h('textarea', { class: type === 'monoarea' ? 'mono' : '', rows: opts.rows || 1, spellcheck: type === 'monoarea' ? 'false' : 'true', placeholder: opts.placeholder || '', 'aria-label': opts.label },
      obj[key] || '');
    t.addEventListener('input', () => { autoGrow(t); set(t.value); });
    requestAnimationFrame(() => autoGrow(t));
    return t;
  }
  if (type === 'md') return mdEditor(obj, key, opts);
  const i = h('input', { type: 'text', class: (type === 'mono' || type === 'addr') ? 'mono' : '', value: obj[key] || '', placeholder: opts.placeholder || '',
    spellcheck: (type === 'mono' || type === 'addr') ? 'false' : 'true', 'aria-label': opts.label });
  i.addEventListener('input', () => set(i.value));
  if (type === 'addr') {
    const hint = h('span', { class: 'va', title: 'The address with the image base' });
    const show = () => { hint.textContent = obj[key] ? Addr.va(obj[key], doc.target.imageBase) : ''; };
    i.addEventListener('change', () => { const n = Addr.normalize(i.value, doc.target.imageBase); if (n !== i.value) { i.value = n; set(n); } show(); });
    show();
    return h('span', { class: 'addr' }, i, hint);
  }
  return i;
}

// A Markdown field: shows the rendered text, and becomes a text box when you click it.
function mdEditor(obj, key, opts) {
  const wrap = h('div', { class: 'md-field' });
  const view = () => {
    const v = obj[key] || '';
    const div = h('div', { class: 'md-view markdown-body' + (v ? '' : ' empty'), tabindex: '0', title: 'Click to edit',
      html: v ? Markdown.render(v) : Markdown.esc(opts.placeholder || 'Click to write. Markdown works: **bold**, `code`, lists, tables.') });
    const edit = () => {
      const t = h('textarea', { rows: 3, 'aria-label': opts.label || key }, v);
      t.addEventListener('input', () => { autoGrow(t); obj[key] = t.value; changed(); });
      t.addEventListener('blur', view);
      t.addEventListener('keydown', e => { if (e.key === 'Escape') t.blur(); });
      wrap.replaceChildren(t);
      autoGrow(t); t.focus();
    };
    div.addEventListener('click', e => { if (!e.target.closest('a')) edit(); });
    div.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); edit(); } });
    wrap.replaceChildren(div);
  };
  view();
  return wrap;
}

function tableSection(sec) {
  const rows = state.doc[sec.id];
  const ui = state.ui[sec.id] = state.ui[sec.id] || {};
  const body = h('tbody');
  const shown = rows.map((r, i) => [r, i]).filter(([r]) => !(sec.filter && ui.only && !r[sec.filter]));
  for (const [row, idx] of shown) {
    const tr = h('tr', { 'data-offset': row.offset || '' },
      sec.numbered ? h('td', { class: 'num' }, sec.numbered + (idx + 1)) : null,
      sec.cols.map(c => h('td', { class: 'col-' + c.type }, editor(row, c.key, c.type, {
        label: c.label, options: c.options,
        onchange: c.type === 'jcc' ? v => { const j = findJcc(v); if (j && !row.condition) { row.condition = j.when + ' (' + j.flags + ', ' + j.kind + ')'; rerender(sec.id); } } : null,
      }))),
      h('td', { class: 'row-actions' },
        h('button', { class: 'icon', title: 'Move up', 'aria-label': 'Move up', disabled: idx === 0, onclick: () => { rows.splice(idx - 1, 0, rows.splice(idx, 1)[0]); changed(); rerender(sec.id); } }, '↑'),
        h('button', { class: 'icon', title: 'Remove row', 'aria-label': 'Remove row', onclick: () => { rows.splice(idx, 1); changed(); rerender(sec.id); } }, '×')));
    if (sec.id === 'patches') {
      const check = () => { const a = Num.bytes(row.original), b = Num.bytes(row.replacement); tr.classList.toggle('bad-length', !!(a && b && a.length !== b.length)); };
      tr.addEventListener('input', check);
      check();
    }
    body.appendChild(tr);
  }
  const blank = () => Object.fromEntries(sec.cols.map(c => [c.key, c.type === 'check' ? false : c.options ? c.options[0] : '']));
  const tools = h('div', { class: 'table-tools' },
    h('button', { class: 'btn', onclick: () => { rows.push(blank()); changed(); rerender(sec.id); focusLast(sec.id); } }, 'Add a row'),
    sec.filter ? h('label', { class: 'inline' }, h('input', { type: 'checkbox', checked: !!ui.only, onchange: e => { ui.only = e.target.checked; rerender(sec.id); } }), ' Only the ticked ones') : null,
    sec.id === 'strings' ? h('button', { class: 'btn', onclick: pickStrings }, 'Pick strings from the file…') : null,
    sec.id === 'patches' ? h('span', { class: 'hint' }, 'A row turns red when the new bytes are a different length.') : null,
    h('span', { class: 'hint' }, rows.length + ' row' + (rows.length === 1 ? '' : 's')));
  return [h('div', { class: 'table-wrap' }, h('table', { class: 'edit' },
    h('thead', {}, h('tr', {}, sec.numbered ? h('th', {}, '#') : null, sec.cols.map(c => h('th', {}, c.label)), h('th', {}))), body)), tools];
}
function focusLast(id) {
  const rows = document.querySelectorAll('#sec-' + id + ' tbody tr');
  const last = rows[rows.length - 1];
  const f = last && last.querySelector('input[type=text], textarea, select');
  if (f) f.focus();
}

function kv(obj, fields) {
  return h('table', { class: 'kv' }, h('tbody', {}, fields.map(([key, label, type, extra]) =>
    h('tr', {}, h('th', {}, label), h('td', {}, editor(obj, key, type || 'text', Object.assign({ label }, extra || {})))))));
}

function sectionBody(sec) {
  const d = state.doc;
  switch (sec.id) {
    case 'target': return [
      kv(d.target, [['file', 'File', 'mono', { placeholder: 'bin/chNN/name.exe' }], ['size', 'Size (bytes)', 'mono'], ['sha256', 'SHA-256', 'mono'],
        ['date', 'Date'], ['analyst', 'Analyst'], ['goal', 'Goal', 'area', { placeholder: 'What you were asked to find' }],
        ['kind', 'Kind', 'mono'], ['machine', 'Machine', 'mono'], ['subsystem', 'Subsystem', 'mono'], ['imageBase', 'Image base', 'mono'],
        ['entry', 'Entry point (offset)', 'mono'], ['timestamp', 'Build time stamp', 'mono']]),
      h('div', { class: 'table-tools' }, h('button', { class: 'btn btn-primary', onclick: readFile }, 'Read the file…'),
        h('span', { class: 'hint' }, 'Fills in the size, hash, kind, sections and imports from the .exe. The file stays on your PC.'))];
    case 'triage': return [kv(d.triage, [
      ['kind', 'Kind', 'text', { placeholder: 'PE32 or PE32+; console or window; .exe or .dll' }],
      ['sections', 'Sections', 'area', { placeholder: 'Anything unusual: names, W+X, size in file versus memory, entry point' }],
      ['packed', 'Packed?', 'select', { options: ['unsure', 'no', 'yes'] }], ['packedWhy', 'Why', 'area', { placeholder: 'Entropy, few imports, odd sections…' }],
      ['imports', 'Imports that matter', 'area'], ['strings', 'Strings that matter', 'area'], ['firstRun', 'First run', 'area', { placeholder: 'Input, output, exit code' }]])];
    case 'listings': return listingsBody();
    case 'answer': return [h('h4', {}, 'Answer'), mdEditor(d.answer, 'text', { placeholder: 'The answer.' }), h('h4', {}, 'How to show it is right'),
      mdEditor(d.answer, 'proof', { placeholder: 'An input and its output, or a register value at an address.' })];
    case 'journal': return journalBody();
    default: return tableSection(sec);
  }
}

function listingsBody() {
  const items = state.doc.listings;
  const out = items.map((l, i) => h('div', { class: 'card', 'data-offset': l.offset || '' },
    h('div', { class: 'card-head' }, editor(l, 'title', 'text', { label: 'Title', placeholder: 'What this code does' }), editor(l, 'offset', 'addr', { label: 'Offset', placeholder: 'offset' }),
      h('button', { class: 'icon', title: 'Remove listing', 'aria-label': 'Remove listing', onclick: () => { items.splice(i, 1); changed(); rerender('listings'); } }, '×')),
    h('div', { class: 'cols' },
      h('div', {}, h('h4', {}, 'Assembly'), editor(l, 'asm', 'monoarea', { label: 'Assembly', rows: 6, placeholder: 'Paste from Ghidra, x64dbg or objdump -d -M intel' })),
      h('div', {}, h('h4', {}, 'Back to C'), editor(l, 'c', 'monoarea', { label: 'C', rows: 6, placeholder: 'if (strcmp(key, "mode") != 0) …' }))),
    h('h4', {}, 'Notes'), mdEditor(l, 'notes', { placeholder: 'Line by line: what each check does, which jump decides it.' })));
  return [...out, h('div', { class: 'table-tools' }, h('button', { class: 'btn', onclick: () => { items.push({ title: '', offset: '', asm: '', c: '', notes: '' }); changed(); rerender('listings'); } }, 'Add a listing'))];
}

function journalBody() {
  const items = state.doc.journal;
  const list = items.slice().map((e, i) => [e, i]).reverse().map(([e, i]) => h('div', { class: 'journal-entry' },
    h('div', { class: 'journal-time' }, new Date(e.time).toLocaleString(), h('button', { class: 'icon', title: 'Remove entry', 'aria-label': 'Remove entry', onclick: () => { items.splice(i, 1); changed(); rerender('journal'); } }, '×')),
    mdEditor(e, 'text', {})));
  return [h('div', { class: 'table-tools' }, h('button', { class: 'btn', onclick: () => { items.push({ time: nowIso(), text: '' }); changed(); rerender('journal'); const f = document.querySelector('#sec-journal .md-view'); if (f) f.click(); } }, 'New entry')), ...list];
}

function sectionEl(sec) {
  return h('section', { id: 'sec-' + sec.id, class: 'note-section' },
    h('h2', {}, sec.title, h('span', { class: 'chapter-tag', title: 'Taught in Chapter ' + sec.chapter }, 'Ch ' + sec.chapter)),
    h('p', { class: 'muted' }, sec.about), sectionBody(sec));
}
function rerender(id) {
  const sec = SECTIONS.find(s => s.id === id), old = document.getElementById('sec-' + id);
  if (sec && old) old.replaceWith(sectionEl(sec));
}

// --- reading a program file (Chapter 2 triage) -------------------------------------
function chooseFile() {
  return new Promise(resolve => {
    const i = h('input', { type: 'file', accept: '.exe,.dll,.sys,*/*' });
    i.addEventListener('change', () => resolve(i.files[0] || null));
    i.click();
  });
}
async function readFile() {
  const f = await chooseFile();
  if (!f) return;
  const buf = await f.arrayBuffer();
  const pe = PE.parse(buf);
  const d = state.doc;
  d.target.size = String(buf.byteLength);
  d.target.sha256 = await PE.sha256(buf);
  if (!d.target.file) d.target.file = f.name;
  if (!pe.ok) { changed(); render(); return alertBox('Read ' + f.name, pe.errors.join(' ') + ' The size and hash are filled in.'); }
  Object.assign(d.target, { kind: pe.kind, machine: pe.machine, subsystem: pe.subsystem, imageBase: pe.imageBase, entry: pe.entry, timestamp: pe.timestamp });
  if (!d.triage.kind) d.triage.kind = pe.kind + ', ' + pe.subsystem + (pe.aslr ? ', ASLR on' : ', ASLR off');
  const hx = n => '0x' + n.toString(16);
  const oldNotes = Object.fromEntries(d.sections.map(s => [s.name, s.note]));
  d.sections = pe.sections.map(s => ({ name: s.name, va: hx(s.va), vsize: hx(s.vsize), rawSize: hx(s.rawSize), rawOffset: hx(s.rawPtr), perms: s.perms,
    entropy: s.entropy.toFixed(2), note: oldNotes[s.name] || (s.perms.includes('W') && s.perms.includes('X') ? 'writable and executable' : '') }));
  const have = new Set(d.imports.map(x => x.dll.toLowerCase() + '!' + x.name));
  for (const imp of pe.imports) if (!have.has(imp.dll.toLowerCase() + '!' + imp.name)) d.imports.push({ matters: false, dll: imp.dll, name: imp.name, note: '' });
  state.ui.peStrings = PE.strings(pe.bytes, pe.offToRva, 5, 4000);
  state.ui.peFile = f.name;
  changed(); render();
  const high = pe.sections.filter(s => s.entropy > 7.2).map(s => s.name);
  alertBox('Read ' + f.name, pe.kind + ', ' + pe.machine + ', ' + pe.subsystem + '. ' + pe.sections.length + ' sections, ' + pe.imports.length + ' imports, ' +
    state.ui.peStrings.length + ' strings found (use "Pick strings" to keep the ones that matter).' + (high.length ? ' High entropy in ' + high.join(', ') + ': packed or compressed data?' : ''));
}

async function pickStrings() {
  if (!state.ui.peStrings) {
    const f = await chooseFile();
    if (!f) return;
    const buf = await f.arrayBuffer();
    const pe = PE.parse(buf);
    state.ui.peStrings = PE.strings(new Uint8Array(buf), pe.ok ? pe.offToRva : null, 5, 4000);
    state.ui.peFile = f.name;
  }
  const all = state.ui.peStrings;
  const filter = h('input', { type: 'search', placeholder: 'Filter, such as "key" or "%s"', 'aria-label': 'Filter strings' });
  const list = h('div', { class: 'pick-list' });
  const picked = new Set();
  const draw = () => {
    const q = filter.value.toLowerCase();
    list.replaceChildren(...all.map((s, i) => [s, i]).filter(([s]) => !q || s.text.toLowerCase().includes(q)).slice(0, 500).map(([s, i]) => h('label', { class: 'pick' },
      h('input', { type: 'checkbox', checked: picked.has(i), onchange: e => { if (e.target.checked) picked.add(i); else picked.delete(i); } }),
      h('code', {}, s.rva >= 0 ? '0x' + s.rva.toString(16) : 'file 0x' + s.fileOffset.toString(16)), ' ', h('span', { class: 'enc' }, s.encoding === 'ASCII' ? '' : 'wide'), ' ', s.text)));
  };
  filter.addEventListener('input', draw);
  draw();
  dialog('Strings in ' + state.ui.peFile, [h('p', { class: 'muted' }, all.length + ' strings of 5 or more characters. Tick the ones that matter.'), filter, list], 'Add the ticked strings', () => {
    for (const i of picked) { const s = all[i]; state.doc.strings.push({ offset: s.rva >= 0 ? '0x' + s.rva.toString(16) : '', encoding: s.encoding, text: s.text, note: s.rva >= 0 ? '' : 'file offset 0x' + s.fileOffset.toString(16) }); }
    changed(); rerender('strings');
  });
}

// --- dialogs -------------------------------------------------------------------------
function dialog(title, content, okText, onOk) {
  const dlg = h('dialog', { class: 'dlg' },
    h('h3', {}, title), h('div', { class: 'dlg-body' }, content),
    h('div', { class: 'dlg-actions' }, okText ? h('button', { class: 'btn btn-primary', onclick: async () => { if ((await onOk()) !== false) dlg.close(); } }, okText) : null,
      h('button', { class: 'btn', onclick: () => dlg.close() }, okText ? 'Cancel' : 'Close')));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.appendChild(dlg);
  dlg.showModal();
  return dlg;
}
function alertBox(title, text) { dialog(title, h('p', {}, text)); }

function newProgramDialog() {
  const d = { name: '', chapter: '', goal: '' };
  const err = h('p', { class: 'warn', hidden: true });
  dialog('New program', [
    kv(d, [['name', 'Name', 'text', { placeholder: 'ex1, sample, checkpoint…' }], ['chapter', 'Chapter', 'text', { placeholder: 'e.g. 2' }], ['goal', 'Goal', 'area']]),
    h('p', { class: 'muted' }, 'You can read the .exe on the next page to fill in the rest.'), err], 'Create', async () => {
    const name = d.name.trim();
    if (!name) { err.textContent = 'Give it a name.'; err.hidden = false; return false; }
    let id = slug((d.chapter ? 'ch' + String(d.chapter).padStart(2, '0') + '-' : '') + name), n = 2;
    const ids = new Set(state.list.map(x => x.id));
    while (ids.has(id)) id = slug(name) + '-' + n++;
    const doc = blankProgram(name, { id, chapter: d.chapter.trim() });
    doc.target.goal = d.goal;
    doc.revision = 1;
    try { await api('PUT', 'programs/' + id, doc); } catch (e) { err.textContent = e.message; err.hidden = false; return false; }
    await loadList();
    location.hash = '#/p/' + id;
  });
}

// --- views -----------------------------------------------------------------------------
function main() { return document.getElementById('main'); }

async function loadList() {
  try { state.list = await api('GET', 'programs'); } catch (e) { state.list = state.list || []; }
  renderSidebar();
}

function renderSidebar() {
  const nav = document.getElementById('program-list');
  if (!nav) return;
  const q = (document.getElementById('filter').value || '').toLowerCase();
  const items = state.list.filter(p => !q || (p.name + ' ' + (p.tags || []).join(' ') + ' ' + p.status + ' ch' + (p.chapter || '')).toLowerCase().includes(q))
    .sort((a, b) => String(b.updated || '').localeCompare(String(a.updated || '')));
  nav.replaceChildren(...items.map(p => h('a', { href: '#/p/' + p.id, class: 'prog' + (p.id === state.id ? ' active' : '') },
    h('span', { class: 'prog-name' }, p.name || p.id), h('span', { class: 'badge s-' + (p.status || 'triage') }, p.status || 'triage'),
    p.chapter ? h('span', { class: 'prog-ch' }, 'Ch ' + p.chapter) : null)));
  if (!items.length) nav.appendChild(h('p', { class: 'muted small' }, state.list.length ? 'Nothing matches.' : 'No programs yet.'));
}

function viewHome() {
  state.doc = null; state.id = null; renderSidebar();
  const rows = state.list.slice().sort((a, b) => String(b.updated || '').localeCompare(String(a.updated || '')));
  main().replaceChildren(h('article', { class: 'markdown-body' },
    h('h1', {}, 'Note Atlas'),
    h('p', {}, 'Your notes for every program you analyze in the course, one page per program. They follow the method in ',
      h('a', { href: 'https://github.com/sputhuffup-debug/reverselearning/blob/main/docs/chapters/02-approaching-an-unknown-program.md', target: '_blank', rel: 'noopener noreferrer' }, 'Chapter 2'),
      ': target, triage, functions, hypotheses, answer and open questions. Later chapters add branches, listings and patch plans.'),
    h('div', { class: 'table-tools' }, h('button', { class: 'btn btn-primary', onclick: newProgramDialog }, 'New program'),
      h('button', { class: 'btn', onclick: importJson }, 'Import notes (.json)…'), h('button', { class: 'btn', onclick: exportAll }, 'Export all notes')),
    h('h2', {}, 'Programs'),
    rows.length ? h('table', {}, h('thead', {}, h('tr', {}, ['Program', 'Chapter', 'Status', 'File', 'Updated'].map(x => h('th', {}, x)))),
      h('tbody', {}, rows.map(p => h('tr', {}, h('td', {}, h('a', { href: '#/p/' + p.id }, p.name || p.id)), h('td', {}, p.chapter || ''),
        h('td', {}, h('span', { class: 'badge s-' + (p.status || 'triage') }, p.status || 'triage')), h('td', {}, p.file ? h('code', {}, p.file) : ''),
        h('td', {}, p.updated ? new Date(p.updated).toLocaleString() : '')))))
      : h('p', { class: 'muted' }, 'No programs yet. Start with "New program", for example for Chapter 2\'s sample.exe.'),
    h('h2', {}, 'Where your notes are'),
    h('p', {}, 'Each program is one JSON file in ', h('code', {}, (state.info ? state.info.notes : 'notes') + '\\programs'),
      '. Saving keeps the previous copy as ', h('code', {}, '.json.bak'), ', and deleting moves the file to ', h('code', {}, 'deleted\\'), '. Copy the folder to back it up.')));
}

function programHeader(d, active) {
  const tab = (href, label, key) => h('a', { href, class: 'tab' + (active === key ? ' active' : '') }, label);
  const tags = h('input', { type: 'text', value: d.tags.join(', '), placeholder: 'tags, comma separated', 'aria-label': 'Tags' });
  tags.addEventListener('input', () => { d.tags = tags.value.split(',').map(t => t.trim()).filter(Boolean); changed(); });
  const name = h('input', { type: 'text', class: 'title-input', value: d.name, 'aria-label': 'Program name' });
  name.addEventListener('input', () => { d.name = name.value; changed(); });
  return h('header', { class: 'prog-header' },
    h('div', { class: 'title-row' }, name, h('span', { id: 'save-status', class: 'save-status' }, 'Saved')),
    h('div', { class: 'meta-row' },
      h('label', { class: 'inline' }, 'Status ', h('select', { onchange: e => { d.status = e.target.value; changed(); } }, STATUSES.map(([v, l]) => h('option', { value: v, selected: d.status === v }, l)))),
      h('label', { class: 'inline' }, 'Chapter ', editor(d, 'chapter', 'text', { label: 'Chapter' })),
      h('label', { class: 'inline grow' }, 'Tags ', tags)),
    h('nav', { class: 'tabs' }, tab('#/p/' + d.id, 'Notes', 'notes'), tab('#/p/' + d.id + '/map', 'Address map', 'map'), tab('#/p/' + d.id + '/report', 'Report', 'report'),
      h('span', { class: 'grow' }),
      h('button', { class: 'btn-link', onclick: () => download(d.id + '.md', toMarkdown(d), 'text/markdown') }, 'Export .md'),
      h('button', { class: 'btn-link', onclick: () => download(d.id + '.json', JSON.stringify(d, null, 2), 'application/json') }, 'Export .json'),
      h('button', { class: 'btn-link danger', onclick: deleteProgram }, 'Delete')));
}

async function openProgram(id) {
  if (state.doc && state.doc.id === id && !state.conflict) return state.doc;
  saveSoon.flush();
  const doc = await api('GET', 'programs/' + encodeURIComponent(id));
  state.doc = migrate(doc); state.id = id; state.conflict = false; state.ui = {};
  renderSidebar();
  return state.doc;
}

function viewNotes() {
  const d = state.doc;
  const secs = visibleSections();
  main().replaceChildren(h('article', { class: 'markdown-body notes' }, programHeader(d, 'notes'),
    h('nav', { class: 'toc' }, secs.map(s => h('a', { href: '#sec-' + s.id, onclick: e => { e.preventDefault(); document.getElementById('sec-' + s.id).scrollIntoView({ behavior: 'smooth' }); } }, s.title))),
    secs.map(sectionEl)));
  setSaveStatus(saveSoon.pending() ? 'Unsaved changes' : 'Saved');
}

// Every address recorded anywhere in a program, in order, placed in its section.
function addressMap(d) {
  const out = [];
  const add = (offset, source, label, note, anchor) => { const k = Addr.key(offset); if (k != null) out.push({ k, offset: Num.hex(k), source, label, note, anchor }); };
  d.functions.forEach(f => add(f.offset, 'Function', f.name, f.purpose, 'functions'));
  d.addresses.forEach(a => add(a.offset, 'Address (' + a.kind + ')', a.label, a.note, 'addresses'));
  d.strings.forEach(s => add(s.offset, 'String', s.text, s.note, 'strings'));
  if (reached() >= 4) d.branches.forEach(b => add(b.offset, 'Branch', b.jump, b.condition, 'branches'));
  if (reached() >= 5) {
    d.listings.forEach(l => add(l.offset, 'Listing', l.title, '', 'listings'));
    d.patches.forEach(p => add(p.offset, 'Patch (' + p.status + ')', (p.original || '') + ' → ' + (p.replacement || ''), p.effect, 'patches'));
  }
  if (d.target.entry) add(d.target.entry, 'Entry point', '', '', 'target');
  const secs = d.sections.map(s => ({ name: s.name, start: Addr.key(s.va), size: Num.parse(s.vsize, true) || 0n })).filter(s => s.start != null);
  for (const e of out) { const s = secs.find(s => e.k >= s.start && e.k < s.start + s.size); e.section = s ? s.name : ''; }
  return out.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
}

function viewMap() {
  const d = state.doc;
  const rows = addressMap(d);
  main().replaceChildren(h('article', { class: 'markdown-body' }, programHeader(d, 'map'),
    h('p', { class: 'muted' }, 'Every offset in these notes, lowest first, with the section it falls in. Addresses use the image base ', h('code', {}, d.target.imageBase || '0x140000000'), '.'),
    rows.length ? h('table', {}, h('thead', {}, h('tr', {}, ['Offset', 'Address', 'Section', 'What', 'Label', 'Note'].map(x => h('th', {}, x)))),
      h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, h('a', { href: '#/p/' + d.id, onclick: e => { e.preventDefault(); goToSection(r.anchor, r.offset); } }, h('code', {}, r.offset))),
        h('td', {}, h('code', {}, Addr.va(r.offset, d.target.imageBase))), h('td', {}, r.section ? h('code', {}, r.section) : ''), h('td', {}, r.source),
        h('td', {}, r.label ? h('code', {}, r.label) : ''), h('td', {}, r.note || '')))))
      : h('p', { class: 'muted' }, 'No addresses yet. Add functions, addresses, strings or branches on the Notes tab.')));
  setSaveStatus(saveSoon.pending() ? 'Unsaved changes' : 'Saved');
}
function goToSection(id, offset) {
  location.hash = '#/p/' + state.doc.id;
  setTimeout(() => {
    const sec = document.getElementById('sec-' + id);
    if (!sec) return;
    const row = offset ? Array.from(sec.querySelectorAll('[data-offset]')).find(r => Addr.key(r.getAttribute('data-offset')) === Addr.key(offset)) : null;
    (row || sec).scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (row) { row.classList.add('flash'); setTimeout(() => row.classList.remove('flash'), 1500); }
  }, 50);
}

// The notes as Markdown, in the order of docs/templates/analysis-notes.md, then the extra parts.
function toMarkdown(d) {
  const c = Markdown.cell, L = [];
  const tbl = (head, rows) => { if (!rows.length) return; L.push('| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |'); rows.forEach(r => L.push('| ' + r.map(c).join(' | ') + ' |')); L.push(''); };
  const code = v => (v ? '`' + String(v).replace(/`/g, '') + '`' : '');
  const show = id => SECTIONS.find(s => s.id === id).chapter <= reached();
  L.push('# Analysis notes: ' + d.name, '');
  L.push('## Target', '');
  tbl(['Field', 'Value'], [['File', code(d.target.file)], ['Size (bytes)', d.target.size], ['SHA-256', code(d.target.sha256)],
    ['Date and analyst', [d.target.date, d.target.analyst].filter(Boolean).join(', ')], ['Goal', d.target.goal],
    ['Kind', [d.target.kind, d.target.machine, d.target.subsystem].filter(Boolean).join(', ')], ['Image base', code(d.target.imageBase)], ['Entry point', code(d.target.entry)]].filter(r => r[1]));
  L.push('## Triage', '');
  const t = d.triage;
  L.push('- **Kind:** ' + (t.kind || ''), '- **Sections:** ' + (t.sections || ''), '- **Packed?** ' + t.packed + (t.packedWhy ? ', ' + t.packedWhy : ''),
    '- **Imports that matter:** ' + (t.imports || d.imports.filter(i => i.matters).map(i => '`' + i.name + '`').join(', ')),
    '- **Strings that matter:** ' + (t.strings || d.strings.map(s => '"' + s.text + '"').join(', ')), '- **First run:** ' + (t.firstRun || ''), '');
  if (d.sections.length) { L.push('### Sections', ''); tbl(['Name', 'Offset', 'Size in memory', 'Size in file', 'Perms', 'Entropy', 'Note'], d.sections.map(s => [code(s.name), code(s.va), s.vsize, s.rawSize, s.perms, s.entropy, s.note])); }
  const imp = d.imports.filter(i => i.matters);
  if (imp.length) { L.push('### Imports that matter', ''); tbl(['DLL', 'Function', 'Why it matters'], imp.map(i => [i.dll, code(i.name), i.note])); }
  if (d.strings.length) { L.push('### Strings', ''); tbl(['Offset', 'Encoding', 'Text', 'Note'], d.strings.map(s => [code(s.offset), s.encoding, code(s.text), s.note])); }
  if (d.runs.length) { L.push('### Runs', ''); tbl(['Input', 'Output', 'Exit code', 'Note'], d.runs.map(r => [code(r.input), r.output, r.exit, r.note])); }
  L.push('## Functions', '');
  tbl(['Offset', 'Name', 'Purpose', 'Confidence', 'How you know'], d.functions.map(f => [code(f.offset), code(f.name), f.purpose, f.confidence, f.how]));
  if (d.addresses.length) { L.push('## Addresses', ''); tbl(['Offset', 'Kind', 'Label', 'Value', 'Note'], d.addresses.map(a => [code(a.offset), a.kind, code(a.label), code(a.value), a.note])); }
  if (show('branches') && d.branches.length) { L.push('## Branches', ''); tbl(['Offset', 'Jump', 'Bytes', 'Jumps if', 'When it jumps', 'When it falls through', 'Note'], d.branches.map(b => [code(b.offset), code(b.jump), code(b.bytes), b.condition, b.taken, b.fallthrough, b.note])); }
  if (show('listings') && d.listings.length) {
    L.push('## Listings', '');
    d.listings.forEach(l => { L.push('### ' + (l.title || 'Listing') + (l.offset ? ' (' + code(l.offset) + ')' : ''), ''); if (l.asm) L.push('```asm', l.asm, '```', ''); if (l.c) L.push('```c', l.c, '```', ''); if (l.notes) L.push(l.notes, ''); });
  }
  if (show('patches') && d.patches.length) { L.push('## Patch plans', ''); tbl(['Offset', 'Bytes now', 'New bytes', 'Effect', 'Status'], d.patches.map(p => [code(p.offset), code(p.original), code(p.replacement), p.effect, p.status])); }
  L.push('## Hypotheses', '');
  tbl(['#', 'Hypothesis', 'Evidence', 'Test', 'What it showed', 'Result', 'Revised conclusion'], d.hypotheses.map((x, i) => ['H' + (i + 1), x.text, x.evidence, x.test, x.showed, x.result, x.revised]));
  L.push('## Answer', '', d.answer.text || '', '');
  if (d.answer.proof) L.push(d.answer.proof, '');
  L.push('## Open questions', '');
  d.questions.forEach(q => L.push('- ' + (q.status === 'answered' ? '[x] ' : '[ ] ') + q.text + (q.answer ? ' **Answer:** ' + q.answer : '')));
  L.push('');
  if (d.journal.length) { L.push('## Journal', ''); d.journal.forEach(e => L.push('### ' + new Date(e.time).toLocaleString(), '', e.text || '', '')); }
  return L.join('\n').replace(/\n{3,}/g, '\n\n');
}

function viewReport() {
  const d = state.doc;
  main().replaceChildren(h('article', { class: 'markdown-body' }, programHeader(d, 'report'),
    h('div', { class: 'report', html: Markdown.render(toMarkdown(d)) })));
  setSaveStatus(saveSoon.pending() ? 'Unsaved changes' : 'Saved');
}

async function deleteProgram() {
  const d = state.doc;
  dialog('Delete ' + d.name + '?', h('p', {}, 'The notes file moves to the deleted folder in your notes, so you can get it back.'), 'Delete', async () => {
    saveSoon.flush();
    await api('DELETE', 'programs/' + encodeURIComponent(d.id));
    state.doc = null; state.id = null;
    await loadList();
    location.hash = '#/';
  });
}

function viewTools() {
  state.doc = null; state.id = null; renderSidebar();
  const tools = Tools.list.filter(t => t.chapter <= reached());
  main().replaceChildren(h('article', { class: 'markdown-body' }, h('h1', {}, 'Tools'),
    h('p', {}, 'Calculators for the course. Each one names the chapter that teaches it; work it out by hand first, then check here.'),
    h('nav', { class: 'toc' }, tools.map(t => h('a', { href: '#tool-' + t.id, onclick: e => { e.preventDefault(); document.getElementById('tool-' + t.id).scrollIntoView({ behavior: 'smooth' }); } }, t.title))),
    tools.map(t => { const box = h('div', { class: 'tool-body' }); t.render(box);
      return h('section', { id: 'tool-' + t.id, class: 'tool' }, h('h2', {}, t.title, h('span', { class: 'chapter-tag' }, 'Ch ' + t.chapter)), h('p', { class: 'muted' }, t.about), box); }),
    h('h2', {}, 'Conditional jumps', h('span', { class: 'chapter-tag' }, 'Ch 4')),
    h('table', {}, h('thead', {}, h('tr', {}, ['Jump', 'Also written', 'Jumps if', 'Flags it reads', 'Kind', 'Opcode (short)', 'Opposite'].map(x => h('th', {}, x)))),
      h('tbody', {}, JCC.map(j => h('tr', {}, h('td', {}, h('code', {}, j.m)), h('td', {}, j.alt), h('td', {}, j.when), h('td', {}, j.flags), h('td', {}, j.kind),
        h('td', {}, h('code', {}, j.op.toString(16) + ' xx')), h('td', {}, h('code', {}, j.inv))))))));
}

async function viewSearch(q) {
  state.doc = null; state.id = null; renderSidebar();
  const input = h('input', { type: 'search', value: q, placeholder: 'Search every program: a name, an address, a string…', 'aria-label': 'Search', class: 'search-big' });
  const results = h('div');
  const art = h('article', { class: 'markdown-body' }, h('h1', {}, 'Search'), input, results);
  main().replaceChildren(art);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') location.hash = '#/search?q=' + encodeURIComponent(input.value); });
  input.focus();
  if (!q) { results.appendChild(h('p', { class: 'muted' }, 'Press Enter to search. Addresses match with or without the image base.')); return; }
  const all = await api('GET', 'programs?full=1');
  const needle = q.toLowerCase();
  const addrKey = Addr.key(q);
  const hits = [];
  for (const raw of all) {
    const d = migrate(raw);
    const base = Num.parse(d.target.imageBase || '0x140000000', true) || 0n;
    const found = [];
    const walk = (v, path) => {
      if (v == null) return;
      if (typeof v === 'string') {
        const low = v.toLowerCase();
        let ok = low.includes(needle);
        if (!ok && addrKey != null && /offset|va$/.test(path)) { const k = Addr.key(v); ok = k != null && (k === addrKey || k + base === addrKey); }
        if (ok) found.push({ path, text: v });
      } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, path));
      else if (typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!['revision', 'schema', 'created', 'updated', 'id'].includes(k)) walk(x, path ? path + '.' + k : k);
    };
    walk(d, '');
    if (found.length) hits.push({ d, found });
  }
  const titleOf = p => { const s = SECTIONS.find(x => x.id === p.split('.')[0]); return s ? s.title : p.split('.')[0]; };
  const snip = t => { const i = t.toLowerCase().indexOf(needle); return i < 0 || t.length < 120 ? t.slice(0, 160) : '…' + t.slice(Math.max(0, i - 50), i + 90) + '…'; };
  results.replaceChildren(h('p', { class: 'muted' }, hits.length ? hits.reduce((n, x) => n + x.found.length, 0) + ' matches in ' + hits.length + ' program(s).' : 'No matches.'),
    ...hits.map(({ d, found }) => h('div', { class: 'hit' }, h('h3', {}, h('a', { href: '#/p/' + d.id }, d.name)),
      h('ul', {}, found.slice(0, 20).map(f => h('li', {}, h('a', { href: '#/p/' + d.id, onclick: e => { e.preventDefault(); location.hash = '#/p/' + d.id; setTimeout(() => goToSection(f.path.split('.')[0]), 100); } }, titleOf(f.path)), ': ', h('code', {}, snip(f.text))))))));
}

// The course glossary (docs/glossary.md, which the build copies into the kit): one "### Term"
// heading per entry. The page filters it as you type.
let glossaryCache = null;
async function viewGlossary(q) {
  state.doc = null; state.id = null; renderSidebar();
  const input = h('input', { type: 'search', value: q, placeholder: 'Filter terms, such as "stack" or "XREF"', 'aria-label': 'Filter the glossary', class: 'search-big' });
  const list = h('div', { class: 'glossary' });
  main().replaceChildren(h('article', { class: 'markdown-body' }, h('h1', {}, 'Glossary'),
    h('p', {}, 'Short, practical definitions of the terms the course uses, each with the chapter that teaches it.'), input, list));
  if (glossaryCache == null) {
    try {
      const res = await fetch('/api/glossary');
      if (!res.ok) throw new Error(res.status === 404 ? 'The glossary file is missing. Rebuild the kit to copy it.' : res.statusText);
      glossaryCache = parseGlossary(await res.text());
    } catch (e) { list.replaceChildren(h('p', { class: 'warn' }, e.message)); return; }
  }
  const draw = () => {
    const needle = input.value.trim().toLowerCase();
    const hits = glossaryCache.filter(g => !needle || g.term.toLowerCase().includes(needle) || g.body.toLowerCase().includes(needle));
    list.replaceChildren(h('p', { class: 'muted' }, hits.length + ' of ' + glossaryCache.length + ' terms'),
      ...hits.map(g => h('div', { class: 'gloss-entry' }, h('h3', {}, g.term), h('div', { html: Markdown.render(g.body.replace(/\]\((?!https?:)(\.\.\/)*([\w-]+\/)*/g, '](https://github.com/sputhuffup-debug/reverselearning/blob/main/docs/$2')) }))));
  };
  input.addEventListener('input', draw);
  draw();
  input.focus();
}
function parseGlossary(md) {
  const out = [];
  let cur = null;
  for (const line of md.replace(/\r/g, '').split('\n')) {
    const m = line.match(/^###\s+(.+)$/);
    if (m) { cur = { term: m[1].trim(), body: '' }; out.push(cur); }
    else if (/^#{1,2}\s/.test(line)) cur = null;
    else if (cur) cur.body += line + '\n';
  }
  return out;
}

function viewSettings() {
  state.doc = null; state.id = null; renderSidebar();
  const s = { analyst: Settings.get('analyst', ''), theme: Settings.get('theme', 'auto'), chapter: String(reached()) };
  const chapters = Array.from({ length: COURSE_CHAPTERS }, (_, i) => String(i + 1));
  const saveSet = () => { Settings.set('analyst', s.analyst); Settings.set('theme', s.theme); Settings.set('chapter', +s.chapter); applyTheme(); };
  const field = (label, el, hint) => h('tr', {}, h('th', {}, label), h('td', {}, el, hint ? h('div', { class: 'hint' }, hint) : null));
  const analyst = h('input', { type: 'text', value: s.analyst, 'aria-label': 'Analyst' }); analyst.addEventListener('input', () => { s.analyst = analyst.value; saveSet(); });
  const theme = h('select', { 'aria-label': 'Theme', onchange: e => { s.theme = e.target.value; saveSet(); } }, [['auto', 'Same as Windows'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => h('option', { value: v, selected: s.theme === v }, l)));
  const ch = h('select', { 'aria-label': 'Chapter reached', onchange: e => { s.chapter = e.target.value; saveSet(); } }, chapters.map(c => h('option', { value: c, selected: s.chapter === c }, 'Chapter ' + c)));
  main().replaceChildren(h('article', { class: 'markdown-body' }, h('h1', {}, 'Settings'),
    h('table', { class: 'kv' }, h('tbody', {},
      field('Analyst', analyst, 'Filled in on new programs.'),
      field('Theme', theme),
      field('Chapter reached', ch, 'Hides the parts of the notes and the tools from later chapters. This version of the Atlas supports Chapters 1 to ' + COURSE_CHAPTERS + '.'))),
    h('h2', {}, 'About'),
    state.info ? h('table', { class: 'kv' }, h('tbody', {}, field('Version', h('code', {}, state.info.version)), field('Notes format', h('code', {}, 'schema ' + state.info.schema)),
      field('Notes folder', h('code', {}, state.info.notes)), field('Programs', String(state.info.programs)), field('PowerShell', h('code', {}, state.info.powershell)))) : h('p', { class: 'warn' }, 'Not connected to the server.'),
    h('div', { class: 'table-tools' }, h('button', { class: 'btn danger', onclick: async () => { saveSoon.flush(); try { await api('POST', 'shutdown'); } catch (e) { /* already stopped */ } setOffline(true); } }, 'Stop the server'),
      h('span', { class: 'hint' }, 'Same as closing the Atlas window. Start it again with Atlas.cmd.'))));
}

async function importJson() {
  const f = await chooseFile();
  if (!f) return;
  let data;
  try { data = JSON.parse(await f.text()); } catch (e) { return alertBox('Import', 'That file is not JSON.'); }
  const docs = Array.isArray(data) ? data : [data];
  const ids = new Set(state.list.map(x => x.id));
  let n = 0;
  for (const raw of docs) {
    if (!raw || typeof raw !== 'object' || !raw.name) continue;
    const doc = migrate(Object.assign({}, raw));
    let id = slug(doc.id || doc.name), k = 2;
    while (ids.has(id)) id = slug(doc.id || doc.name) + '-' + k++;
    ids.add(id);
    doc.id = id; doc.revision = 1;
    await api('PUT', 'programs/' + id, doc);
    n++;
  }
  await loadList();
  alertBox('Import', 'Imported ' + n + ' program(s). Names already in use got a number added.');
  if (!state.doc) viewHome();
}
async function exportAll() {
  const all = await api('GET', 'programs?full=1');
  download('atlas-notes-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(all, null, 2), 'application/json');
}

// --- routing ----------------------------------------------------------------------------
async function route() {
  const hash = location.hash || '#/';
  document.querySelectorAll('.side-links a').forEach(a => a.classList.toggle('active', hash.startsWith(a.getAttribute('href')) && a.getAttribute('href') !== '#/' || (hash === '#/' && a.getAttribute('href') === '#/')));
  try {
    let m;
    if ((m = hash.match(/^#\/p\/([a-z0-9_-]+)(?:\/(map|report))?$/))) {
      await openProgram(m[1]);
      if (m[2] === 'map') viewMap(); else if (m[2] === 'report') viewReport(); else viewNotes();
      window.scrollTo(0, 0);
    } else if (hash === '#/tools') { saveSoon.flush(); viewTools(); }
    else if (hash.startsWith('#/search')) { saveSoon.flush(); const q = decodeURIComponent((hash.split('q=')[1] || '')); await viewSearch(q); }
    else if (hash === '#/settings') { saveSoon.flush(); viewSettings(); }
    else if (hash.startsWith('#/glossary')) { saveSoon.flush(); await viewGlossary(decodeURIComponent(hash.split('q=')[1] || '')); }
    else if (hash.startsWith('#sec-')) { /* in-page link */ }
    else { saveSoon.flush(); viewHome(); }
  } catch (e) {
    main().replaceChildren(h('article', { class: 'markdown-body' }, h('h1', {}, 'Can\'t show this'), h('p', {}, e.message), h('p', {}, h('a', { href: '#/' }, 'Back to the programs'))));
  }
}
function render() { route(); }

async function start() {
  applyTheme();
  document.getElementById('filter').addEventListener('input', renderSidebar);
  document.getElementById('new-program').addEventListener('click', newProgramDialog);
  document.getElementById('quick-search').addEventListener('keydown', e => { if (e.key === 'Enter') location.hash = '#/search?q=' + encodeURIComponent(e.target.value); });
  document.getElementById('course-range').textContent = 'Chapters 1–' + COURSE_CHAPTERS;
  try { state.info = await api('GET', 'info'); } catch (e) { state.info = null; }
  await loadList();
  window.addEventListener('hashchange', route);
  route();
}
document.addEventListener('DOMContentLoaded', start);
