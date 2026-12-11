// Note Atlas: a small Markdown renderer for notes. It covers what the course's chapters use:
// headings, paragraphs, **bold**, *italic*, `code`, fenced code, lists, tables, quotes, rules,
// links, images and folded <details><summary> hints. Input is escaped first, so notes can never
// inject HTML or scripts: <details> and <summary> are recognized as whole lines and rebuilt.
// render(src, { ids: true }) also gives headings GitHub-style ids, so #anchor links work.
// render(src, { quiz: true }) turns a <details> block whose summary starts "Quiz:" into an interactive
// quiz card (the Manual wires it up): "- [x]" / "- [ ]" lines are the options (one or more right),
// or "Answer: ..." lines are accepted typed answers; the rest of the block is the explanation.
'use strict';

const Markdown = (() => {
  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function inline(text) {
    // Pull code spans out first so nothing inside them is formatted.
    const codes = [];
    let s = text.replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
    s = esc(s);
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, src) => {
      if (/^[a-z][\w+.-]*:/i.test(src) || src.startsWith('//')) return alt;   // relative images only
      return '<img src="' + src + '" alt="' + alt + '">';
    });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, href) => {
      const safe = /^(https?:|#|\.{0,2}\/|[\w-]+\.md)/i.test(href) && !/^javascript:/i.test(href);
      if (!safe) return label;
      const ext = /^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
      return '<a href="' + href + '"' + ext + '>' + label + '</a>';
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    s = s.replace(/(^|[^\w])_([^_\s][^_]*)_(?=[^\w]|$)/g, '$1<em>$2</em>');
    s = s.replace(/\u0000(\d+)\u0000/g, (m, i) => '<code>' + esc(codes[+i]) + '</code>');
    return s;
  }

  function splitRow(line) {
    let l = line.trim();
    if (l.startsWith('|')) l = l.slice(1);
    if (l.endsWith('|') && !l.endsWith('\\|')) l = l.slice(0, -1);
    return l.split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
  }

  // GitHub's heading ids: lower case, punctuation dropped, spaces become hyphens, repeats get -1, -2.
  function slug(html, seen) {
    const text = html.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    const base = text.trim().toLowerCase().replace(/[^\p{L}\p{N}_\- ]/gu, '').replace(/ /g, '-');
    let id = base, n = 0;
    while (seen.has(id)) id = base + '-' + ++n;
    seen.add(id);
    return id;
  }

  const detailsOpen = /^\s*<details(?:\s+open)?>\s*(?:<summary>(.*?)<\/summary>)?\s*$/i;
  const detailsClose = /^\s*<\/details>\s*$/i;

  // A quiz card: the question, its options (or a text box) and the explanation, hidden until checked.
  function quizCard(question, body, sub) {
    const options = [], answers = [], rest = [];
    for (const l of body) {
      let m;
      if ((m = l.match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/))) options.push({ right: m[1] !== ' ', text: m[2] });
      else if ((m = l.match(/^\s*Answer:\s*(.+?)\s*$/i))) answers.push(m[1]);
      else rest.push(l);
    }
    const kind = options.length ? (options.filter(o => o.right).length > 1 ? 'multi' : 'single') : 'text';
    let html = '<div class="quiz" data-kind="' + kind + '"' + (kind === 'text' ? ' data-answers="' + esc(JSON.stringify(answers)) + '"' : '') + '>' +
      '<div class="quiz-head"><span class="quiz-tag">Quick check</span>' + (kind === 'multi' ? '<span class="quiz-hint">Choose all that apply</span>' : '') + '</div>' +
      '<div class="quiz-q">' + inline(question) + '</div>';
    if (kind === 'text') html += '<div class="quiz-text"><input type="text" class="quiz-input" spellcheck="false" aria-label="Your answer" placeholder="Your answer"></div>';
    else html += '<ul class="quiz-options">' + options.map((o, k) => '<li><button type="button" class="quiz-opt" data-i="' + k + '"' + (o.right ? ' data-right="1"' : '') + ' aria-pressed="false">' + inline(o.text) + '</button></li>').join('') + '</ul>';
    html += '<div class="quiz-actions"><button type="button" class="btn btn-small quiz-check">Check</button><span class="quiz-result" role="status"></span></div>' +
      '<div class="quiz-explain" hidden>' + sub(rest.join('\n')) + '</div></div>';
    return html;
  }

  function render(src, opts, seen) {
    opts = opts || {};
    seen = seen || new Set();
    const sub = text => render(text, opts, seen);
    const lines = String(src || '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let i = 0;
    const isBlank = l => /^\s*$/.test(l);
    const listRe = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
    while (i < lines.length) {
      const line = lines[i];
      if (isBlank(line)) { i++; continue; }
      let m;
      if ((m = line.match(/^\s*(```|~~~)\s*([\w+-]*)\s*$/))) {          // fenced code
        const fence = m[1], body = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith(fence)) body.push(lines[i++]);
        i++;
        out.push('<pre><code' + (m[2] ? ' class="lang-' + esc(m[2]) + '"' : '') + '>' + esc(body.join('\n')) + '</code></pre>');
        continue;
      }
      if ((m = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/))) {              // heading
        const n = m[1].length;
        const body = inline(m[2]);
        out.push('<h' + n + (opts.ids ? ' id="' + slug(body, seen) + '"' : '') + '>' + body + '</h' + n + '>');
        i++; continue;
      }
      if ((m = line.match(detailsOpen))) {                              // <details><summary>...</summary> ... </details>
        let depth = 1, summary = m[1];
        const body = [];
        i++;
        if (summary == null && i < lines.length && (m = lines[i].match(/^\s*<summary>(.*?)<\/summary>\s*$/i))) { summary = m[1]; i++; }
        while (i < lines.length) {
          if (detailsOpen.test(lines[i])) depth++;
          else if (detailsClose.test(lines[i]) && --depth === 0) break;
          body.push(lines[i++]);
        }
        i++;
        const q = opts.quiz && summary && summary.match(/^\s*Quiz:\s*(.+)$/i);
        if (q) { out.push(quizCard(q[1], body, sub)); continue; }
        out.push('<details><summary>' + inline(summary || 'Details') + '</summary>' + sub(body.join('\n')) + '</details>');
        continue;
      }
      if (detailsClose.test(line)) { i++; continue; }                   // a stray closing tag
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
      if (/^\s*>/.test(line)) {                                         // quote
        const body = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ''));
        out.push('<blockquote>' + sub(body.join('\n')) + '</blockquote>');
        continue;
      }
      if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(lines[i + 1])) {
        const head = splitRow(line);
        const align = splitRow(lines[i + 1]).map(c => c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : '');
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes('|') && !isBlank(lines[i])) rows.push(splitRow(lines[i++]));
        const cell = (tag, c, k) => '<' + tag + (align[k] ? ' class="align-' + align[k] + '"' : '') + '>' + inline(c || '') + '</' + tag + '>';
        out.push('<table><thead><tr>' + head.map((c, k) => cell('th', c, k)).join('') + '</tr></thead><tbody>' +
          rows.map(r => '<tr>' + head.map((x, k) => cell('td', r[k], k)).join('') + '</tr>').join('') + '</tbody></table>');
        continue;
      }
      if (listRe.test(line)) {                                          // list (nesting by indent)
        const items = [];
        while (i < lines.length && (listRe.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
          const lm = lines[i].match(listRe);
          if (lm && lm[1].length < 2) items.push({ ordered: /\d/.test(lm[2]), text: [lm[3]] });
          else items[items.length - 1].text.push(lines[i].replace(/^\s{2,4}/, ''));
          i++;
        }
        const tag = items[0].ordered ? 'ol' : 'ul';
        out.push('<' + tag + '>' + items.map(it => {
          const [first, ...rest] = it.text;
          const m2 = first.match(/^\[([ xX])\]\s+(.*)$/);
          const head = m2 ? '<input type="checkbox" disabled' + (m2[1] !== ' ' ? ' checked' : '') + '> ' + inline(m2[2]) : inline(first);
          return '<li>' + head + (rest.length ? sub(rest.join('\n')) : '') + '</li>';
        }).join('') + '</' + tag + '>');
        continue;
      }
      const para = [];                                                  // paragraph
      while (i < lines.length && !isBlank(lines[i]) && !/^(#{1,6}\s|\s*(```|~~~)|\s*>|\s*<\/?details)/i.test(lines[i]) && !(para.length && listRe.test(lines[i]))) {
        para.push(lines[i++].trim());
      }
      out.push('<p>' + para.map(inline).join('<br>') + '</p>');
    }
    return out.join('\n');
  }

  // Escapes a value for a Markdown table cell.
  function cell(v) {
    return String(v == null ? '' : v).replace(/\r?\n/g, ' ').replace(/\|/g, '\\|');
  }

  return { render, inline, esc, cell };
})();
