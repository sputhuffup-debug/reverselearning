// Note Atlas: the notes format (schema 2), its migration from older files, record ids and links,
// and address conversion (RVA, VA, file offset).
//
// Schema 2 adds, to schema 1:
//   - a stable "uid" on every record (function, string, branch, hypothesis, evidence, ...), so records
//     can point at each other;
//   - "links": [{ to: uid, rel }] on any record; rel is related | supports | contradicts | xref;
//   - evidence records, control-flow diagrams (flows), the guided-analysis state (guide);
//   - function confidence hypothesis | supported | verified (was guess | known), with a history of
//     earlier conclusions; investigation-style journal entries.
// migrate() fills all of this into older notes without dropping anything.
'use strict';

const SCHEMA = 2;
const CONFIDENCE = ['hypothesis', 'supported', 'verified'];
const RELS = [['related', 'related to'], ['supports', 'supports'], ['contradicts', 'contradicts'], ['xref', 'referenced by / references'], ['calls', 'calls / called by']];
const EVIDENCE_TYPES = ['static (Ghidra)', 'dynamic (x64dbg)', 'runtime behavior', 'file inspection', 'other'];

function uid() {
  const a = new Uint8Array(5);
  (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.random() * 256; });
  return Array.from(a, b => b.toString(36).padStart(2, '0')).join('').slice(0, 8);
}

// Lists whose rows are records that can be linked. type is shown to the learner.
const RECORD_LISTS = [
  ['functions', 'Function'], ['strings', 'String'], ['addresses', 'Address'], ['branches', 'Branch'],
  ['hypotheses', 'Hypothesis'], ['evidence', 'Evidence'], ['listings', 'Listing'], ['patches', 'Patch'],
  ['questions', 'Question'], ['journal', 'Journal entry'], ['flows', 'Diagram'], ['imports', 'Import'], ['runs', 'Run'],
  ['protections', 'Protection'], ['frames', 'Stack frame'], ['switches', 'Switch'], ['structs', 'Struct'], ['enums', 'Enum'], ['scripts', 'Script'], ['classes', 'Class'], ['vslots', 'Virtual function'], ['resources', 'Resource'], ['beforemain', 'Before main'], ['exports', 'Export'], ['resolved', 'Resolved function'], ['conventions', 'Convention'],
];

function migrateModel(doc) {
  const from = doc.schema || 1;
  for (const [list] of RECORD_LISTS) {
    if (!Array.isArray(doc[list])) doc[list] = [];
    for (const r of doc[list]) {
      if (!r || typeof r !== 'object') continue;
      if (!r.uid) r.uid = uid();
      if (!Array.isArray(r.links)) r.links = [];
    }
  }
  for (const r of doc.runs) if (r.args == null) r.args = '';
  for (const fr of doc.frames) { if (!Array.isArray(fr.args)) fr.args = []; if (!Array.isArray(fr.locals)) fr.locals = []; }
  for (const st of doc.structs) { if (!Array.isArray(st.fields)) st.fields = []; if (st.archive == null) st.archive = ''; }
  for (const en of doc.enums) { if (!Array.isArray(en.members)) en.members = []; if (!en.kind) en.kind = 'flags'; }
  for (const sw of doc.switches) if (!Array.isArray(sw.cases)) sw.cases = [];
  for (const f of doc.functions) {
    if (!f.kind) f.kind = 'unknown';
    if (f.confidence === 'guess' || !f.confidence) f.confidence = 'hypothesis';
    if (f.confidence === 'known') f.confidence = 'verified';
    if (!Array.isArray(f.history)) f.history = [];
    if (f.end == null) f.end = '';
  }
  for (const x of doc.hypotheses) {
    if (x.showed == null) x.showed = '';
    if (x.revised == null) x.revised = '';
  }
  for (const e of doc.evidence) {
    for (const [k, v] of Object.entries({ title: '', type: EVIDENCE_TYPES[0], offset: '', observation: '', interpretation: '', time: nowIso(), attachment: null })) if (e[k] === undefined) e[k] = v;
  }
  for (const j of doc.journal) {
    if (!j.kind) j.kind = 'free';
    for (const k of ['investigation', 'expectation', 'observation', 'interpretation', 'next']) if (j[k] == null) j[k] = '';
  }
  for (const fl of doc.flows) {
    if (!Array.isArray(fl.nodes)) fl.nodes = [];
    if (!Array.isArray(fl.edges)) fl.edges = [];
    for (const n of fl.nodes) if (!n.uid) n.uid = uid();
  }
  doc.guide = Object.assign({ active: false, steps: {} }, doc.guide || {});
  doc.schemaHistory = Array.isArray(doc.schemaHistory) ? doc.schemaHistory : [];
  if (from < SCHEMA) doc.schemaHistory.push({ from, to: SCHEMA, time: nowIso() });
  doc.schema = SCHEMA;
  return doc;
}

