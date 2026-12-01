// Note Atlas: simple control-flow diagrams a learner draws by hand (Chapter 4 onward).
// A diagram is nodes (a label, an optional RVA, a note) and edges (from, to, a label such as
// "yes" or "jne taken"). The layout is automatic: each node goes one row below the nodes that lead
// to it, and edges that go back up (loops) curve round the right-hand side. It explains a program's
// decisions; it does not try to replace Ghidra's graph view.
'use strict';

const Flow = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs, ...kids) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
    kids.forEach(k => { if (k != null) el.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
    return el;
  };

  function layout(flow) {
    const nodes = flow.nodes, ids = nodes.map(n => n.uid);
    const out = new Map(ids.map(i => [i, []])), inc = new Map(ids.map(i => [i, 0]));
    const edges = flow.edges.filter(e => out.has(e.from) && out.has(e.to));
    // Depth-first from the first node (and any other unreached node) marks back edges, so loops
    // don't push nodes down forever.
    const order = new Map(), back = new Set(), state = new Map();
    let n = 0;
    const visit = id => {
      state.set(id, 1); order.set(id, n++);
      for (const e of edges.filter(x => x.from === id)) {
        if (state.get(e.to) === 1) back.add(e);
        else if (!state.get(e.to)) visit(e.to);
      }
      state.set(id, 2);
    };
    ids.forEach(id => { if (!state.get(id)) visit(id); });
    const fwd = edges.filter(e => !back.has(e));
    fwd.forEach(e => { out.get(e.from).push(e.to); inc.set(e.to, inc.get(e.to) + 1); });
    // Longest path from the roots gives each node its row.
    const rank = new Map(ids.map(i => [i, 0]));
    const queue = ids.filter(i => inc.get(i) === 0);
    const left = new Map(inc);
    while (queue.length) {
      const id = queue.shift();
      for (const t of out.get(id)) {
        rank.set(t, Math.max(rank.get(t), rank.get(id) + 1));
        left.set(t, left.get(t) - 1);
        if (left.get(t) === 0) queue.push(t);
      }
    }
    const rows = [];
    nodes.forEach(nd => { const r = rank.get(nd.uid); (rows[r] = rows[r] || []).push(nd); });
    const W = nd => Math.max(96, Math.min(240, 18 + 7.4 * Math.max(String(nd.label || '?').length, nd.offset ? nd.offset.length + 2 : 0)));
    const H = nd => (nd.offset ? 46 : 34), GAPX = 36, GAPY = 58;
    let widest = 0;
    rows.forEach(r => { if (r) widest = Math.max(widest, r.reduce((s, nd) => s + W(nd), 0) + GAPX * (r.length - 1)); });
    const pos = new Map();
    let y = 24;
    rows.forEach(r => {
      if (!r) return;
      const total = r.reduce((s, nd) => s + W(nd), 0) + GAPX * (r.length - 1);
      let x = 24 + (widest - total) / 2;
      const rowH = Math.max(...r.map(H));
      r.forEach(nd => { pos.set(nd.uid, { x, y, w: W(nd), h: H(nd) }); x += W(nd) + GAPX; });
      y += rowH + GAPY;
    });
    return { pos, edges, back, width: widest + 48 + (back.size ? 60 : 0), height: y - GAPY + 24 };
  }

  // Draws the diagram. onNode(node) is called when a node with an RVA is clicked.
  function render(flow, onNode) {
    if (!flow.nodes.length) return h('p', { class: 'muted' }, 'Add nodes below to see the diagram.');
    const L = layout(flow);
    const root = svg('svg', { class: 'flow', viewBox: '0 0 ' + L.width + ' ' + L.height, width: L.width, height: L.height, role: 'img', 'aria-label': 'Control-flow diagram: ' + (flow.title || '') });
    const defs = svg('defs', {}, svg('marker', { id: 'arrow-' + flow.uid, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' },
      svg('path', { d: 'M0,0 L10,5 L0,10 z', class: 'flow-arrow' })));
    root.appendChild(defs);
    let backN = 0;
    for (const e of L.edges) {
      const a = L.pos.get(e.from), b = L.pos.get(e.to);
      if (!a || !b) continue;
      let d, lx, ly;
      if (L.back.has(e)) {
        const off = 30 + 14 * backN++;
        const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x + b.w, y2 = b.y + b.h / 2, xr = Math.max(x1, x2) + off;
        d = 'M' + x1 + ',' + y1 + ' C' + xr + ',' + y1 + ' ' + xr + ',' + y2 + ' ' + (x2 + 2) + ',' + y2;
        lx = xr - 6; ly = (y1 + y2) / 2;
      } else {
        const x1 = a.x + a.w / 2, y1 = a.y + a.h, x2 = b.x + b.w / 2, y2 = b.y - 2, my = (y1 + y2) / 2;
        d = 'M' + x1 + ',' + y1 + ' C' + x1 + ',' + my + ' ' + x2 + ',' + my + ' ' + x2 + ',' + y2;
        lx = x1 + (x2 - x1) * 0.7 + (x2 >= x1 ? 6 : -6); ly = y1 + (y2 - y1) * 0.7;
      }
      root.appendChild(svg('path', { d, class: 'flow-edge' + (L.back.has(e) ? ' back' : ''), 'marker-end': 'url(#arrow-' + flow.uid + ')' }));
      if (e.label) root.appendChild(svg('text', { x: lx, y: ly, class: 'flow-elabel', 'text-anchor': L.back.has(e) ? 'end' : (lx >= (a.x + a.w / 2) ? 'start' : 'end') }, e.label));
    }
    for (const nd of flow.nodes) {
      const p = L.pos.get(nd.uid);
      const g = svg('g', { class: 'flow-node' + (nd.offset ? ' linked' : ''), tabindex: nd.offset ? '0' : null },
        svg('title', {}, (nd.note || nd.label || '') + (nd.offset ? ' (RVA ' + nd.offset + ')' : '')),
        svg('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: 6 }),
        svg('text', { x: p.x + p.w / 2, y: p.y + 21, class: 'flow-label' }, String(nd.label || '?').slice(0, 32)),
        nd.offset ? svg('text', { x: p.x + p.w / 2, y: p.y + 37, class: 'flow-offset' }, nd.offset) : null);
      if (nd.offset && onNode) {
        g.addEventListener('click', () => onNode(nd));
        g.addEventListener('keydown', ev => { if (ev.key === 'Enter') onNode(nd); });
      }
      root.appendChild(g);
    }
    return h('div', { class: 'flow-wrap' }, root);
  }

  // The diagram as text, for the Markdown report.
  function toText(flow) {
    const name = id => { const nd = flow.nodes.find(x => x.uid === id); return nd ? nd.label + (nd.offset ? ' (`' + nd.offset + '`)' : '') : '?'; };
    return flow.edges.map(e => '- ' + name(e.from) + ' → ' + name(e.to) + (e.label ? ' (' + e.label + ')' : '')).join('\n');
  }

  return { render, toText, layout };
})();
