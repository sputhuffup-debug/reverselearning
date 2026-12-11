// Note Atlas: the app. One page, routed by the URL's #hash:
//   #/                      programs            #/p/<id>              a program's notes (editable)
//   #/p/<id>/guide          guided analysis     #/p/<id>/connections  how the records link up
//   #/p/<id>/map            every recorded address, in order (RVA, VA, file offset)
//   #/p/<id>/sessions       snapshots of the notes, and what changed between them
//   #/p/<id>/report         the notes as a Markdown report
//   #/tools                 calculators and predict-first practice      #/search?q=...  #/glossary  #/settings
//   #/manual[/<path>]       the course itself, as a book (manual.js)
//   #/review                spaced review of the course's quick checks (review.js)
// Notes are saved to the server as you type (one JSON file per program).
//
// Atlas helps learners organize, connect, test and explain what they find in Ghidra and x64dbg;
// it never tries to replace them. Records (functions, strings, branches, hypotheses, evidence...)
// have ids and can link to each other (model.js). Evidence records separate what you saw from what
// you think it means, and link to what they support or contradict.
//
// Growing with the course: each part of the notes and each tool names the chapter that teaches it
// (SECTIONS below, Tools.list in tools.js). COURSE_CHAPTERS is the last chapter the app supports;
// Settings lets a student hide what comes after the chapter they have reached. When a field is
// added, give it a default in migrate() (here) or migrateModel() (model.js).
'use strict';

const COURSE_CHAPTERS = 27;
const STATUSES = [['triage', 'Triage'], ['analysis', 'Analysis'], ['solved', 'Solved'], ['parked', 'Parked']];
const EXPORT_FORMAT = 'note-atlas-export';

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