// Every linkable record in a program: { uid, list, type, label, offset, rec }.
function allRecords(doc) {
  const out = [];
  const short = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > (n || 60) ? s.slice(0, (n || 60) - 1) + '…' : s; };
  for (const [list, type] of RECORD_LISTS) {
    (doc[list] || []).forEach((r, i) => {
      let label;
      switch (list) {
        case 'functions': label = r.name || ('function at ' + (r.offset || '?')); break;
        case 'strings': label = '"' + short(r.text, 50) + '"'; break;
        case 'addresses': label = r.label || (r.kind + ' at ' + (r.offset || '?')); break;
        case 'branches': label = (r.jump || 'jump') + ' at ' + (r.offset || '?'); break;
        case 'hypotheses': label = 'H' + (i + 1) + ': ' + short(r.text, 50); break;
        case 'evidence': label = 'E' + (i + 1) + ': ' + short(r.title || r.observation, 50); break;
        case 'listings': label = r.title || 'listing at ' + (r.offset || '?'); break;
        case 'patches': label = 'patch at ' + (r.offset || '?'); break;
        case 'questions': label = 'Q' + (i + 1) + ': ' + short(r.text, 50); break;
        case 'journal': label = short(r.kind === 'investigation' ? r.investigation : r.text, 50) || 'entry ' + new Date(r.time).toLocaleDateString(); break;
        case 'flows': label = r.title || 'diagram ' + (i + 1); break;
        case 'imports': label = r.name + ' (' + r.dll + ')'; break;
        case 'runs': label = 'run: ' + short((r.args ? r.args + ' ' : '') + (r.input || ''), 30); break;
        case 'protections': label = (r.kind || 'protection') + ' at ' + (r.offset || '?'); break;
        case 'frames': label = 'frame of ' + (r.name || r.offset || '?'); break;
        case 'switches': label = 'switch at ' + (r.offset || '?'); break;
        case 'structs': label = 'struct ' + (r.name || '?'); break;
        case 'enums': label = (r.kind || 'enum') + ' ' + (r.name || '?'); break;
        case 'scripts': label = 'script ' + (r.name || '?'); break;
        case 'classes': label = 'class ' + (r.name || '?'); break;
        case 'resources': label = 'resource ' + (r.type || '?') + ' ' + (r.id || ''); break;
        case 'beforemain': label = (r.kind || 'code') + ' at ' + (r.offset || '?') + (r.name ? ' (' + r.name + ')' : ''); break;
        case 'exports': label = 'export #' + (r.ordinal || '?') + (r.name && r.name !== '(no name)' ? ' ' + r.name : ''); break;
        case 'resolved': label = (r.result || r.key || 'function') + (r.dll ? ' (' + r.dll + ')' : ''); break;
        case 'conventions': label = (r.name || 'function at ' + (r.offset || '?')) + ' (' + (r.convention || '?') + ')'; break;
        case 'vslots': label = (r.cls ? r.cls + '::' : '') + (r.name || 'slot ' + (r.slot || '?')); break;
        default: label = list;
      }
      out.push({ uid: r.uid, list, type, label: label || type, offset: r.offset || '', rec: r, index: i });
    });
  }
  return out;
}

