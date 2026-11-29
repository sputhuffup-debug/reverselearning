// Note Atlas: a small Markdown renderer for notes. It covers what the course's chapters use:
// headings, paragraphs, **bold**, *italic*, `code`, fenced code, lists, tables, quotes, rules and
// links. Input is escaped first, so notes can never inject HTML or scripts.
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

  function render(src) {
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
        out.push('<h' + n + '>' + inline(m[2]) + '</h' + n + '>');
        i++; continue;
      }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
      if (/^\s*>/.test(line)) {                                         // quote
        const body = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ''));
        out.push('<blockquote>' + render(body.join('\n')) + '</blockquote>');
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
          return '<li>' + head + (rest.length ? render(rest.join('\n')) : '') + '</li>';
        }).join('') + '</' + tag + '>');
        continue;
      }
      const para = [];                                                  // paragraph
      while (i < lines.length && !isBlank(lines[i]) && !/^(#{1,6}\s|\s*(```|~~~)|\s*>)/.test(lines[i]) && !(para.length && listRe.test(lines[i]))) {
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