// --- contextual help from the course glossary ---------------------------------
let glossaryCache = null;
async function loadGlossary() {
  if (glossaryCache) return glossaryCache;
  const res = await fetch('/api/glossary');
  if (!res.ok) throw new Error(res.status === 404 ? 'The glossary file is missing. Rebuild the kit to copy it.' : res.statusText);
  glossaryCache = parseGlossary(await res.text());
  return glossaryCache;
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
const glossaryLinks = body => body.replace(/\]\((?!https?:|#)(\.\.\/)*([\w-]+\/)*/g, '](#/manual/docs/$2');
// A small "?" that shows the glossary entry for a term, without leaving the notes.
function help(term) {
  return h('button', { class: 'help', type: 'button', title: 'What is ' + term + '?', 'aria-label': 'What is ' + term + '?', onclick: async e => {
    e.preventDefault(); e.stopPropagation();
    let body;
    try {
      const g = (await loadGlossary()).find(x => x.term.toLowerCase() === term.toLowerCase());
      body = g ? h('div', { class: 'markdown-body', html: Markdown.render(glossaryLinks(g.body)) }) : h('p', {}, 'No glossary entry for ' + term + ' yet.');
    } catch (err) { body = h('p', { class: 'warn' }, err.message); }
    dialog(term, [body, h('p', {}, h('a', { href: '#/glossary?q=' + encodeURIComponent(term) }, 'Open the glossary'))]);
  } }, '?');
}
const HELP = { RVA: 'RVA', VA: 'VA', 'File offset': 'File offset', Confidence: 'Confidence level', Jump: 'Conditional jump', Perms: 'Section', Entropy: 'Entropy', Evidence: 'Evidence', Hypothesis: 'Hypothesis' };
const thLabel = label => [label, HELP[label] ? help(HELP[label]) : null];

// --- the notes format -----------------------------------------------------------
// Every part of a program's notes. "table" parts are lists of rows with these columns.
const COL = (key, label, type, extra) => Object.assign({ key, label, type: type || 'text' }, extra || {});
const SECTIONS = [
  { id: 'target', chapter: 2, title: 'Target', about: 'The file, its hash and the goal you were given.' },
  { id: 'triage', chapter: 2, title: 'Triage', about: 'What kind of file it is, what stands out, and the first run.' },
  { id: 'sections', chapter: 2, title: 'Sections', table: true, about: 'Read from the file, or copy from objdump -h. Permissions are R(ead), W(rite), (e)X(ecute).',
    cols: [COL('name', 'Name', 'mono'), COL('va', 'RVA', 'addr'), COL('vsize', 'Size in memory', 'mono'), COL('rawSize', 'Size in file', 'mono'),
      COL('rawOffset', 'File offset', 'mono'), COL('perms', 'Perms', 'mono'), COL('entropy', 'Entropy', 'mono'), COL('note', 'Note')] },
  { id: 'imports', chapter: 2, title: 'Imports', table: true, filter: 'matters', about: 'Tick the imports that matter; leave the runtime noise unticked.',
    cols: [COL('matters', 'Matters', 'check'), COL('dll', 'DLL', 'mono'), COL('name', 'Function', 'mono'), COL('note', 'Why it matters')] },
  { id: 'strings', chapter: 2, title: 'Strings', table: true, linkable: true, about: 'Strings that matter, with their RVAs. "Pick strings" lists every string in the file. Link a string to the function that uses it (its XREF).',
    cols: [COL('offset', 'RVA', 'addr'), COL('encoding', 'Encoding', 'select', { options: ['ASCII', 'UTF-16LE'] }), COL('text', 'Text', 'mono'), COL('note', 'Note')] },
  { id: 'runs', chapter: 2, title: 'Runs', table: true, about: 'What you typed, what it printed, and the exit code.',
    cols: [COL('args', 'Arguments', 'mono', { chapter: 18 }), COL('input', 'Input', 'mono'), COL('output', 'Output', 'monoarea'), COL('exit', 'Exit code', 'mono'), COL('note', 'Note')] },
  { id: 'functions', chapter: 2, title: 'Functions', table: true, linkable: true, about: 'A purpose starts as a hypothesis, becomes supported when evidence backs it, and verified when you have tested it. When you change your mind, Revise keeps the old conclusion.',
    cols: [COL('offset', 'RVA', 'addr'), COL('end', 'Ends at', 'addr'), COL('name', 'Name', 'mono'), COL('kind', 'Code', 'select', { options: ['unknown', 'own code', 'library', 'runtime'], chapter: 12 }),
      COL('purpose', 'Purpose'), COL('confidence', 'Confidence', 'select', { options: CONFIDENCE }), COL('how', 'How you know')] },
  { id: 'frames', chapter: 10, title: 'Stack frames', about: 'For a function you study: where each argument arrives, the locals on its stack, and what it returns.' },
  { id: 'addresses', chapter: 2, title: 'Addresses', table: true, linkable: true, about: 'Interesting places in memory: data, buffers, strings, pointers, code.',
    cols: [COL('offset', 'RVA', 'addr'), COL('kind', 'Kind', 'select', { options: ['data', 'global', 'string', 'string table', 'pointer table', 'table', 'buffer', 'pointer', 'code', 'other'] }), COL('label', 'Label', 'mono'),
      COL('value', 'Value or bytes', 'mono'), COL('note', 'Note')] },
  { id: 'structs', chapter: 19, title: 'Structs', about: 'Record layouts you recover: each field\'s offset, size, type and name. Gaps and overlaps are flagged; Copy as C gives Ghidra a definition. From Chapter 20, note the type archive it lives in.' },
  { id: 'enums', chapter: 21, title: 'Enums and flags', about: 'Named values and bit flags. Decode a value against them, and copy them as C for Ghidra.' },
  { id: 'evidence', chapter: 2, title: 'Evidence', about: 'What you actually saw, kept apart from what you think it means. Link each item to the function, branch or hypothesis it supports or contradicts.' },
  { id: 'branches', chapter: 4, title: 'Branches', table: true, linkable: true, about: 'Conditional jumps that decide something. Choose the jump to fill in its condition.',
    cols: [COL('offset', 'RVA', 'addr'), COL('jump', 'Jump', 'jcc'), COL('bytes', 'Bytes', 'mono'), COL('condition', 'Jumps if'), COL('taken', 'When it jumps'), COL('fallthrough', 'When it falls through'), COL('note', 'Note')] },
  { id: 'switches', chapter: 15, title: 'Switch tables', about: 'A switch compiled to a jump table: where the jump and the table are, the range check, and what each case does.' },
  { id: 'flows', chapter: 4, title: 'Control-flow diagrams', about: 'Draw how the program moves between checks and outcomes. Explain it in your words; Ghidra\'s graph view shows every instruction.' },
  { id: 'listings', chapter: 5, title: 'Listings', about: 'Assembly you read, with your notes and the C it comes back to.' },
  { id: 'patches', chapter: 5, title: 'Patch plans', table: true, linkable: true, about: 'A patch keeps the same length. Plan it here before you make it. From Chapter 6, the file offset of each patch is worked out from the sections.',
    cols: [COL('offset', 'RVA', 'addr'), COL('original', 'Bytes now', 'mono'), COL('replacement', 'New bytes', 'mono'), COL('effect', 'Effect'),
      COL('status', 'Status', 'select', { options: ['planned', 'applied', 'reverted'] })] },
  { id: 'protections', chapter: 9, title: 'Protections', table: true, linkable: true, about: 'Checks and tricks that stand between you and the answer: debugger checks, encoded data, trial checks. How each works, how you found it, and how you got past it.',
    cols: [COL('offset', 'RVA', 'addr'), COL('kind', 'Kind', 'select', { options: ['debugger check', 'encoded data', 'integrity check', 'trial or expiry', 'decoy', 'other'] }), COL('how', 'How it works'),
      COL('found', 'How you found it'), COL('bypass', 'Bypass', 'select', { options: ['not yet', 'flip a flag', 'patch', 'hide the debugger', 'decoded by hand', 'script'] }), COL('status', 'Status', 'select', { options: ['found', 'understood', 'bypassed'] })] },
  { id: 'classes', chapter: 24, title: 'C++ classes', table: true, linkable: true, about: 'Classes you recover from RTTI and vtables: the name (demangled), its base class, the object size (from operator new), and where its vtable and typeinfo are. The vtable column is the address the constructor stores in the object (the first function slot).',
    cols: [COL('name', 'Class', 'mono'), COL('base', 'Base class', 'mono'), COL('size', 'Object size', 'mono'), COL('vtable', 'vtable (first slot)', 'addr'), COL('typeinfo', 'typeinfo', 'addr'), COL('note', 'Note')] },
  { id: 'vslots', chapter: 24, title: 'Virtual functions', table: true, linkable: true, about: 'One row per vtable slot you identify: which class, the slot number (offset / 8 from the vtable pointer), the function it points to, and your name for it. Inherited slots point to the base class\'s function.',
    cols: [COL('cls', 'Class', 'mono'), COL('slot', 'Slot', 'mono'), COL('offset', 'Function (RVA)', 'addr'), COL('name', 'Name', 'mono'), COL('note', 'Note')] },
  { id: 'datadirs', chapter: 25, title: 'Data directories', table: true, about: 'The optional header\'s table of where each part of the file is: imports, resources, relocations, TLS and the rest. Read the file fills it in; an RVA of 0 means the part isn\'t there.',
    cols: [COL('name', 'Directory', 'mono'), COL('offset', 'RVA', 'addr'), COL('size', 'Size', 'mono'), COL('section', 'In section', 'mono'), COL('note', 'Note')] },
  { id: 'resources', chapter: 25, title: 'Resources', table: true, linkable: true, about: 'What is in .rsrc: one row per resource, with its type (RCDATA, STRING, VERSION...), its ID and its size. A STRING resource is a block of 16 strings: block = ID / 16 + 1. Read the file fills it in.',
    cols: [COL('type', 'Type', 'mono'), COL('id', 'ID or name', 'mono'), COL('offset', 'RVA', 'addr'), COL('size', 'Size', 'mono'), COL('content', 'What it holds'), COL('note', 'Note')] },
  { id: 'beforemain', chapter: 25, title: 'Before main', table: true, linkable: true, about: 'Code that runs before main: TLS callbacks (the loader calls them before the entry point), the entry point and the C runtime startup, constructors, and DllMain in a DLL. Read the file adds the TLS callbacks and the entry point.',
    cols: [COL('kind', 'Kind', 'select', { options: ['TLS callback', 'entry point', 'CRT startup', 'constructor', 'DllMain', 'other'] }), COL('offset', 'RVA', 'addr'), COL('name', 'Name', 'mono'), COL('effect', 'What it does'), COL('note', 'Note')] },
  { id: 'exports', chapter: 26, title: 'Exports', table: true, linkable: true, about: 'The functions a DLL offers: each has an ordinal, most a name; a forwarder sends callers to another DLL. Read the file fills it in for a DLL. Name the ones you understand in your own words.',
    cols: [COL('ordinal', 'Ordinal', 'mono'), COL('name', 'Name', 'mono'), COL('offset', 'RVA', 'addr'), COL('forwarder', 'Forwarded to', 'mono'), COL('purpose', 'What it does'), COL('note', 'Note')] },
  { id: 'resolved', chapter: 26, title: 'Resolved at runtime', table: true, linkable: true, about: 'Functions the program finds while it runs instead of importing them: with LoadLibrary and GetProcAddress (by name or ordinal), or by walking an export table and comparing hashes. Where the address is stored, and what it turns out to be.',
    cols: [COL('dll', 'DLL', 'mono'), COL('how', 'How', 'select', { options: ['GetProcAddress by name', 'GetProcAddress by ordinal', 'name hash', 'name built at runtime', 'other'] }), COL('key', 'Name, ordinal or hash', 'mono'), COL('offset', 'Where (RVA)', 'addr'), COL('result', 'It is', 'mono'), COL('note', 'Note')] },
  { id: 'conventions', chapter: 27, title: 'Calling conventions (32-bit)', table: true, linkable: true, about: 'For each 32-bit function you study: its convention, how its arguments arrive (stack slots from [ebp+8], or ECX and EDX), who removes them (ret N in the callee, or add esp, N in the caller) and its decorated name if the symbols show one.',
    cols: [COL('offset', 'Function (RVA)', 'addr'), COL('name', 'Name', 'mono'), COL('convention', 'Convention', 'select', { options: ['unknown', 'cdecl', 'stdcall', 'fastcall', 'thiscall'] }), COL('args', 'Arguments', 'mono'), COL('cleanup', 'Cleanup', 'mono'), COL('note', 'Note')] },
  { id: 'scripts', chapter: 23, title: 'Scripts', table: true, linkable: true, about: 'Ghidra scripts you wrote or ran on this program: what each does, its arguments, and what it printed.',
    cols: [COL('name', 'Script', 'mono'), COL('purpose', 'What it does'), COL('args', 'Arguments', 'mono'), COL('output', 'Output', 'monoarea'), COL('note', 'Note')] },
  { id: 'hypotheses', chapter: 2, title: 'Hypotheses', table: true, linkable: true, numbered: 'H', about: 'Each guess with its evidence, the test you ran, what it showed, and your conclusion afterwards. Keep refuted guesses: they stop you testing the same idea twice.',
    cols: [COL('text', 'Hypothesis'), COL('evidence', 'Evidence (notes)'), COL('test', 'Test'), COL('showed', 'What the test showed'),
      COL('result', 'Result', 'select', { options: ['open', 'testing', 'confirmed', 'refuted'] }), COL('revised', 'Revised conclusion')] },
  { id: 'answer', chapter: 2, title: 'Answer', about: 'The answer, and the shortest way to show it is right.' },
  { id: 'questions', chapter: 2, title: 'Open questions', table: true, linkable: true, about: 'Anything you saw but didn\'t explain.',
    cols: [COL('text', 'Question'), COL('answer', 'Answer, once you know'), COL('status', 'Status', 'select', { options: ['open', 'answered'] })] },
  { id: 'journal', chapter: 1, title: 'Journal', about: 'Dated notes. Use the investigation template (what you wanted to know, expected, saw, think, and do next) or a free note.' },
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
  doc.tags = Array.isArray(doc.tags) ? doc.tags : [];
  doc.target = Object.assign({ file: '', size: '', sha256: '', date: '', analyst: '', goal: '', imageBase: '0x140000000', kind: '', machine: '', subsystem: '', entry: '', timestamp: '', runtimeBase: '' }, doc.target || {});
  doc.triage = Object.assign({ kind: '', identified: '', sections: '', packed: 'unsure', packedWhy: '', imports: '', capabilities: '', strings: '', firstRun: '', activity: '' }, doc.triage || {});
  doc.answer = Object.assign({ text: '', proof: '' }, doc.answer || {});
  for (const s of SECTIONS) if (s.table && !Array.isArray(doc[s.id])) doc[s.id] = [];
  for (const k of ['listings', 'journal', 'evidence', 'flows', 'frames', 'switches', 'structs', 'enums']) if (!Array.isArray(doc[k])) doc[k] = [];
  return migrateModel(doc);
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

// The hint under an RVA field: its VA, and from Chapter 6 its file offset.
function addrHint(doc, value) {
  const k = Addr.key(value);
  if (k == null) return '';
  let s = 'VA ' + Addr.va(value, doc.target.imageBase);
  const rb = reached() >= 8 ? Num.parse(doc.target.runtimeBase, true) : null;
  if (rb != null) s += ' · x64dbg ' + Num.hex(rb + k);
  if (reached() >= 6 && doc.sections.length) {
    const fo = AddrKinds.fileOffset(doc, k);
    s += fo.off != null ? ' · file ' + Num.hex(fo.off) : ' · no file offset';
  }
  return s;
}

// Turns what the learner typed into an RVA: a Ghidra VA (image base + RVA), or, from Chapter 8, an
// x64dbg address from this session (runtime base + RVA). Anything else is taken as an RVA.
function toRva(doc, text) {
  const v = Num.parse(text, true);
  const rb = Num.parse(doc.target.runtimeBase, true);
  if (v != null && rb != null && rb > 0n && v >= rb && v < rb + 0x10000000n) return Num.hex(v - rb);
  return Addr.normalize(text, doc.target.imageBase);
}

function editor(obj, key, type, opts) {
  opts = opts || {};
  const doc = state.doc;
  const set = v => { obj[key] = v; changed(); if (opts.onchange) opts.onchange(v); };
  if (type === 'check') return h('input', { type: 'checkbox', checked: !!obj[key], onchange: e => set(e.target.checked), 'aria-label': opts.label });
  if (type === 'select') {
    return h('select', { onchange: e => set(e.target.value), 'aria-label': opts.label, class: opts.cls || null }, (opts.options || []).map(o => h('option', { value: o, selected: obj[key] === o }, o)));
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
    const hint = h('span', { class: 'va', title: 'The address with the image base (VA), and where the bytes are in the file' });
    const show = () => { hint.textContent = doc ? addrHint(doc, obj[key]) : ''; };
    i.placeholder = opts.placeholder || 'RVA, or paste a VA';
    i.addEventListener('change', () => { const n = toRva(doc, i.value); if (n !== i.value) { i.value = n; set(n); } show(); });
    show();
    return h('span', { class: 'addr' }, i, hint);
  }
  return i;
}

// A Markdown field: shows the rendered text, and becomes a text box when you click it.
function mdEditor(obj, key, opts) {
  opts = opts || {};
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

// --- links between records -------------------------------------------------------------
function linkCount(id) { return connections(state.doc, id).length; }
function linkButton(rec) {
  const n = linkCount(rec.uid);
  return h('button', { class: 'icon link-btn' + (n ? ' has' : ''), title: 'Connections: what this links to and what links here', 'aria-label': 'Connections (' + n + ')',
    onclick: () => connectionsDialog(rec.uid) }, '⛓', n ? h('span', { class: 'count' }, String(n)) : null);
}
function recordOptions(exceptUid) {
  const groups = new Map();
  for (const r of allRecords(state.doc)) {
    if (r.uid === exceptUid || r.list === 'imports' && !r.rec.matters) continue;
    if (!groups.has(r.type)) groups.set(r.type, []);
    groups.get(r.type).push(r);
  }
  return [h('option', { value: '' }, 'Choose a record…'), ...Array.from(groups, ([type, recs]) => h('optgroup', { label: type }, recs.map(r => h('option', { value: r.uid }, r.label))))];
}
function relName(rel, dir) {
  if (rel === 'xref') return dir === 'in' ? 'referenced by' : 'references';
  if (rel === 'supports') return dir === 'in' ? 'supported by' : 'supports';
  if (rel === 'contradicts') return dir === 'in' ? 'contradicted by' : 'contradicts';
  if (rel === 'calls') return dir === 'in' ? 'called by' : 'calls';
  if (rel === 'inside') return 'inside / contains';
  return rel === 'related' ? 'related to' : rel;
}
function connectionsDialog(id) {
  const doc = state.doc;
  const me = allRecords(doc).find(r => r.uid === id);
  if (!me) return;
  const body = h('div');
  const draw = () => {
    const cons = connections(doc, id);
    const ev = evidenceFor(doc, id);
    const target = h('select', { 'aria-label': 'Link to' }, recordOptions(id));
    const rel = h('select', { 'aria-label': 'Relationship' }, RELS.map(([v, l]) => h('option', { value: v }, l)));
    if (me.list === 'evidence') rel.value = 'supports';
    body.replaceChildren(
      h('p', { class: 'muted' }, me.type + (me.offset ? ' at RVA ' + me.offset : '') + '.'),
      (ev.supports.length || ev.contradicts.length) ? h('p', {}, h('strong', {}, 'Evidence: '), ev.supports.length + ' supporting, ', h('span', { class: ev.contradicts.length ? 'warn' : '' }, ev.contradicts.length + ' contradicting'), '.') : null,
      me.list === 'functions' && me.rec.history.length ? h('div', {}, h('h4', {}, 'Earlier conclusions'), h('ul', {}, me.rec.history.map(x => h('li', {},
        new Date(x.time).toLocaleString() + ': "' + (x.purpose || '?') + '" (' + x.confidence + ')' + (x.reason ? '; changed because ' + x.reason : ''))))) : null,
      cons.length ? h('table', { class: 'conn' }, h('tbody', {}, cons.map(c => h('tr', {},
        h('td', {}, relName(c.rel, c.dir)), h('td', {}, c.other.type), h('td', {}, h('a', { href: '#', onclick: e => { e.preventDefault(); dlg.close(); goToRecord(c.other.uid); } }, c.other.label)),
        h('td', {}, c.stored ? h('button', { class: 'icon', title: 'Remove this link', 'aria-label': 'Remove this link', onclick: () => {
          if (c.dir === 'out') removeLink(doc, id, c.other.uid, c.rel); else removeLink(doc, c.other.uid, id, c.rel);
          changed(); draw();
        } }, '×') : h('span', { class: 'hint', title: 'Worked out from the RVAs' }, 'auto'))))))
        : h('p', { class: 'muted' }, 'No connections yet.'),
      h('div', { class: 'link-add' }, h('span', {}, 'This ' + me.type.toLowerCase()), rel, target,
        h('button', { class: 'btn', onclick: () => { if (target.value && addLink(doc, id, target.value, rel.value)) { changed(); draw(); } } }, 'Link')));
  };
  const dlg = dialog('Connections: ' + me.label, body);
  draw();
  dlg.addEventListener('close', () => rerenderAll());
}
function goToRecord(id) {
  const r = allRecords(state.doc).find(x => x.uid === id);
  if (!r) return;
  const sec = { journal: 'journal', flows: 'flows', listings: 'listings', evidence: 'evidence' }[r.list] || r.list;
  if (!location.hash.match(/^#\/p\/[^/]+$/)) location.hash = '#/p/' + state.doc.id;
  setTimeout(() => {
    const el = document.querySelector('[data-uid="' + id + '"]') || document.getElementById('sec-' + sec);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1500);
  }, 80);
}

// --- tables -------------------------------------------------------------------------------
function tableSection(sec) {
  const doc = state.doc;
  sec = Object.assign({}, sec, { cols: sec.cols.filter(c => !c.chapter || c.chapter <= reached()) });
  const rows = doc[sec.id];
  const ui = state.ui[sec.id] = state.ui[sec.id] || {};
  const body = h('tbody');
  const shown = rows.map((r, i) => [r, i]).filter(([r]) => !(sec.filter && ui.only && !r[sec.filter]));
  for (const [row, idx] of shown) {
    const extra = [];
    if (sec.id === 'hypotheses') {
      const ev = evidenceFor(doc, row.uid);
      extra.push(h('td', { class: 'ev-count' }, h('span', { class: 'ev-pro', title: 'Supporting evidence' }, '+' + ev.supports.length), ' ',
        h('span', { class: 'ev-con', title: 'Contradicting evidence' }, '−' + ev.contradicts.length),
        h('button', { class: 'btn-link small', onclick: () => newEvidence(row.uid, 'supports') }, 'Add evidence')));
    }
    const tr = h('tr', { 'data-offset': row.offset || '', 'data-uid': row.uid },
      sec.numbered ? h('td', { class: 'num' }, sec.numbered + (idx + 1)) : null,
      sec.cols.map(c => h('td', { class: 'col-' + c.type + (c.key === 'confidence' ? ' conf' : '') }, editor(row, c.key, c.type, {
        label: c.label, options: c.options, cls: c.key === 'confidence' ? 'conf-' + row.confidence : null,
        onchange: c.type === 'jcc' ? v => { const j = findJcc(v); if (j && !row.condition) { row.condition = j.when + ' (' + j.flags + ', ' + j.kind + ')'; rerender(sec.id); } }
          : c.key === 'confidence' ? () => rerender(sec.id) : null,
      }))),
      extra,
      h('td', { class: 'row-actions' },
        sec.linkable ? linkButton(row) : null,
        sec.id === 'functions' ? h('button', { class: 'icon', title: 'Revise this conclusion (keeps the old one)', 'aria-label': 'Revise', onclick: () => reviseFunction(row) }, '↻',
          row.history.length ? h('span', { class: 'count' }, String(row.history.length)) : null) : null,
        h('button', { class: 'icon', title: 'Move up', 'aria-label': 'Move up', disabled: idx === 0, onclick: () => { rows.splice(idx - 1, 0, rows.splice(idx, 1)[0]); changed(); rerender(sec.id); } }, '↑'),
        h('button', { class: 'icon', title: 'Remove row', 'aria-label': 'Remove row', onclick: () => { rows.splice(idx, 1); pruneLinks(doc); changed(); rerender(sec.id); } }, '×')));
    if (sec.id === 'patches') {
      const check = () => { const a = Num.bytes(row.original), b = Num.bytes(row.replacement); tr.classList.toggle('bad-length', !!(a && b && a.length !== b.length)); };
      tr.addEventListener('input', check);
      check();
    }
    body.appendChild(tr);
  }
  const blank = () => Object.assign(Object.fromEntries(sec.cols.map(c => [c.key, c.type === 'check' ? false : c.options ? c.options[0] : ''])), { uid: uid(), links: [] },
    sec.id === 'functions' ? { history: [] } : {});
  const tools = h('div', { class: 'table-tools' },
    h('button', { class: 'btn', onclick: () => { rows.push(blank()); changed(); rerender(sec.id); focusLast(sec.id); } }, 'Add a row'),
    sec.filter ? h('label', { class: 'inline' }, h('input', { type: 'checkbox', checked: !!ui.only, onchange: e => { ui.only = e.target.checked; rerender(sec.id); } }), ' Only the ticked ones') : null,
    sec.id === 'strings' ? h('button', { class: 'btn', onclick: pickStrings }, 'Pick strings from the file…') : null,
    (sec.id === 'functions' || sec.id === 'strings') && reached() >= 7 ? h('button', { class: 'btn', onclick: importFromGhidra, title: 'Import an export from atlas\\ghidra\\ExportToAtlas.java (Chapter 7)' }, 'Import from Ghidra…') : null,
    sec.id === 'patches' ? h('span', { class: 'hint' }, 'A row turns red when the new bytes are a different length.') : null,
    h('span', { class: 'hint' }, rows.length + ' row' + (rows.length === 1 ? '' : 's')));
  return [h('div', { class: 'table-wrap' }, h('table', { class: 'edit' },
    h('thead', {}, h('tr', {}, sec.numbered ? h('th', {}, '#') : null, sec.cols.map(c => h('th', {}, thLabel(c.label))),
      sec.id === 'hypotheses' ? h('th', {}, thLabel('Evidence')) : null, h('th', {}))), body)), tools];
}
function focusLast(id) {
  const rows = document.querySelectorAll('#sec-' + id + ' tbody tr');
  const last = rows[rows.length - 1];
  const f = last && last.querySelector('input[type=text], textarea, select');
  if (f) f.focus();
}

// Changing a conclusion keeps the old one, with the reason, in the function's history.
function reviseFunction(fn) {
  const d = { reason: '', purpose: fn.purpose, confidence: fn.confidence, how: fn.how };
  dialog('Revise: ' + (fn.name || fn.offset || 'function'), [
    h('p', { class: 'muted' }, 'Your current conclusion is kept in the history: "' + (fn.purpose || '?') + '" (' + fn.confidence + ').'),
    kv(d, [['reason', 'What changed your mind?', 'area', { placeholder: 'The test or evidence that challenged it' }], ['purpose', 'New purpose', 'area'],
      ['confidence', 'New confidence', 'select', { options: CONFIDENCE }], ['how', 'How you know now', 'area']], true)], 'Save the revision', () => {
    fn.history.push({ time: nowIso(), purpose: fn.purpose, confidence: fn.confidence, how: fn.how, reason: d.reason });
    Object.assign(fn, { purpose: d.purpose, confidence: d.confidence, how: d.how });
    changed(); rerender('functions');
  });
}

// kv() edits an object as a two-column table. scratch: the object isn't part of the notes.
function kv(obj, fields, scratch) {
  return h('table', { class: 'kv' }, h('tbody', {}, fields.map(([key, label, type, extra]) => {
    const ed = scratch ? scratchEditor(obj, key, type || 'text', Object.assign({ label }, extra || {})) : editor(obj, key, type || 'text', Object.assign({ label }, extra || {}));
    return h('tr', {}, h('th', {}, thLabel(label)), h('td', {}, ed));
  })));
}
function scratchEditor(obj, key, type, opts) {
  if (type === 'select') return h('select', { 'aria-label': opts.label, onchange: e => { obj[key] = e.target.value; } }, opts.options.map(o => h('option', { value: o, selected: obj[key] === o }, o)));
  if (type === 'check') return h('input', { type: 'checkbox', checked: !!obj[key], 'aria-label': opts.label, onchange: e => { obj[key] = e.target.checked; } });
  const el = type === 'area' ? h('textarea', { rows: 2, 'aria-label': opts.label, placeholder: opts.placeholder || '' }, obj[key] || '')
    : h('input', { type: 'text', value: obj[key] || '', 'aria-label': opts.label, placeholder: opts.placeholder || '' });
  el.addEventListener('input', () => { obj[key] = el.value; });
  return el;
}

// --- evidence --------------------------------------------------------------------------
function newEvidence(linkTo, rel) {
  const e = { uid: uid(), links: [], title: '', type: EVIDENCE_TYPES[0], offset: '', observation: '', interpretation: '', time: nowIso(), attachment: null };
  if (linkTo) e.links.push({ to: linkTo, rel: rel || 'supports' });
  state.doc.evidence.push(e);
  changed();
  if (!location.hash.match(/^#\/p\/[^/]+$/)) location.hash = '#/p/' + state.doc.id;
  rerenderAll();
  setTimeout(() => { const el = document.querySelector('[data-uid="' + e.uid + '"] input'); if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); } }, 80);
}
function evidenceBody() {
  const doc = state.doc, items = doc.evidence;
  const cards = items.map((e, i) => {
    const links = (e.links || []).map(l => {
      const t = allRecords(doc).find(r => r.uid === l.to);
      if (!t) return null;
      const relSel = h('select', { class: 'rel-' + l.rel, 'aria-label': 'Relationship', onchange: ev => { l.rel = ev.target.value; changed(); rerender('evidence'); } },
        RELS.map(([v, lbl]) => h('option', { value: v, selected: l.rel === v }, lbl)));
      return h('span', { class: 'link-chip' }, relSel, h('a', { href: '#', onclick: ev => { ev.preventDefault(); goToRecord(t.uid); } }, t.label),
        h('button', { class: 'icon', title: 'Remove link', 'aria-label': 'Remove link', onclick: () => { removeLink(doc, e.uid, l.to, l.rel); changed(); rerender('evidence'); } }, '×'));
    });
    return h('div', { class: 'card evidence', 'data-uid': e.uid, 'data-offset': e.offset || '' },
      h('div', { class: 'card-head' }, h('span', { class: 'ev-id' }, 'E' + (i + 1)), editor(e, 'title', 'text', { label: 'Evidence title', placeholder: 'Short description of the finding' }),
        editor(e, 'type', 'select', { label: 'Evidence type', options: EVIDENCE_TYPES }), editor(e, 'offset', 'addr', { label: 'RVA' }),
        linkButton(e),
        h('button', { class: 'icon', title: 'Remove evidence', 'aria-label': 'Remove evidence', onclick: () => { items.splice(i, 1); pruneLinks(doc); changed(); rerenderAll(); } }, '×')),
      h('div', { class: 'cols' },
        h('div', {}, h('h4', {}, 'Observation ', h('span', { class: 'hint' }, 'what you actually saw')), editor(e, 'observation', 'monoarea', { label: 'Observation', rows: 2, placeholder: 'CMP EAX, 0x539 at 0x1523; EAX held 1337 when I typed 1337' })),
        h('div', {}, h('h4', {}, 'Interpretation ', h('span', { class: 'hint' }, 'what it may mean')), editor(e, 'interpretation', 'area', { label: 'Interpretation', rows: 2, placeholder: 'The input is compared with 1337' }))),
      h('div', { class: 'ev-foot' },
        h('span', { class: 'hint' }, 'Recorded ' + new Date(e.time).toLocaleString()),
        attachmentControl(e),
        h('span', { class: 'links' }, links.length ? links : h('span', { class: 'hint' }, 'Not linked yet: use ⛓ to say what this supports or contradicts.'))));
  });
  return [...cards, h('div', { class: 'table-tools' }, h('button', { class: 'btn', onclick: () => newEvidence() }, 'Add evidence'),
    h('span', { class: 'hint' }, 'Each item: one thing you saw, in Ghidra, x64dbg, a run or the file.'))];
}

// --- attachments (a screenshot or a saved output for an evidence item) -------------------
const ATTACH_TYPES = { png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', webp: 'image', txt: 'text', log: 'text' };
function attachmentControl(e) {
  const doc = state.doc;
  if (e.attachment && e.attachment.name) {
    const url = '/api/attachments/' + encodeURIComponent(doc.id) + '/' + encodeURIComponent(e.attachment.name);
    return h('span', { class: 'attach' }, ATTACH_TYPES[e.attachment.name.split('.').pop().toLowerCase()] === 'image'
      ? h('a', { href: url, target: '_blank', rel: 'noopener' }, h('img', { src: url, alt: e.attachment.original || 'attachment', class: 'thumb' }))
      : h('a', { href: url, target: '_blank', rel: 'noopener' }, '📎 ' + (e.attachment.original || e.attachment.name)),
      h('button', { class: 'icon', title: 'Detach (the file stays in the notes folder)', 'aria-label': 'Detach', onclick: () => { e.attachment = null; changed(); rerender('evidence'); } }, '×'));
  }
  return h('button', { class: 'btn-link', onclick: async () => {
    const f = await chooseFile('.png,.jpg,.jpeg,.gif,.webp,.txt,.log');
    if (!f) return;
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    if (!ATTACH_TYPES[ext]) return alertBox('Attach', 'Attach a picture (.png, .jpg, .gif, .webp) or a text file (.txt, .log).');
    if (f.size > 10 * 1024 * 1024) return alertBox('Attach', 'Attachments can be up to 10 MB.');
    const name = e.uid + '-' + Date.now().toString(36) + '.' + ext;
    try {
      const res = await fetch('/api/attachments/' + encodeURIComponent(doc.id) + '/' + name, { method: 'PUT', headers: { 'X-Atlas': '1', 'Content-Type': 'application/octet-stream' }, body: f });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || res.statusText);
      e.attachment = { name, original: f.name, size: f.size };
      changed(); rerender('evidence');
    } catch (err) { alertBox('Attach', 'Could not attach the file: ' + err.message); }
  } }, 'Attach a screenshot or file…');
}

// --- other sections ------------------------------------------------------------------------
function sectionBody(sec) {
  const d = state.doc;
  switch (sec.id) {
    case 'target': return [
      kv(d.target, [['file', 'File', 'mono', { placeholder: 'bin/chNN/name.exe' }], ['size', 'Size (bytes)', 'mono'], ['sha256', 'SHA-256', 'mono'],
        ['date', 'Date'], ['analyst', 'Analyst'], ['goal', 'Goal', 'area', { placeholder: 'What you were asked to find' }],
        ['kind', 'Kind', 'mono'], ['machine', 'Machine', 'mono'], ['subsystem', 'Subsystem', 'mono'], ['imageBase', 'Image base', 'mono'],
        ['entry', 'Entry point (RVA)', 'mono'], ['timestamp', 'Build time stamp', 'mono'],
        reached() >= 8 ? ['runtimeBase', 'x64dbg base (this run)', 'mono', { placeholder: 'the .exe\'s base in x64dbg\'s Symbols tab, such as 00007FF6A1B20000' }] : null].filter(Boolean)),
      h('div', { class: 'table-tools' }, h('button', { class: 'btn btn-primary', onclick: readFile }, 'Read the file…'),
        h('span', { class: 'hint' }, 'Fills in the size, hash, kind, sections and imports from the .exe. The file stays on your PC.'))];
    case 'triage': return [kv(d.triage, [
      ['kind', 'Kind', 'text', { placeholder: 'PE32 or PE32+; console or window; .exe or .dll' }],
      ['identified', 'Identified as', 'text', { placeholder: 'What Detect It Easy says: compiler, linker, packer (a signature is a clue)' }],
      ['sections', 'Sections', 'area', { placeholder: 'Anything unusual: names, W+X, size in file versus memory, entry point' }],
      ['packed', 'Packed?', 'select', { options: ['unsure', 'no', 'yes'] }], ['packedWhy', 'Why', 'area', { placeholder: 'Entropy, few imports, odd sections…' }],
      ['imports', 'Imports that matter', 'area'], ['capabilities', 'Capabilities', 'area', { placeholder: 'What capa found in the program\'s own code, with addresses (capa -v)' }],
      ['strings', 'Strings that matter', 'area', { placeholder: 'Including stack and decoded strings from FLOSS' }], ['firstRun', 'First run', 'area', { placeholder: 'Input, output, exit code' }],
      ['activity', 'What it touches', 'area', { placeholder: 'Files, registry keys and processes, from a run under Process Monitor' }]])];
    case 'evidence': return evidenceBody();
    case 'flows': return flowsBody();
    case 'listings': return listingsBody();
    case 'answer': return [h('h4', {}, 'Answer'), mdEditor(d.answer, 'text', { placeholder: 'The answer.' }), h('h4', {}, 'How to show it is right'),
      mdEditor(d.answer, 'proof', { placeholder: 'An input and its output, or a register value at an address.' })];
    case 'journal': return journalBody();
    default: return PART_BODIES[sec.id] ? PART_BODIES[sec.id](sec) : tableSection(sec);
  }
}

function listingsBody() {
  const items = state.doc.listings;
  const out = items.map((l, i) => h('div', { class: 'card', 'data-offset': l.offset || '', 'data-uid': l.uid },
    h('div', { class: 'card-head' }, editor(l, 'title', 'text', { label: 'Title', placeholder: 'What this code does' }), editor(l, 'offset', 'addr', { label: 'RVA' }),
      linkButton(l),
      h('button', { class: 'icon', title: 'Remove listing', 'aria-label': 'Remove listing', onclick: () => { items.splice(i, 1); pruneLinks(state.doc); changed(); rerender('listings'); } }, '×')),
    h('div', { class: 'cols' },
      h('div', {}, h('h4', {}, 'Assembly'), editor(l, 'asm', 'monoarea', { label: 'Assembly', rows: 6, placeholder: 'Paste from Ghidra, x64dbg or objdump -d -M intel' })),
      h('div', {}, h('h4', {}, 'Back to C'), editor(l, 'c', 'monoarea', { label: 'C', rows: 6, placeholder: 'if (strcmp(key, "mode") != 0) …' }))),
    h('h4', {}, 'Notes'), mdEditor(l, 'notes', { placeholder: 'Line by line: what each check does, which jump decides it.' })));
  return [...out, h('div', { class: 'table-tools' }, h('button', { class: 'btn', onclick: () => { items.push({ uid: uid(), links: [], title: '', offset: '', asm: '', c: '', notes: '' }); changed(); rerender('listings'); } }, 'Add a listing'))];
}

const JOURNAL_FIELDS = [['investigation', 'Investigation', 'What was I trying to understand?'], ['expectation', 'Expectation', 'What did I think would happen?'],
  ['observation', 'Observation', 'What actually happened?'], ['interpretation', 'Interpretation', 'What does the evidence suggest?'], ['next', 'Next step', 'What should I investigate next?']];
function journalBody() {
  const items = state.doc.journal;
  const add = kind => {
    items.push({ uid: uid(), links: [], time: nowIso(), kind, text: '', investigation: '', expectation: '', observation: '', interpretation: '', next: '' });
    changed(); rerender('journal');
    const f = document.querySelector('#sec-journal .journal-entry ' + (kind === 'free' ? '.md-view' : 'textarea'));
    if (f) { if (kind === 'free') f.click(); else f.focus(); }
  };
  const list = items.slice().map((e, i) => [e, i]).reverse().map(([e, i]) => h('div', { class: 'journal-entry', 'data-uid': e.uid },
    h('div', { class: 'journal-time' }, new Date(e.time).toLocaleString() + (e.kind === 'investigation' ? ' · investigation' : ''),
      h('span', {}, linkButton(e), h('button', { class: 'icon', title: 'Remove entry', 'aria-label': 'Remove entry', onclick: () => { items.splice(i, 1); pruneLinks(state.doc); changed(); rerender('journal'); } }, '×'))),
    e.kind === 'investigation'
      ? h('table', { class: 'kv journal-kv' }, h('tbody', {}, JOURNAL_FIELDS.map(([k, label, ph]) => h('tr', {}, h('th', {}, label), h('td', {}, editor(e, k, 'area', { label, placeholder: ph }))))))
      : mdEditor(e, 'text', {})));
  return [h('div', { class: 'table-tools' }, h('button', { class: 'btn', onclick: () => add('investigation') }, 'New investigation entry'),
    h('button', { class: 'btn', onclick: () => add('free') }, 'New free note'),
    h('span', { class: 'hint' }, 'The template is optional; a free note is fine for a quick observation.')), ...list];
}

// --- control-flow diagrams ---------------------------------------------------------------
function flowsBody() {
  const doc = state.doc, flows = doc.flows;
  const cards = flows.map((fl, i) => {
    const preview = h('div', { class: 'flow-preview' });
    const redraw = () => preview.replaceChildren(Flow.render(fl, nd => { const r = allRecords(doc).find(x => x.offset && Addr.key(x.offset) === Addr.key(nd.offset) && x.list !== 'flows'); if (r) goToRecord(r.uid); }));
    const redrawSoon = debounce(redraw, 250);
    const nodeOptions = (sel) => [h('option', { value: '' }, '…'), ...fl.nodes.map(n => h('option', { value: n.uid, selected: sel === n.uid }, n.label || '(no label)'))];
    const nodeRows = fl.nodes.map((n, ni) => h('tr', {},
      h('td', {}, inputFor(n, 'label', 'Label', () => { redrawSoon(); }, 'Read password')),
      h('td', { class: 'col-addr' }, editor(n, 'offset', 'addr', { label: 'RVA', onchange: redrawSoon })),
      h('td', {}, inputFor(n, 'note', 'Note', redrawSoon, 'What this block does')),
      h('td', { class: 'row-actions' }, h('button', { class: 'icon', 'aria-label': 'Remove node', title: 'Remove node', onclick: () => {
        fl.nodes.splice(ni, 1); fl.edges = fl.edges.filter(e => e.from !== n.uid && e.to !== n.uid); changed(); rerender('flows');
      } }, '×'))));
    const edgeRows = fl.edges.map((e, ei) => h('tr', {},
      h('td', {}, h('select', { 'aria-label': 'From', onchange: ev => { e.from = ev.target.value; changed(); redraw(); } }, nodeOptions(e.from))),
      h('td', {}, h('select', { 'aria-label': 'To', onchange: ev => { e.to = ev.target.value; changed(); redraw(); } }, nodeOptions(e.to))),
      h('td', {}, inputFor(e, 'label', 'Label', redrawSoon, 'yes / no / jne taken')),
      h('td', { class: 'row-actions' }, h('button', { class: 'icon', 'aria-label': 'Remove arrow', title: 'Remove arrow', onclick: () => { fl.edges.splice(ei, 1); changed(); rerender('flows'); } }, '×'))));
    const card = h('div', { class: 'card flow-card', 'data-uid': fl.uid },
      h('div', { class: 'card-head' }, inputFor(fl, 'title', 'Diagram title', null, 'What this diagram explains'), linkButton(fl),
        h('button', { class: 'icon', title: 'Remove diagram', 'aria-label': 'Remove diagram', onclick: () => { flows.splice(i, 1); pruneLinks(doc); changed(); rerender('flows'); } }, '×')),
      preview,
      h('details', { class: 'flow-edit', open: fl.nodes.length < 2 ? true : null }, h('summary', {}, 'Edit the boxes and arrows'),
        h('div', { class: 'cols' },
          h('div', {}, h('h4', {}, 'Boxes'), h('table', { class: 'edit' }, h('thead', {}, h('tr', {}, h('th', {}, 'Label'), h('th', {}, thLabel('RVA')), h('th', {}, 'Note'), h('th', {}))), h('tbody', {}, nodeRows)),
            h('button', { class: 'btn', onclick: () => { fl.nodes.push({ uid: uid(), label: '', offset: '', note: '' }); changed(); rerender('flows'); } }, 'Add a box')),
          h('div', {}, h('h4', {}, 'Arrows'), h('table', { class: 'edit' }, h('thead', {}, h('tr', {}, h('th', {}, 'From'), h('th', {}, 'To'), h('th', {}, 'Label'), h('th', {}))), h('tbody', {}, edgeRows)),
            h('button', { class: 'btn', disabled: fl.nodes.length < 2, onclick: () => { fl.edges.push({ from: fl.nodes[0].uid, to: fl.nodes[1].uid, label: '' }); changed(); rerender('flows'); } }, 'Add an arrow')))));
    redraw();
    return card;
  });
  const template = () => {
    const n = ['Start', 'Read the input', 'Compare it', 'Success message', 'Failure message'].map(label => ({ uid: uid(), label, offset: '', note: '' }));
    flows.push({ uid: uid(), links: [], title: 'How the check decides', nodes: n, edges: [
      { from: n[0].uid, to: n[1].uid, label: '' }, { from: n[1].uid, to: n[2].uid, label: '' },
      { from: n[2].uid, to: n[3].uid, label: 'equal' }, { from: n[2].uid, to: n[4].uid, label: 'not equal' }] });
    changed(); rerender('flows');
  };
  return [...cards, h('div', { class: 'table-tools' },
    h('button', { class: 'btn', onclick: () => { flows.push({ uid: uid(), links: [], title: '', nodes: [], edges: [] }); changed(); rerender('flows'); } }, 'New diagram'),
    h('button', { class: 'btn', onclick: template }, 'Start from a check-and-branch template'),
    h('span', { class: 'hint' }, 'Give a box an RVA and click it in the diagram to jump to that record.'))];
}
function inputFor(obj, key, label, after, placeholder) {
  const i = h('input', { type: 'text', value: obj[key] || '', 'aria-label': label, placeholder: placeholder || '' });
  i.addEventListener('input', () => { obj[key] = i.value; changed(); if (after) after(); });
  return i;
}

function sectionEl(sec) {
  return h('section', { id: 'sec-' + sec.id, class: 'note-section' },
    h('h2', {}, sec.title, h('span', { class: 'chapter-tag', title: 'Taught in Chapter ' + sec.chapter }, 'Ch ' + sec.chapter),
      sec.id === 'evidence' ? help('Evidence') : sec.id === 'flows' ? help('Control-flow graph') : null),
    h('p', { class: 'muted' }, sec.about), sectionBody(sec));
}
function rerender(id) {
  const sec = SECTIONS.find(s => s.id === id), old = document.getElementById('sec-' + id);
  if (sec && old) old.replaceWith(sectionEl(sec));
}
// Link counts appear in several parts, so a new link redraws them all.
function rerenderAll() {
  if (!document.querySelector('.notes')) { route(); return; }
  for (const s of visibleSections()) rerender(s.id);
}

// --- reading a program file (Chapter 2 triage) -------------------------------------
function chooseFile(accept) {
  return new Promise(resolve => {
    const i = h('input', { type: 'file', accept: accept || '.exe,.dll,.sys,*/*' });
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
  for (const imp of pe.imports) if (!have.has(imp.dll.toLowerCase() + '!' + imp.name)) d.imports.push({ uid: uid(), links: [], matters: false, dll: imp.dll, name: imp.name, note: '' });
  if (reached() >= 25) {
    // Chapter 25: the data directories, resources and code that runs before main.
    d.datadirs = pe.dataDirs.filter(x => x.rva || x.size).map(x => {
      const old = d.datadirs.find(o => o.name === x.name);
      return { uid: old ? old.uid : uid(), links: old ? old.links : [], name: x.name, offset: x.index === 4 ? '' : hx(x.rva), size: hx(x.size), section: x.section, note: old ? old.note : (x.index === 4 ? 'file offset ' + hx(x.rva) + ', not an RVA' : '') };
    });
    const resKey = r => r.type + '/' + r.id;
    const oldRes = Object.fromEntries(d.resources.map(r => [resKey(r), r]));
    d.resources = pe.resources.map(r => {
      const o = oldRes[resKey({ type: r.type, id: String(r.id) })];
      const strings = r.typeId === 6 && typeof r.id === 'number' ? 'strings ' + ((r.id - 1) * 16) + ' to ' + ((r.id - 1) * 16 + 15) : '';
      return { uid: o ? o.uid : uid(), links: o ? o.links : [], type: r.type, id: String(r.id), offset: hx(r.rva), size: hx(r.size), content: o ? o.content : strings, note: o ? o.note : '' };
    });
    const haveBm = new Set(d.beforemain.map(x => Addr.key(x.offset)));
    const addBm = (kind, rva, name, effect) => { if (!haveBm.has(Addr.key(hx(rva)))) d.beforemain.push({ uid: uid(), links: [], kind, offset: hx(rva), name, effect, note: '' }); };
    pe.tlsCallbacks.forEach((rva, i) => addBm('TLS callback', rva, '', 'TLS callback ' + (i + 1) + ' of ' + pe.tlsCallbacks.length + ' (the loader calls them in order, before the entry point)'));
    addBm('entry point', parseInt(pe.entry, 16), '', pe.kind.includes('DLL') ? 'AddressOfEntryPoint: the DLL\'s startup, which calls DllMain' : 'AddressOfEntryPoint: the C runtime startup, which calls main');
  }
  if (reached() >= 26 && pe.exports.length) {
    const oldEx = Object.fromEntries(d.exports.map(x => [String(x.ordinal), x]));
    d.exports = pe.exports.map(x => {
      const o = oldEx[String(x.ordinal)];
      return { uid: o ? o.uid : uid(), links: o ? o.links : [], ordinal: String(x.ordinal), name: x.name || '(no name)', offset: x.rva ? hx(x.rva) : '', forwarder: x.forwarder, purpose: o ? o.purpose : '', note: o ? o.note : '' };
    });
  }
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
  dialog('Strings in ' + state.ui.peFile, [h('p', { class: 'muted' }, all.length + ' strings of 5 or more characters, with their RVAs. Tick the ones that matter.'), filter, list], 'Add the ticked strings', () => {
    for (const i of picked) { const s = all[i]; state.doc.strings.push({ uid: uid(), links: [], offset: s.rva >= 0 ? '0x' + s.rva.toString(16) : '', encoding: s.encoding, text: s.text, note: s.rva >= 0 ? '' : 'file offset 0x' + s.fileOffset.toString(16) }); }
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
  const d = { name: '', chapter: '', goal: '', guided: true };
  const err = h('p', { class: 'warn', hidden: true });
  dialog('New program', [
    kv(d, [['name', 'Name', 'text', { placeholder: 'ex1, sample, checkpoint…' }], ['chapter', 'Chapter', 'text', { placeholder: 'e.g. 2' }], ['goal', 'Goal', 'area'],
      ['guided', 'Start with guided analysis', 'check']], true),
    h('p', { class: 'muted' }, 'Guided analysis walks you through the method step by step. You can leave it at any time.'), err], 'Create', async () => {
    const name = d.name.trim();
    if (!name) { err.textContent = 'Give it a name.'; err.hidden = false; return false; }
    let id = slug((d.chapter ? 'ch' + String(d.chapter).padStart(2, '0') + '-' : '') + name), n = 2;
    const ids = new Set(state.list.map(x => x.id));
    while (ids.has(id)) id = slug(name) + '-' + n++;
    const doc = blankProgram(name, { id, chapter: d.chapter.trim() });
    doc.target.goal = d.goal;
    doc.guide.active = !!d.guided;
    doc.revision = 1;
    try { await api('PUT', 'programs/' + id, doc); } catch (e) { err.textContent = e.message; err.hidden = false; return false; }
    await loadList();
    location.hash = '#/p/' + id + (d.guided ? '/guide' : '');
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
    h('p', {}, 'Your investigation notes for every program you analyze, one workspace per program. Atlas helps you organize, connect, test and explain what you find in Ghidra and x64dbg. It follows the method in ',
      h('a', { href: DOCS + '02-approaching-an-unknown-program.md' }, 'Chapter 2'),
      ': keep what you saw (evidence) apart from what you think (hypotheses), and say how you know each conclusion.'),
    h('div', { class: 'table-tools' }, h('button', { class: 'btn btn-primary', onclick: newProgramDialog }, 'New program'),
      h('button', { class: 'btn', onclick: importJson }, 'Import notes (.json)…'), h('button', { class: 'btn', onclick: () => exportPrograms(null) }, 'Export all notes')),
    h('h2', {}, 'Programs'),
    rows.length ? h('table', {}, h('thead', {}, h('tr', {}, ['Program', 'Chapter', 'Status', 'File', 'Updated'].map(x => h('th', {}, x)))),
      h('tbody', {}, rows.map(p => h('tr', {}, h('td', {}, h('a', { href: '#/p/' + p.id }, p.name || p.id)), h('td', {}, p.chapter || ''),
        h('td', {}, h('span', { class: 'badge s-' + (p.status || 'triage') }, p.status || 'triage')), h('td', {}, p.file ? h('code', {}, p.file) : ''),
        h('td', {}, p.updated ? new Date(p.updated).toLocaleString() : '')))))
      : h('p', { class: 'muted' }, 'No programs yet. Start with "New program", for example for Chapter 2\'s sample.exe, and keep guided analysis on.'),
    h('h2', {}, 'Where your notes are'),
    h('p', {}, 'Each program is one JSON file in ', h('code', {}, (state.info ? state.info.notes : 'notes') + '\\programs'),
      ', and attachments are in ', h('code', {}, 'attachments\\'), '. Saving keeps the previous copy as ', h('code', {}, '.json.bak'), ', and deleting moves the file to ', h('code', {}, 'deleted\\'),
      '. Copy the folder to back it up, or use Export all notes.')));
}

function programHeader(d, active) {
  const tab = (href, label, key) => h('a', { href, class: 'tab' + (active === key ? ' active' : '') }, label);
  const tags = h('input', { type: 'text', value: d.tags.join(', '), placeholder: 'tags, comma separated', 'aria-label': 'Tags' });
  tags.addEventListener('input', () => { d.tags = tags.value.split(',').map(t => t.trim()).filter(Boolean); changed(); });
  const name = h('input', { type: 'text', class: 'title-input', value: d.name, 'aria-label': 'Program name' });
  name.addEventListener('input', () => { d.name = name.value; changed(); });
  const gp = guideProgress(d);
  return h('header', { class: 'prog-header' },
    h('div', { class: 'title-row' }, name, h('span', { id: 'save-status', class: 'save-status' }, 'Saved')),
    h('div', { class: 'meta-row' },
      h('label', { class: 'inline' }, 'Status ', h('select', { onchange: e => { d.status = e.target.value; changed(); } }, STATUSES.map(([v, l]) => h('option', { value: v, selected: d.status === v }, l)))),
      h('label', { class: 'inline' }, 'Chapter ', editor(d, 'chapter', 'text', { label: 'Chapter' })),
      h('label', { class: 'inline grow' }, 'Tags ', tags)),
    h('nav', { class: 'tabs' }, tab('#/p/' + d.id, 'Notes', 'notes'),
      tab('#/p/' + d.id + '/guide', d.guide.active ? 'Guide ' + gp.done + '/' + gp.total : 'Guide', 'guide'),
      tab('#/p/' + d.id + '/connections', 'Connections', 'connections'),
      tab('#/p/' + d.id + '/map', 'Address map', 'map'), tab('#/p/' + d.id + '/sessions', 'Sessions', 'sessions'), tab('#/p/' + d.id + '/report', 'Report', 'report'),
      h('span', { class: 'grow' }),
      h('button', { class: 'btn-link', onclick: () => download(d.id + '.md', toMarkdown(d), 'text/markdown') }, 'Export .md'),
      h('button', { class: 'btn-link', onclick: () => exportPrograms([d.id]) }, 'Export .json'),
      h('button', { class: 'btn-link danger', onclick: deleteProgram }, 'Delete')));
}

async function openProgram(id) {
  if (state.doc && state.doc.id === id && !state.conflict) return state.doc;
  saveSoon.flush();
  const doc = await api('GET', 'programs/' + encodeURIComponent(id));
  const before = doc.schema || 1;
  state.doc = migrate(doc); state.id = id; state.conflict = false; state.ui = {};
  // The notes as they were before this session (after migration, so record ids match later ones).
  Sessions.autoSnapshot(JSON.parse(JSON.stringify(state.doc)));
  if (before < SCHEMA) changed();   // save the upgraded notes once
  renderSidebar();
  return state.doc;
}

function viewNotes() {
  const d = state.doc;
  const secs = visibleSections();
  main().replaceChildren(h('article', { class: 'markdown-body notes' }, programHeader(d, 'notes'),
    d.guide.active ? h('div', { class: 'guide-banner' }, 'Guided analysis is on: ', h('a', { href: '#/p/' + d.id + '/guide' }, 'see the next step'), '.') : null,
    h('nav', { class: 'toc' }, secs.map(s => h('a', { href: '#sec-' + s.id, onclick: e => { e.preventDefault(); document.getElementById('sec-' + s.id).scrollIntoView({ behavior: 'smooth' }); } }, s.title))),
    secs.map(sectionEl)));
  setSaveStatus(saveSoon.pending() ? 'Unsaved changes' : 'Saved');
}

// --- guided analysis -----------------------------------------------------------------
function viewGuide() {
  const d = state.doc;
  const g = d.guide;
  const stepState = s => (g.steps[s.id] = g.steps[s.id] || { done: false, checks: {}, notes: '' });
  const firstOpen = GUIDE_STEPS.find(s => !stepState(s).done);
  const gp = guideProgress(d);
  const cards = GUIDE_STEPS.map((s, i) => {
    const st = stepState(s);
    const visible = SECTIONS.filter(x => s.go.includes(x.id) && x.chapter <= reached());
    return h('section', { class: 'card guide-step' + (st.done ? ' done' : '') + (s === firstOpen ? ' current' : ''), id: 'step-' + s.id },
      h('div', { class: 'card-head' }, h('span', { class: 'step-num' }, String(i + 1)), h('h3', {}, s.title),
        h('label', { class: 'inline' }, h('input', { type: 'checkbox', checked: st.done, onchange: e => { st.done = e.target.checked; changed(); viewGuide(); } }), ' Done')),
      h('p', {}, s.explain, ' ', h('a', { href: DOCS + s.doc }, 'Chapter ' + s.chapter + ' explains it.')),
      h('ul', { class: 'checklist' }, s.checks.map(([cid, text]) => h('li', {}, h('label', {}, h('input', { type: 'checkbox', checked: !!st.checks[cid], onchange: e => { st.checks[cid] = e.target.checked; changed(); } }), ' ', text)))),
      visible.length ? h('div', { class: 'table-tools' }, h('span', { class: 'hint' }, 'Record it in:'), visible.map(x => h('button', { class: 'btn btn-small', onclick: () => {
        location.hash = '#/p/' + d.id; setTimeout(() => { const el = document.getElementById('sec-' + x.id); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 80);
      } }, x.title))) : null,
      h('h4', {}, 'Notes for this step'), mdEditor(st, 'notes', { placeholder: 'Anything about this step you want to remember.' }));
  });
  main().replaceChildren(h('article', { class: 'markdown-body' }, programHeader(d, 'guide'),
    h('div', { class: 'guide-top' },
      h('p', {}, g.active ? 'Seven steps from a file you have never seen to a conclusion you can explain. Work through them in order, or jump around; the notes are the same either way.'
        : 'Guided analysis is off for this program. Turn it on to get the seven steps of the method with checklists.'),
      h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(gp.total), 'aria-valuenow': String(gp.done) }, h('div', { class: 'progress-bar', style: null, 'data-pct': String(Math.round(100 * gp.done / gp.total)) })),
      h('p', { class: 'hint' }, gp.done + ' of ' + gp.total + ' steps done.'),
      h('button', { class: 'btn' + (g.active ? '' : ' btn-primary'), onclick: () => { g.active = !g.active; changed(); viewGuide(); } }, g.active ? 'Leave guided mode' : 'Start guided analysis')),
    g.active ? cards : null));
  const bar = document.querySelector('.progress-bar');
  if (bar) bar.style.width = bar.getAttribute('data-pct') + '%';
  setSaveStatus(saveSoon.pending() ? 'Unsaved changes' : 'Saved');
}

// --- connections view: the investigation as a network --------------------------------
function viewConnections() {
  const d = state.doc;
  const recs = allRecords(d);
  const item = (r, extra) => h('li', {}, h('span', { class: 'type' }, r.type), ' ', h('a', { href: '#', onclick: e => { e.preventDefault(); goToRecord(r.uid); } }, r.label),
    r.offset ? [' ', h('code', {}, r.offset)] : null, extra || null, ' ', linkButton(r.rec));
  const group = (title, list) => list.length ? h('div', { class: 'conn-group' }, h('h4', {}, title), h('ul', {}, list)) : null;
  const fnCards = recs.filter(r => r.list === 'functions').map(f => {
    const cons = connections(d, f.uid);
    const by = list => cons.filter(c => c.other.list === list);
    const ev = evidenceFor(d, f.uid);
    return h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', {}, 'Function ', h('code', {}, f.label)), f.offset ? h('code', {}, f.offset) : null,
      h('span', { class: 'conf-badge conf-' + f.rec.confidence }, f.rec.confidence), linkButton(f.rec)),
      h('p', {}, f.rec.purpose || h('span', { class: 'muted' }, 'No purpose written yet.')),
      h('p', { class: 'hint' }, 'Evidence: ' + ev.supports.length + ' supporting, ' + ev.contradicts.length + ' contradicting.' + (f.rec.history.length ? ' Revised ' + f.rec.history.length + ' time(s).' : '')),
      group('Strings', by('strings').map(c => item(c.other, ' (' + relName(c.rel, c.dir) + ')'))),
      group('Addresses', by('addresses').map(c => item(c.other, ' (' + relName(c.rel, c.dir) + ')'))),
      group('Branches', by('branches').map(c => item(c.other, c.other.rec.taken ? ' → jumps: ' + c.other.rec.taken : ''))),
      group('Hypotheses', by('hypotheses').map(c => item(c.other, ' (' + c.other.rec.result + ')'))),
      group('Evidence', by('evidence').map(c => item(c.other, ' (' + relName(c.rel, c.dir) + ')'))),
      group('Other', cons.filter(c => !['strings', 'addresses', 'branches', 'hypotheses', 'evidence'].includes(c.other.list)).map(c => item(c.other, ' (' + relName(c.rel, c.dir) + ')'))));
  });
  const hypCards = recs.filter(r => r.list === 'hypotheses').map(hy => {
    const ev = evidenceFor(d, hy.uid);
    return h('li', {}, h('a', { href: '#', onclick: e => { e.preventDefault(); goToRecord(hy.uid); } }, hy.label), ' ', h('span', { class: 'badge' }, hy.rec.result),
      ' ', h('span', { class: 'ev-pro' }, '+' + ev.supports.length), ' ', h('span', { class: 'ev-con' }, '−' + ev.contradicts.length),
      ev.supports.length || ev.contradicts.length ? h('ul', {}, ev.supports.map(e => h('li', {}, 'supports: ', e.label)), ev.contradicts.map(e => h('li', { class: 'warn' }, 'contradicts: ', e.label))) : null);
  });
  const lonely = recs.filter(r => ['strings', 'evidence', 'branches', 'hypotheses'].includes(r.list) && !connections(d, r.uid).length);
  main().replaceChildren(h('article', { class: 'markdown-body' }, programHeader(d, 'connections'),
    h('p', { class: 'muted' }, 'How your records link up: a string leads to the function that uses it, the function contains a branch, the branch decides the outcome, and evidence supports or contradicts each step. Links you add are shown with ×; "auto" ones come from RVAs (a record inside a function\'s range, or at the same RVA).'),
    h('h2', {}, 'Investigation graph'), Graph.render(d, goToRecord),
    h('h2', {}, 'Functions'), fnCards.length ? fnCards : h('p', { class: 'muted' }, 'No functions yet. Add them on the Notes tab, with their RVA and where they end, to see what lies inside them.'),
    h('h2', {}, 'Hypotheses and their evidence'), hypCards.length ? h('ul', {}, hypCards) : h('p', { class: 'muted' }, 'No hypotheses yet.'),
    h('h2', {}, 'Not linked yet'), lonely.length ? h('ul', {}, lonely.map(r => item(r))) : h('p', { class: 'muted' }, 'Every string, branch, hypothesis and evidence item is linked to something.')));
  setSaveStatus(saveSoon.pending() ? 'Unsaved changes' : 'Saved');
}

// --- sessions: snapshots and what changed ------------------------------------------------
async function viewSessions() {
  const d = state.doc;
  const body = h('div');
  main().replaceChildren(h('article', { class: 'markdown-body' }, programHeader(d, 'sessions'),
    h('p', { class: 'muted' }, 'A snapshot keeps the notes as they were at one moment. The Atlas takes one when you come back to a program after a break, and you can take one yourself. Compare two to see how your understanding changed: new findings, revised conclusions, confidence raised, hypotheses refuted.'),
    body));
  setSaveStatus(saveSoon.pending() ? 'Unsaved changes' : 'Saved');
  const label = h('input', { type: 'text', placeholder: 'Label, such as "before x64dbg"', 'aria-label': 'Snapshot label' });
  let snaps = [];
  const load = async () => { try { snaps = await Sessions.list(d.id); } catch (e) { snaps = []; } };
  await load();
  const take = async () => { saveSoon.flush(); await Sessions.take(JSON.parse(JSON.stringify(d)), label.value); label.value = ''; await load(); draw(); };
  const result = h('div');
  const nameOf = s => { const t = Sessions.when(s.name); return t ? t.toLocaleString() : s.name; };
  const draw = () => {
    const optsA = snaps.map(s => h('option', { value: s.name }, nameOf(s)));
    const selA = h('select', { 'aria-label': 'From' }, optsA), selB = h('select', { 'aria-label': 'To' }, h('option', { value: '' }, 'Now'), snaps.map(s => h('option', { value: s.name }, nameOf(s))));
    if (snaps.length) selA.value = snaps[snaps.length - 1].name;
    const run = async () => {
      result.replaceChildren(h('p', { class: 'muted' }, 'Comparing…'));
      try {
        const a = await Sessions.get(d.id, selA.value);
        const b = selB.value ? (await Sessions.get(d.id, selB.value)).doc : d;
        const r = Sessions.compare(a.doc, b);
        result.replaceChildren(h('p', {}, h('strong', {}, Sessions.summary(r)), (a.label ? ' since "' + a.label + '"' : '') + '.'), Sessions.render(r));
      } catch (e) { result.replaceChildren(h('p', { class: 'warn' }, e.message)); }
    };
    body.replaceChildren(
      h('div', { class: 'table-tools' }, label, h('button', { class: 'btn', onclick: take }, 'Take a snapshot now')),
      snaps.length ? h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Snapshot'), h('th', {}, 'Size'))),
        h('tbody', {}, snaps.slice().reverse().map(s => h('tr', {}, h('td', {}, nameOf(s)), h('td', {}, Math.round(s.size / 1024) + ' KB')))))
        : h('p', { class: 'muted' }, 'No snapshots yet. The first one is taken when you return to this program after a break, or take one now.'),
      snaps.length ? h('div', { class: 'table-tools' }, h('span', {}, 'Compare'), selA, h('span', {}, 'with'), selB, h('button', { class: 'btn btn-primary', onclick: run }, 'Compare')) : null,
      result);
    if (snaps.length) run();
  };
  draw();
}

// Every address recorded anywhere in a program, in order, placed in its section.
function addressMap(d) {
  const out = [];
  const add = (offset, source, label, note, uidv) => { const k = Addr.key(offset); if (k != null) out.push({ k, offset: Num.hex(k), source, label, note, uid: uidv }); };
  d.functions.forEach(f => { add(f.offset, 'Function', f.name, f.purpose, f.uid); });
  d.addresses.forEach(a => add(a.offset, 'Address (' + a.kind + ')', a.label, a.note, a.uid));
  d.strings.forEach(s => add(s.offset, 'String', s.text, s.note, s.uid));
  d.evidence.forEach((e, i) => add(e.offset, 'Evidence E' + (i + 1), e.title, e.observation, e.uid));
  if (reached() >= 4) {
    d.branches.forEach(b => add(b.offset, 'Branch', b.jump, b.condition, b.uid));
    d.flows.forEach(fl => fl.nodes.forEach(n => add(n.offset, 'Diagram box', n.label, fl.title, fl.uid)));
  }
  if (reached() >= 5) {
    d.listings.forEach(l => add(l.offset, 'Listing', l.title, '', l.uid));
    d.patches.forEach(p => add(p.offset, 'Patch (' + p.status + ')', (p.original || '') + ' → ' + (p.replacement || ''), p.effect, p.uid));
  }
  if (reached() >= 9) d.protections.forEach(p => add(p.offset, 'Protection (' + p.kind + ')', p.bypass, p.how, p.uid));
  if (reached() >= 10) d.frames.forEach(f => add(f.offset, 'Stack frame', f.name, f.frameSize, f.uid));
  if (reached() >= 27) d.conventions.forEach(x => add(x.offset, 'Function (' + (x.convention || 'unknown') + ')', x.name, x.args, x.uid));
  if (reached() >= 26) {
    d.exports.forEach(x => add(x.offset, 'Export #' + x.ordinal, x.name, x.purpose, x.uid));
    d.resolved.forEach(x => add(x.offset, 'Resolved at runtime', x.key, x.result, x.uid));
  }
  if (reached() >= 25) {
    d.resources.forEach(r => add(r.offset, 'Resource ' + r.type, r.id, r.content, r.uid));
    d.beforemain.forEach(b => add(b.offset, 'Before main (' + b.kind + ')', b.name, b.effect, b.uid));
  }
  if (reached() >= 24) {
    d.classes.forEach(c => { add(c.vtable, 'vtable', c.name, c.base ? 'base ' + c.base : '', c.uid); add(c.typeinfo, 'typeinfo', c.name, '', c.uid); });
    d.vslots.forEach(v => add(v.offset, 'Virtual function', v.name, (v.cls || '') + (v.slot !== '' && v.slot != null ? ' slot ' + v.slot : ''), v.uid));
  }
  if (reached() >= 15) d.switches.forEach(s => {
    add(s.offset, 'Switch jump', '', s.note, s.uid); add(s.table, 'Switch table', '', s.count ? s.count + ' cases' : '', s.uid); add(s.fallback, 'Switch default', '', '', s.uid);
    s.cases.forEach(c => add(c.target, 'Switch case ' + c.value, '', c.meaning, s.uid));
  });
  if (d.target.entry) add(d.target.entry, 'Entry point', '', '', null);
  for (const e of out) e.section = AddrKinds.sectionOf(d, e.k);
  return out.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
}

function viewMap() {
  const d = state.doc;
  const rows = addressMap(d);
  const withFile = reached() >= 6;
  const rb = reached() >= 8 ? Num.parse(d.target.runtimeBase, true) : null;
  main().replaceChildren(h('article', { class: 'markdown-body' }, programHeader(d, 'map'),
    h('p', { class: 'muted' }, 'Every RVA in these notes, lowest first, with the section it falls in. VA = image base ', h('code', {}, d.target.imageBase || '0x140000000'), ' + RVA',
      withFile ? '; the file offset comes from the section table (read the file to fill it).' : '.'),
    h('p', { class: 'hint' }, help('RVA'), ' RVA ', help('VA'), ' VA ', withFile ? [help('File offset'), ' file offset'] : null),
    rows.length ? h('table', {}, h('thead', {}, h('tr', {}, ['RVA', 'VA', rb != null ? 'x64dbg (this run)' : null, withFile ? 'File offset' : null, 'Section', 'What', 'Label', 'Note'].filter(Boolean).map(x => h('th', {}, x)))),
      h('tbody', {}, rows.map(r => {
        const fo = withFile ? AddrKinds.fileOffset(d, r.k) : null;
        return h('tr', {}, h('td', {}, r.uid ? h('a', { href: '#', onclick: e => { e.preventDefault(); goToRecord(r.uid); } }, h('code', {}, r.offset)) : h('code', {}, r.offset)),
          h('td', {}, h('code', {}, Addr.va(r.offset, d.target.imageBase))),
          rb != null ? h('td', {}, h('code', {}, Num.hex(rb + r.k))) : null,
          withFile ? h('td', { title: fo.why }, fo.off != null ? h('code', {}, Num.hex(fo.off)) : h('span', { class: 'hint' }, '—')) : null,
          h('td', {}, r.section ? h('code', {}, r.section) : ''), h('td', {}, r.source), h('td', {}, r.label ? h('code', {}, r.label) : ''), h('td', {}, r.note || ''));
      })))
      : h('p', { class: 'muted' }, 'No addresses yet. Add functions, addresses, strings, evidence or branches on the Notes tab.')));
  setSaveStatus(saveSoon.pending() ? 'Unsaved changes' : 'Saved');
}

// The notes as Markdown, in the order of docs/templates/analysis-notes.md, then the extra parts.
function toMarkdown(d) {
  const c = Markdown.cell, L = [];
  const tbl = (head, rows) => { if (!rows.length) return; L.push('| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |'); rows.forEach(r => L.push('| ' + r.map(c).join(' | ') + ' |')); L.push(''); };
  const code = v => (v ? '`' + String(v).replace(/`/g, '') + '`' : '');
  const show = id => SECTIONS.find(s => s.id === id).chapter <= reached();
  const recs = allRecords(d);
  const label = id => { const r = recs.find(x => x.uid === id); return r ? r.label : '?'; };
  const linksOf = r => (r.links || []).map(l => relName(l.rel, 'out') + ' ' + label(l.to)).join('; ');
  L.push('# Analysis notes: ' + d.name, '');
  L.push('## Target', '');
  tbl(['Field', 'Value'], [['File', code(d.target.file)], ['Size (bytes)', d.target.size], ['SHA-256', code(d.target.sha256)],
    ['Date and analyst', [d.target.date, d.target.analyst].filter(Boolean).join(', ')], ['Goal', d.target.goal],
    ['Kind', [d.target.kind, d.target.machine, d.target.subsystem].filter(Boolean).join(', ')], ['Image base', code(d.target.imageBase)], ['Entry point (RVA)', code(d.target.entry)]].filter(r => r[1]));
  L.push('## Triage', '');
  const t = d.triage;
  L.push('- **Kind:** ' + (t.kind || ''), ...(t.identified ? ['- **Identified as:** ' + t.identified] : []), '- **Sections:** ' + (t.sections || ''), '- **Packed?** ' + t.packed + (t.packedWhy ? ', ' + t.packedWhy : ''),
    '- **Imports that matter:** ' + (t.imports || d.imports.filter(i => i.matters).map(i => '`' + i.name + '`').join(', ')),
    ...(t.capabilities ? ['- **Capabilities:** ' + t.capabilities] : []),
    '- **Strings that matter:** ' + (t.strings || d.strings.map(s => '"' + s.text + '"').join(', ')), '- **First run:** ' + (t.firstRun || ''),
    ...(t.activity ? ['- **What it touches:** ' + t.activity] : []), '');
  if (d.sections.length) { L.push('### Sections', ''); tbl(['Name', 'RVA', 'Size in memory', 'Size in file', 'File offset', 'Perms', 'Entropy', 'Note'], d.sections.map(s => [code(s.name), code(s.va), s.vsize, s.rawSize, s.rawOffset, s.perms, s.entropy, s.note])); }
  const imp = d.imports.filter(i => i.matters);
  if (imp.length) { L.push('### Imports that matter', ''); tbl(['DLL', 'Function', 'Why it matters'], imp.map(i => [i.dll, code(i.name), i.note])); }
  if (d.strings.length) { L.push('### Strings', ''); tbl(['RVA', 'Encoding', 'Text', 'Note', 'Links'], d.strings.map(s => [code(s.offset), s.encoding, code(s.text), s.note, linksOf(s)])); }
  if (d.runs.length) { L.push('### Runs', ''); tbl(['Arguments', 'Input', 'Output', 'Exit code', 'Note'], d.runs.map(r => [code(r.args), code(r.input), r.output, r.exit, r.note])); }
  L.push('## Functions', '');
  const withKind = reached() >= 12;
  tbl(['RVA', 'Name', withKind ? 'Code' : null, 'Purpose', 'Confidence', 'How you know', 'Links'].filter(Boolean),
    d.functions.map(f => [code(f.offset), code(f.name), withKind ? f.kind : null, f.purpose, f.confidence, f.how, linksOf(f)].filter(x => x !== null)));
  if (show('frames') && d.frames.length) {
    L.push('## Stack frames', '');
    d.frames.forEach(fr => {
      L.push('### ' + code(fr.name || '?') + (fr.offset ? ' at ' + code(fr.offset) : ''), '', [fr.frameSize ? 'Frame: ' + code(fr.frameSize) : '', fr.returns ? 'Returns: ' + fr.returns : ''].filter(Boolean).join('. '), '');
      tbl(['#', 'Type', 'Name', 'Where', 'Note'], fr.args.map(a => [a.index, code(a.type), code(a.name), code(a.where), a.note]));
      tbl(['Where', 'Size', 'Type', 'Name', 'Note'], fr.locals.map(l => [code(l.where), l.size, code(l.type), code(l.name), l.note]));
    });
  }
  d.functions.filter(f => f.history.length).forEach(f => {
    L.push('Earlier conclusions about ' + code(f.name || f.offset) + ':', '');
    f.history.forEach(x => L.push('- ' + new Date(x.time).toLocaleString() + ': "' + (x.purpose || '?') + '" (' + x.confidence + ')' + (x.reason ? '; changed because ' + x.reason : '')));
    L.push('');
  });
  if (show('structs') && d.structs.length) {
    L.push('## Structs', '');
    d.structs.forEach(st => {
      L.push('### struct ' + (st.name || '?') + (st.size ? ' (' + st.size + ' bytes)' : '') + (st.archive ? ', in ' + code(st.archive) : ''), '');
      tbl(['Offset', 'Size', 'Type', 'Name', 'How you know'], st.fields.map(f => [code(f.offset), f.size, code(f.type), code(f.name), f.note]));
      const ck = structCheck(st); if (ck.notes.length) L.push(...ck.notes.map(n => '- ' + n), '');
      L.push('```c', structToC(st), '```', '');
    });
  }
  if (show('enums') && d.enums.length) {
    L.push('## Enums and flags', '');
    d.enums.forEach(en => { L.push('### ' + en.kind + ' ' + (en.name || '?'), ''); tbl(['Name', 'Value', 'How you know'], en.members.map(m => [code(m.name), code(m.value), m.note])); });
  }
  if (d.addresses.length) { L.push('## Addresses', ''); tbl(['RVA', 'Kind', 'Label', 'Value', 'Note'], d.addresses.map(a => [code(a.offset), a.kind, code(a.label), code(a.value), a.note])); }
  if (d.evidence.length) {
    L.push('## Evidence', '');
    tbl(['#', 'Title', 'Type', 'RVA', 'Observation', 'Interpretation', 'Links', 'Recorded'], d.evidence.map((e, i) => ['E' + (i + 1), e.title, e.type, code(e.offset), e.observation, e.interpretation, linksOf(e) + (e.attachment ? ' (attachment: ' + e.attachment.name + ')' : ''), new Date(e.time).toLocaleString()]));
  }
  if (show('branches') && d.branches.length) { L.push('## Branches', ''); tbl(['RVA', 'Jump', 'Bytes', 'Jumps if', 'When it jumps', 'When it falls through', 'Note'], d.branches.map(b => [code(b.offset), code(b.jump), code(b.bytes), b.condition, b.taken, b.fallthrough, b.note])); }
  if (show('switches') && d.switches.length) {
    L.push('## Switch tables', '');
    d.switches.forEach(sw => {
      L.push('### Switch at ' + code(sw.offset || '?'), '', 'Table ' + code(sw.table || '?') + ', lowest case ' + (sw.first || '?') + ', ' + (sw.count || '?') + ' cases, default at ' + code(sw.fallback || '?') + '.', '');
      tbl(['Case', 'Target', 'What it does'], sw.cases.map(c => [c.value, code(c.target), c.meaning]));
    });
  }
  if (show('flows') && d.flows.length) { L.push('## Control-flow diagrams', ''); d.flows.forEach(fl => { L.push('### ' + (fl.title || 'Diagram'), '', Flow.toText(fl) || '(empty)', ''); }); }
  if (show('listings') && d.listings.length) {
    L.push('## Listings', '');
    d.listings.forEach(l => { L.push('### ' + (l.title || 'Listing') + (l.offset ? ' (' + code(l.offset) + ')' : ''), ''); if (l.asm) L.push('```asm', l.asm, '```', ''); if (l.c) L.push('```c', l.c, '```', ''); if (l.notes) L.push(l.notes, ''); });
  }
  if (show('patches') && d.patches.length) {
    L.push('## Patch plans', '');
    tbl(['RVA', reached() >= 6 ? 'File offset' : null, 'Bytes now', 'New bytes', 'Effect', 'Status'].filter(Boolean), d.patches.map(p => {
      const fo = AddrKinds.fileOffset(d, Addr.key(p.offset));
      return [code(p.offset), reached() >= 6 ? (fo.off != null ? code(Num.hex(fo.off)) : '') : null, code(p.original), code(p.replacement), p.effect, p.status].filter(x => x !== null);
    }));
  }
  if (show('protections') && d.protections.length) { L.push('## Protections', ''); tbl(['RVA', 'Kind', 'How it works', 'How you found it', 'Bypass', 'Status'], d.protections.map(p => [code(p.offset), p.kind, p.how, p.found, p.bypass, p.status])); }
  if (show('classes') && d.classes.length) { L.push('## C++ classes', ''); tbl(['Class', 'Base class', 'Object size', 'vtable', 'typeinfo', 'Note'], d.classes.map(c => [code(c.name), code(c.base), c.size, code(c.vtable), code(c.typeinfo), c.note])); }
  if (show('vslots') && d.vslots.length) { L.push('## Virtual functions', ''); tbl(['Class', 'Slot', 'Function', 'Name', 'Note'], d.vslots.map(v => [code(v.cls), v.slot, code(v.offset), code(v.name), v.note])); }
  if (show('conventions') && d.conventions.length) { L.push('## Calling conventions (32-bit)', ''); tbl(['Function', 'Name', 'Convention', 'Arguments', 'Cleanup', 'Note'], d.conventions.map(x => [code(x.offset), code(x.name), x.convention, code(x.args), code(x.cleanup), x.note])); }
  if (show('exports') && d.exports.length) { L.push('## Exports', ''); tbl(['Ordinal', 'Name', 'RVA', 'Forwarded to', 'What it does', 'Note'], d.exports.map(x => [x.ordinal, code(x.name), code(x.offset), code(x.forwarder), x.purpose, x.note])); }
  if (show('resolved') && d.resolved.length) { L.push('## Resolved at runtime', ''); tbl(['DLL', 'How', 'Name, ordinal or hash', 'Where', 'It is', 'Note'], d.resolved.map(x => [code(x.dll), x.how, code(x.key), code(x.offset), code(x.result), x.note])); }
  if (show('datadirs') && d.datadirs.length) { L.push('## Data directories', ''); tbl(['Directory', 'RVA', 'Size', 'In section', 'Note'], d.datadirs.map(x => [x.name, code(x.offset), code(x.size), x.section, x.note])); }
  if (show('resources') && d.resources.length) { L.push('## Resources', ''); tbl(['Type', 'ID', 'RVA', 'Size', 'What it holds', 'Note'], d.resources.map(x => [x.type, code(x.id), code(x.offset), code(x.size), x.content, x.note])); }
  if (show('beforemain') && d.beforemain.length) { L.push('## Before main', ''); tbl(['Kind', 'RVA', 'Name', 'What it does', 'Note'], d.beforemain.map(x => [x.kind, code(x.offset), code(x.name), x.effect, x.note])); }
  if (show('scripts') && d.scripts.length) {
    L.push('## Scripts', '');
    d.scripts.forEach(sc => { L.push('### ' + code(sc.name || 'script') + (sc.args ? ' ' + code(sc.args) : ''), '', sc.purpose || '', ''); if (sc.output) L.push('```text', sc.output, '```', ''); if (sc.note) L.push(sc.note, ''); });
  }
  L.push('## Hypotheses', '');
  tbl(['#', 'Hypothesis', 'Evidence', 'Test', 'What it showed', 'Result', 'Revised conclusion'], d.hypotheses.map((x, i) => {
    const ev = evidenceFor(d, x.uid);
    return ['H' + (i + 1), x.text, [x.evidence, ev.supports.length || ev.contradicts.length ? '(+' + ev.supports.length + ' / −' + ev.contradicts.length + ' linked)' : ''].filter(Boolean).join(' '), x.test, x.showed, x.result, x.revised];
  }));
  L.push('## Answer', '', d.answer.text || '', '');
  if (d.answer.proof) L.push(d.answer.proof, '');
  L.push('## Open questions', '');
  d.questions.forEach(q => L.push('- ' + (q.status === 'answered' ? '[x] ' : '[ ] ') + q.text + (q.answer ? ' **Answer:** ' + q.answer : '')));
  L.push('');
  if (d.journal.length) {
    L.push('## Journal', '');
    d.journal.forEach(e => {
      L.push('### ' + new Date(e.time).toLocaleString(), '');
      if (e.kind === 'investigation') JOURNAL_FIELDS.forEach(([k, lbl]) => { if (e[k]) L.push('- **' + lbl + ':** ' + e[k]); });
      else L.push(e.text || '');
      L.push('');
    });
  }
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
  dialog('Delete ' + d.name + '?', h('p', {}, 'The notes file moves to the deleted folder in your notes, so you can get it back. Attachments stay where they are.'), 'Delete', async () => {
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
  const boxes = {};
  // Sends a practice problem's values to its calculator.
  const tryIt = (toolId, fill) => {
    const box = boxes[toolId];
    if (!box) return;
    const inputs = box.querySelectorAll('input, select, textarea');
    for (const [i, v] of fill) { const el = inputs[i]; if (!el) continue; el.value = v; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); }
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  main().replaceChildren(h('article', { class: 'markdown-body' }, h('h1', {}, 'Tools'),
    h('p', {}, 'Calculators for the course, each tagged with the chapter that teaches it. Predict first with the practice card, then use the calculator to experiment: it explains why the result is what it is.'),
    h('nav', { class: 'toc' }, tools.map(t => h('a', { href: '#tool-' + t.id, onclick: e => { e.preventDefault(); document.getElementById('tool-' + t.id).scrollIntoView({ behavior: 'smooth' }); } }, t.title))),
    tools.map(t => {
      const box = h('div', { class: 'tool-body' }); t.render(box); boxes[t.id] = box;
      const quiz = Quiz.card(t.id, tryIt);
      return h('section', { id: 'tool-' + t.id, class: 'tool' }, h('h2', {}, t.title, h('span', { class: 'chapter-tag' }, 'Ch ' + t.chapter)), h('p', { class: 'muted' }, t.about),
        quiz ? h('details', { class: 'practice', open: true }, h('summary', {}, 'Practice: predict first'), quiz) : null, box);
    }),
    h('h2', {}, 'Conditional jumps', h('span', { class: 'chapter-tag' }, 'Ch 4'), help('Conditional jump')),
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
  if (!q) { results.appendChild(h('p', { class: 'muted' }, 'Press Enter to search. Addresses match as an RVA or a VA.')); return; }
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
        if (!ok && addrKey != null && /offset|va$|end$/.test(path)) { const k = Addr.key(v); ok = k != null && (k === addrKey || k + base === addrKey); }
        if (ok) found.push({ path, text: v });
      } else if (Array.isArray(v)) v.forEach(x => walk(x, path));
      else if (typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!['revision', 'schema', 'created', 'updated', 'id', 'uid', 'links', 'to', 'time', 'schemaHistory'].includes(k)) walk(x, path ? path + '.' + k : k);
    };
    walk(d, '');
    if (found.length) hits.push({ d, found });
  }
  const titleOf = p => { const s = SECTIONS.find(x => x.id === p.split('.')[0]); return s ? s.title : p.split('.')[0]; };
  const snip = t => { const i = t.toLowerCase().indexOf(needle); return i < 0 || t.length < 120 ? t.slice(0, 160) : '…' + t.slice(Math.max(0, i - 50), i + 90) + '…'; };
  results.replaceChildren(h('p', { class: 'muted' }, hits.length ? hits.reduce((n, x) => n + x.found.length, 0) + ' matches in ' + hits.length + ' program(s).' : 'No matches.'),
    ...hits.map(({ d, found }) => h('div', { class: 'hit' }, h('h3', {}, h('a', { href: '#/p/' + d.id }, d.name)),
      h('ul', {}, found.slice(0, 20).map(f => h('li', {}, h('a', { href: '#/p/' + d.id, onclick: e => { e.preventDefault(); location.hash = '#/p/' + d.id; setTimeout(() => { const el = document.getElementById('sec-' + f.path.split('.')[0]); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 150); } }, titleOf(f.path)), ': ', h('code', {}, snip(f.text))))))));
}

// The course glossary (docs/glossary.md, which the build copies into the kit): one "### Term"
// heading per entry. The page filters it as you type.
async function viewGlossary(q) {
  state.doc = null; state.id = null; renderSidebar();
  const input = h('input', { type: 'search', value: q, placeholder: 'Filter terms, such as "stack" or "XREF"', 'aria-label': 'Filter the glossary', class: 'search-big' });
  const list = h('div', { class: 'glossary' });
  main().replaceChildren(h('article', { class: 'markdown-body' }, h('h1', {}, 'Glossary'),
    h('p', {}, 'Short, practical definitions of the terms the course uses, each with the chapter that teaches it. The ? buttons in your notes open the same entries.'), input, list));
  let entries;
  try { entries = await loadGlossary(); } catch (e) { list.replaceChildren(h('p', { class: 'warn' }, e.message)); return; }
  const draw = () => {
    const needle = input.value.trim().toLowerCase();
    const hits = entries.filter(g => !needle || g.term.toLowerCase().includes(needle) || g.body.toLowerCase().includes(needle));
    list.replaceChildren(h('p', { class: 'muted' }, hits.length + ' of ' + entries.length + ' terms'),
      ...hits.map(g => h('div', { class: 'gloss-entry' }, h('h3', {}, g.term), h('div', { html: Markdown.render(glossaryLinks(g.body)) }))));
  };
  input.addEventListener('input', draw);
  draw();
  input.focus();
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

// --- export and import ---------------------------------------------------------------
// The export format (documented in atlas/README.md):
//   { format: "note-atlas-export", version: 2, schema, exported, atlas, programs: [...],
//     attachments: [{ program, name, type, base64 }] }
// version is the export format's own version; each program also carries its notes schema, so a
// later Atlas can migrate both. Older exports (a bare array of programs) still import.
function toBase64(buf) {
  let s = '';
  const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
async function exportPrograms(ids) {
  saveSoon.flush();
  let programs = await api('GET', 'programs?full=1');
  if (ids) programs = programs.filter(p => ids.includes(p.id));
  const attachments = [];
  for (const p of programs) {
    let names = [];
    try { names = await api('GET', 'attachments/' + encodeURIComponent(p.id)); } catch (e) { names = []; }
    for (const n of names) {
      const res = await fetch('/api/attachments/' + encodeURIComponent(p.id) + '/' + encodeURIComponent(n));
      if (res.ok) attachments.push({ program: p.id, name: n, type: res.headers.get('Content-Type') || '', base64: toBase64(await res.arrayBuffer()) });
    }
  }
  const data = { format: EXPORT_FORMAT, version: 2, schema: SCHEMA, exported: nowIso(), atlas: state.info ? state.info.version : '', programs, attachments };
  const name = ids && ids.length === 1 ? ids[0] : 'atlas-notes-' + new Date().toISOString().slice(0, 10);
  download(name + '.json', JSON.stringify(data, null, 2), 'application/json');
}
async function importJson() {
  const f = await chooseFile('.json');
  if (!f) return;
  let data;
  try { data = JSON.parse(await f.text()); } catch (e) { return alertBox('Import', 'That file is not JSON.'); }
  let docs, attachments = [];
  if (data && data.format === EXPORT_FORMAT) {
    if (data.version > 2) return alertBox('Import', 'This export comes from a newer Atlas (format ' + data.version + '). Update the kit, then import it.');
    docs = data.programs || []; attachments = data.attachments || [];
  } else docs = Array.isArray(data) ? data : [data];
  const ids = new Set(state.list.map(x => x.id));
  let n = 0, a = 0;
  for (const raw of docs) {
    if (!raw || typeof raw !== 'object' || !raw.name) continue;
    const oldId = raw.id;
    const doc = migrate(Object.assign({}, raw));
    let id = slug(doc.id || doc.name), k = 2;
    while (ids.has(id)) id = slug(doc.id || doc.name) + '-' + k++;
    ids.add(id);
    doc.id = id; doc.revision = 1;
    await api('PUT', 'programs/' + id, doc);
    n++;
    for (const at of attachments.filter(x => x.program === oldId)) {
      const bin = Uint8Array.from(atob(at.base64), ch => ch.charCodeAt(0));
      const res = await fetch('/api/attachments/' + encodeURIComponent(id) + '/' + encodeURIComponent(at.name), { method: 'PUT', headers: { 'X-Atlas': '1', 'Content-Type': 'application/octet-stream' }, body: bin });
      if (res.ok) a++;
    }
  }
  await loadList();
  alertBox('Import', 'Imported ' + n + ' program(s)' + (a ? ' and ' + a + ' attachment(s)' : '') + '. Names already in use got a number added.');
  if (!state.doc) viewHome();
}

// --- routing ----------------------------------------------------------------------------
async function route() {
  const hash = location.hash || '#/';
  Review.updateBadge();
  document.querySelectorAll('.side-links a').forEach(a => a.classList.toggle('active', hash.startsWith(a.getAttribute('href')) && a.getAttribute('href') !== '#/' || (hash === '#/' && a.getAttribute('href') === '#/')));
  try {
    let m;
    if ((m = hash.match(/^#\/p\/([a-z0-9_-]+)(?:\/(map|report|guide|connections|sessions))?$/))) {
      await openProgram(m[1]);
      ({ map: viewMap, report: viewReport, guide: viewGuide, connections: viewConnections, sessions: viewSessions }[m[2]] || viewNotes)();
      window.scrollTo(0, 0);
    } else if (hash === '#/tools') { saveSoon.flush(); viewTools(); }
    else if (hash.startsWith('#/search')) { saveSoon.flush(); const q = decodeURIComponent((hash.split('q=')[1] || '')); await viewSearch(q); }
    else if (hash === '#/settings') { saveSoon.flush(); viewSettings(); }
    else if (hash.startsWith('#/manual')) { saveSoon.flush(); state.doc = null; state.id = null; renderSidebar(); await Manual.view(hash.slice('#/manual'.length)); }
    else if (hash === '#/review') { saveSoon.flush(); state.doc = null; state.id = null; renderSidebar(); await Review.view(); }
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
