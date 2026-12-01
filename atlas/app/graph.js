// Note Atlas: the investigation graph on the Connections tab. Records are laid out in columns that
// follow a typical investigation, String → Function → Branch → Hypothesis → Evidence, with the
// links between them as curves (green supports, red contradicts, blue references, dashed: worked
// out from RVAs). It shows the shape of the investigation at a glance; click a box to go to it.
'use strict';

const Graph = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs, ...kids) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
    kids.forEach(k => { if (k != null) el.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
    return el;
  };
  const COLUMNS = [['strings', 'Strings'], ['functions', 'Functions'], ['branches', 'Branches'], ['hypotheses', 'Hypotheses'], ['evidence', 'Evidence'],
    ['other', 'Other']];
  const OTHER = new Set(['addresses', 'listings', 'patches', 'questions', 'journal', 'flows', 'runs', 'imports']);
  const W = 176, H = 26, GAPX = 70, GAPY = 10, TOP = 34, MAX = 40;

  function render(doc, onClick) {
    const recs = allRecords(doc);
    const edges = [], seen = new Set();
    const involved = new Set();
    for (const r of recs) {
      for (const c of connections(doc, r.uid)) {
        const key = [r.uid, c.other.uid].sort().join('|') + c.rel;
        if (seen.has(key)) continue;
        seen.add(key);
        const from = c.dir === 'in' ? c.other.uid : r.uid, to = c.dir === 'in' ? r.uid : c.other.uid;
        edges.push({ from, to, rel: c.rel });
        involved.add(r.uid); involved.add(c.other.uid);
      }
    }
    const col = r => OTHER.has(r.list) ? 'other' : r.list;
    const nodes = recs.filter(r => involved.has(r.uid) || r.list === 'functions');
    if (!nodes.length) return h('p', { class: 'muted' }, 'Nothing to draw yet: link a string to a function, or evidence to a hypothesis.');
    // Columns in investigation order; functions sorted by RVA; others placed near what they link to.
    const pos = new Map();
    const usedCols = COLUMNS.filter(([id]) => nodes.some(n => col(n) === id));
    usedCols.forEach(([id], ci) => {
      let inCol = nodes.filter(n => col(n) === id);
      if (id === 'functions') inCol.sort((x, y) => { const a = Addr.key(x.offset), b = Addr.key(y.offset); return a == null ? 1 : b == null ? -1 : a < b ? -1 : a > b ? 1 : 0; });
      else {
        const centre = n => {
          const ys = edges.filter(e => e.from === n.uid || e.to === n.uid).map(e => pos.get(e.from === n.uid ? e.to : e.from)).filter(Boolean).map(p => p.y);
          return ys.length ? ys.reduce((s, y) => s + y, 0) / ys.length : 1e9;
        };
        if (ci > 0) inCol.sort((x, y) => centre(x) - centre(y));
      }
      inCol.slice(0, MAX).forEach((n, ri) => pos.set(n.uid, { x: 16 + ci * (W + GAPX), y: TOP + ri * (H + GAPY), n, ci }));
    });
    // The first column was placed before the others existed: place strings by their functions.
    if (usedCols.length && usedCols[0][0] === 'strings') {
      const strs = nodes.filter(n => col(n) === 'strings').slice(0, MAX);
      const centre = n => { const ys = edges.filter(e => e.from === n.uid || e.to === n.uid).map(e => pos.get(e.from === n.uid ? e.to : e.from)).filter(p => p && p.ci > 0).map(p => p.y); return ys.length ? ys.reduce((s, y) => s + y, 0) / ys.length : 1e9; };
      strs.sort((x, y) => centre(x) - centre(y)).forEach((n, ri) => { pos.get(n.uid).y = TOP + ri * (H + GAPY); });
    }
    const rows = Math.max(...usedCols.map(([id]) => Math.min(MAX, nodes.filter(n => col(n) === id).length)));
    const width = 32 + usedCols.length * (W + GAPX) - GAPX, height = TOP + rows * (H + GAPY) + 12;
    const root = svg('svg', { class: 'igraph', viewBox: '0 0 ' + width + ' ' + height, width, height, role: 'img', 'aria-label': 'Investigation graph' });
    usedCols.forEach(([, title], ci) => root.appendChild(svg('text', { x: 16 + ci * (W + GAPX) + W / 2, y: 18, class: 'igraph-head' }, title)));
    for (const e of edges) {
      const a = pos.get(e.from), b = pos.get(e.to);
      if (!a || !b) continue;
      let d;
      if (a.ci === b.ci) {
        const x = a.x + W, y1 = a.y + H / 2, y2 = b.y + H / 2;
        d = 'M' + x + ',' + y1 + ' C' + (x + 40) + ',' + y1 + ' ' + (x + 40) + ',' + y2 + ' ' + x + ',' + y2;
      } else {
        const [l, r] = a.ci < b.ci ? [a, b] : [b, a];
        const x1 = l.x + W, y1 = l.y + H / 2, x2 = r.x, y2 = r.y + H / 2, mx = (x1 + x2) / 2;
        d = 'M' + x1 + ',' + y1 + ' C' + mx + ',' + y1 + ' ' + mx + ',' + y2 + ' ' + x2 + ',' + y2;
      }
      root.appendChild(svg('path', { d, class: 'igraph-edge rel-' + e.rel.replace(/\s+/g, '-') }, svg('title', {}, relName(e.rel, 'out'))));
    }
    for (const { x, y, n } of pos.values()) {
      const label = n.label.length > 26 ? n.label.slice(0, 25) + '…' : n.label;
      const g = svg('g', { class: 'igraph-node t-' + n.list + (n.rec.confidence ? ' conf-' + n.rec.confidence : ''), tabindex: '0' },
        svg('title', {}, n.type + ': ' + n.label + (n.offset ? ' (RVA ' + n.offset + ')' : '')),
        svg('rect', { x, y, width: W, height: H, rx: 5 }), svg('text', { x: x + 8, y: y + 17 }, label));
      g.addEventListener('click', () => onClick(n.uid));
      g.addEventListener('keydown', ev => { if (ev.key === 'Enter') onClick(n.uid); });
      root.appendChild(g);
    }
    const hidden = nodes.length - pos.size;
    return h('div', {}, h('div', { class: 'igraph-wrap' }, root),
      h('p', { class: 'hint' }, 'Green: supports. Red: contradicts. Blue: references (XREF) or calls. Dashed: worked out from RVAs. ' + (hidden > 0 ? hidden + ' more records are not drawn (' + MAX + ' per column).' : '')));
  }
  return { render };
})();
