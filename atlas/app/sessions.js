// Note Atlas: analysis sessions. A snapshot is a copy of a program's notes at one moment, kept in
// notes\snapshots\<program>\. The Atlas takes one automatically when you start working on a program
// after a break (the notes as they were before this session), and you can take one by hand with a
// label. Compare shows what changed between two snapshots, or a snapshot and now: records added
// or removed, fields that changed (a purpose rewritten, confidence raised, a hypothesis refuted).
'use strict';

const Sessions = (() => {
  const GAP_HOURS = 4;   // a new session starts after this long without a snapshot

  // "20261201-181143" -> Date (local time, as the server writes it).
  function when(name) {
    const m = /^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)/.exec(name || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null;
  }

  async function list(id) { return api('GET', 'snapshots/' + encodeURIComponent(id)); }
  async function get(id, name) { return api('GET', 'snapshots/' + encodeURIComponent(id) + '/' + encodeURIComponent(name)); }
  async function take(doc, label) {
    return api('POST', 'snapshots/' + encodeURIComponent(doc.id), { label: label || '', taken: nowIso(), revision: doc.revision, doc });
  }

  // Called when a program is opened: keeps the notes as they were before this session.
  async function autoSnapshot(doc) {
    if (!doc || doc.revision < 2) return;
    let snaps = [];
    try { snaps = await list(doc.id); } catch (e) { return; }
    const last = snaps.length ? snaps[snaps.length - 1] : null;
    if (last && when(last.name) && Date.now() - when(last.name).getTime() < GAP_HOURS * 3600e3) return;
    if (last) {
      try { const s = await get(doc.id, last.name); if (s.revision === doc.revision) return; } catch (e) { /* take one anyway */ }
    }
    try { await take(JSON.parse(JSON.stringify(doc)), 'Start of a session'); } catch (e) { /* not fatal */ }
  }

  // --- comparing ------------------------------------------------------------------------------
  const SKIP = new Set(['uid', 'links', 'history', 'time']);
  const show = v => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s == null || s === '' || s === '""' ? '(empty)' : s.length > 120 ? s.slice(0, 119) + '…' : s; };

  function diffObject(a, b) {
    const out = [];
    for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
      if (SKIP.has(k)) continue;
      const x = a ? a[k] : undefined, y = b ? b[k] : undefined;
      if (JSON.stringify(x === undefined ? '' : x) !== JSON.stringify(y === undefined ? '' : y)) out.push({ field: k, from: x, to: y });
    }
    if (a && b) {
      const la = (a.links || []).length, lb = (b.links || []).length;
      if (la !== lb) out.push({ field: 'links', from: la, to: lb });
      const ha = (a.history || []).length, hb = (b.history || []).length;
      if (ha !== hb) out.push({ field: 'revisions', from: ha, to: hb });
    }
    return out;
  }

  // { lists: [{ list, type, added: [rec], removed: [rec], changed: [{ rec, fields }] }], objects: [{ name, fields }] }
  function compare(A, B) {
    const a = migrate(JSON.parse(JSON.stringify(A))), b = migrate(JSON.parse(JSON.stringify(B)));
    const labelOf = (doc, uid) => { const r = allRecords(doc).find(x => x.uid === uid); return r ? r.label : uid; };
    const lists = [];
    for (const [list, type] of RECORD_LISTS) {
      const ma = new Map((a[list] || []).map(r => [r.uid, r])), mb = new Map((b[list] || []).map(r => [r.uid, r]));
      const added = [...mb.values()].filter(r => !ma.has(r.uid)).map(r => labelOf(b, r.uid));
      const removed = [...ma.values()].filter(r => !mb.has(r.uid)).map(r => labelOf(a, r.uid));
      const changed = [...mb.values()].filter(r => ma.has(r.uid)).map(r => ({ label: labelOf(b, r.uid), fields: diffObject(ma.get(r.uid), r) })).filter(c => c.fields.length);
      if (list === 'imports') {   // hundreds of runtime imports: only report the ones that changed
        if (changed.length || added.length || removed.length) lists.push({ list, type, added: added.length ? [added.length + ' imports'] : [], removed: removed.length ? [removed.length + ' imports'] : [], changed });
        continue;
      }
      if (added.length || removed.length || changed.length) lists.push({ list, type, added, removed, changed });
    }
    const objects = [];
    for (const [name, title] of [['target', 'Target'], ['triage', 'Triage'], ['answer', 'Answer']]) {
      const f = diffObject(a[name], b[name]);
      if (f.length) objects.push({ name: title, fields: f });
    }
    for (const k of ['name', 'status', 'chapter']) if (a[k] !== b[k]) objects.push({ name: 'Program', fields: [{ field: k, from: a[k], to: b[k] }] });
    return { lists, objects };
  }

  const PLURAL = { Branch: 'Branches', Hypothesis: 'Hypotheses', Evidence: 'Evidence', Patch: 'Patches', 'Journal entry': 'Journal entries', Address: 'Addresses' };
  const important = f => ['confidence', 'result', 'purpose', 'status', 'revised', 'interpretation'].includes(f);

  function render(result) {
    const field = f => h('li', { class: important(f.field) ? 'important' : '' }, h('strong', {}, f.field), ': ', h('span', { class: 'from' }, show(f.from)), ' → ', h('span', { class: 'to' }, show(f.to)));
    if (!result.lists.length && !result.objects.length) return h('p', { class: 'muted' }, 'No differences.');
    return h('div', { class: 'diff' },
      result.objects.map(o => h('div', { class: 'diff-group' }, h('h3', {}, o.name), h('ul', {}, o.fields.map(field)))),
      result.lists.map(l => h('div', { class: 'diff-group' }, h('h3', {}, PLURAL[l.type] || l.type + 's'),
        l.added.length ? h('p', {}, h('span', { class: 'added' }, '+ added: '), l.added.join('; ')) : null,
        l.removed.length ? h('p', {}, h('span', { class: 'removed' }, '− removed: '), l.removed.join('; ')) : null,
        l.changed.map(c => h('div', { class: 'diff-rec' }, h('span', { class: 'changed' }, '~ '), c.label, h('ul', {}, c.fields.map(field)))))));
  }

  function summary(result) {
    let add = 0, rem = 0, ch = 0;
    for (const l of result.lists) { add += l.list === 'imports' ? 0 : l.added.length; rem += l.list === 'imports' ? 0 : l.removed.length; ch += l.changed.length; }
    ch += result.objects.reduce((n, o) => n + o.fields.length, 0);
    return add + ' added, ' + rem + ' removed, ' + ch + ' changed';
  }

  return { list, get, take, autoSnapshot, compare, render, summary, when };
})();