// The links of one record, both directions, plus links worked out from addresses:
// a record whose RVA lies inside a function (from its offset to its end) belongs to that function,
// and records at the same RVA are related.
function connections(doc, id) {
  const recs = allRecords(doc);
  const byUid = new Map(recs.map(r => [r.uid, r]));
  const me = byUid.get(id);
  if (!me) return [];
  const out = [];
  const seen = new Set();
  const push = (other, rel, dir, stored) => {
    if (!other || other.uid === id) return;
    const k = other.uid + '|' + rel + '|' + dir;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ other, rel, dir, stored });
  };
  for (const l of me.rec.links || []) push(byUid.get(l.to), l.rel, 'out', true);
  for (const r of recs) for (const l of r.rec.links || []) if (l.to === id) push(r, l.rel, 'in', true);
  // From addresses.
  const key = r => Addr.key(r.offset);
  const mine = key(me);
  const fnRange = f => { const a = Addr.key(f.rec.offset), b = Addr.key(f.rec.end); return a != null && b != null && b > a ? [a, b] : null; };
  if (me.list === 'functions') {
    const range = fnRange(me);
    if (range) for (const r of recs) { const k = key(r); if (r.uid !== id && k != null && k >= range[0] && k < range[1] && r.list !== 'functions') push(r, 'inside', 'auto', false); }
  } else if (mine != null) {
    for (const f of recs.filter(r => r.list === 'functions')) { const range = fnRange(f); if (range && mine >= range[0] && mine < range[1]) push(f, 'inside', 'auto', false); }
  }
  if (mine != null) for (const r of recs) if (r.uid !== id && key(r) === mine && r.list !== me.list) push(r, 'same address', 'auto', false);
  return out;
}

function addLink(doc, fromUid, toUid, rel) {
  const r = allRecords(doc).find(x => x.uid === fromUid);
  if (!r || fromUid === toUid) return false;
  r.rec.links = r.rec.links || [];
  if (r.rec.links.some(l => l.to === toUid && l.rel === rel)) return false;
  r.rec.links.push({ to: toUid, rel });
  return true;
}
function removeLink(doc, fromUid, toUid, rel) {
  const r = allRecords(doc).find(x => x.uid === fromUid);
  if (!r) return;
  r.rec.links = (r.rec.links || []).filter(l => !(l.to === toUid && l.rel === rel));
}
// Drops links that point at records that no longer exist (after a row is removed).
function pruneLinks(doc) {
  const ids = new Set(allRecords(doc).map(r => r.uid));
  for (const r of allRecords(doc)) r.rec.links = (r.rec.links || []).filter(l => ids.has(l.to));
}

// Evidence for and against a record: { supports: [...], contradicts: [...] } of evidence records.
function evidenceFor(doc, id) {
  const res = { supports: [], contradicts: [] };
  for (const c of connections(doc, id)) if (c.other.list === 'evidence' && (c.rel === 'supports' || c.rel === 'contradicts')) res[c.rel].push(c.other);
  return res;
}

// --- address kinds (Chapter 2 and Chapter 6) ---------------------------------------------
// RVA: offset from the image base (what the notes store). VA: the address with the image base.
// File offset: where the bytes are in the .exe on disk; it depends on the section layout.
const AddrKinds = {
  sections(doc) {
    return (doc.sections || []).map(s => ({ name: s.name, va: Num.parse(s.va, true), vsize: Num.parse(s.vsize, true) || 0n,
      raw: Num.parse(s.rawOffset, true), rawSize: Num.parse(s.rawSize, true) || 0n })).filter(s => s.va != null && s.raw != null);
  },
  // RVA (BigInt) -> { off: BigInt|null, section, why }.
  fileOffset(doc, rva) {
    if (rva == null) return { off: null, why: '' };
    const secs = AddrKinds.sections(doc);
    if (!secs.length) return { off: null, why: 'needs the section table (Read the file in Target)' };
    if (rva < (secs[0].va || 0n)) return { off: rva, section: 'headers', why: 'in the headers, where file offset = RVA' };
    for (const s of secs) {
      const span = s.vsize > s.rawSize ? s.vsize : s.rawSize;
      if (rva >= s.va && rva < s.va + span) {
        const into = rva - s.va;
        if (into >= s.rawSize) return { off: null, section: s.name, why: 'in ' + s.name + ' past its data in the file (zero-filled in memory, such as .bss)' };
        return { off: s.raw + into, section: s.name, why: s.name + ': ' + Num.hex(s.raw) + ' + (' + Num.hex(rva) + ' − ' + Num.hex(s.va) + ')' };
      }
    }
    return { off: null, why: 'not inside any section' };
  },
  // File offset (BigInt) -> RVA (BigInt|null).
  rvaOf(doc, off) {
    for (const s of AddrKinds.sections(doc)) if (off >= s.raw && off < s.raw + s.rawSize) return s.va + (off - s.raw);
    return null;
  },
  sectionOf(doc, rva) {
    if (rva == null) return '';
    const s = AddrKinds.sections(doc).find(x => rva >= x.va && rva < x.va + (x.vsize > x.rawSize ? x.vsize : x.rawSize));
    return s ? s.name : '';
  },
};
