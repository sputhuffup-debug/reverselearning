// Note Atlas: the Manual. Shows the course (docs/ and the lab files) as a book, read through the
// server's read-only /api/course endpoint:
//   #/manual                          the chapter index (docs/chapters/README.md)
//   #/manual/<path>[#heading]         a page, a lab source file or a folder
//   #/manual?q=<words>                search across the course's Markdown
// The table of contents comes from the chapter index, so a new chapter appears once it is listed
// there. Links between pages stay in the Manual; links to other repo files open on GitHub.
'use strict';

const Manual = (() => {
  const INDEX = 'docs/chapters/README.md';
  const REPO = 'https://github.com/sputhuffup-debug/reverselearning/blob/main/';
  const cache = new Map();
  let info = null, toc = null, tocNav = null, tocPath = null;

  async function fetchCourse(path) {
    if (cache.has(path)) return cache.get(path);
    let res;
    try { res = await fetch('/api/course/' + path.split('/').map(encodeURIComponent).join('/')); } catch (e) { setOffline(true); throw new Error('The Atlas server is not running. Start Atlas.cmd again.'); }
    setOffline(false);
    const type = res.headers.get('Content-Type') || '';
    const body = type.startsWith('application/json') ? await res.json() : await res.text();
    if (!res.ok) { const err = new Error(body && body.error ? body.error : res.statusText); err.status = res.status; throw err; }
    const out = { type, body };
    cache.set(path, out);
    return out;
  }
  async function loadInfo() {
    if (!info) { try { info = await api('GET', 'course'); } catch (e) { info = { found: false, error: e.message }; } }
    return info;
  }

  // --- paths ---------------------------------------------------------------------------
  const dirOf = p => p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '';
  function resolve(base, href) {
    const out = [];
    for (const seg of (dirOf(base) + href).split('/')) {
      if (seg === '..') out.pop();
      else if (seg !== '.' && seg !== '') out.push(seg);
    }
    return out.join('/') + (href.endsWith('/') && out.length ? '/' : '');
  }
  const inCourse = p => /^(docs|lab)(\/|$)/.test(p) || p === 'atlas/README.md';
  const toRoute = (path, anchor) => '#/manual/' + path.replace(/\/$/, '') + (anchor ? '#' + anchor : '');
  const isSpoiler = p => p.startsWith('lab/solutions/');
  const chapterNo = p => { const m = p.match(/^docs\/chapters\/(\d\d)-/); return m ? +m[1] : null; };

  // --- the table of contents, from the chapter index ----------------------------------
  async function loadToc() {
    if (toc) return toc;
    const md = (await fetchCourse(INDEX)).body;
    const groups = [];
    let cur = { title: 'Start here', items: [{ title: 'Course overview', path: INDEX }, { title: 'How to study', path: 'docs/how-to-study.md' }] };
    groups.push(cur);
    for (const line of md.split(/\r?\n/)) {
      const hm = line.match(/^##\s+(.*)$/);
      if (hm) { cur = { title: hm[1], items: [] }; groups.push(cur); continue; }
      // One entry per page: the first link on each line of a section (the intro's links are skipped).
      const lm = groups.length > 1 && line.match(/\[([^\]]+)\]\(([^)#\s]+\.md)(#[^)]*)?\)/);
      if (lm && !/^https?:/.test(lm[2])) {
        const path = resolve(INDEX, lm[2]);
        if (!groups.some(g => g.items.some(x => x.path === path))) cur.items.push({ title: lm[1], path });
      }
    }
    toc = groups.filter(g => g.items.length);
    return toc;
  }
  const chapters = () => (toc || []).flatMap(g => g.items).filter(x => chapterNo(x.path) != null);

  // --- rendering -----------------------------------------------------------------------
  // Points the rendered page's links and images at the Manual, the course files or GitHub.
  function fixLinks(root, path) {
    root.querySelectorAll('a[href]').forEach(a => {
      const href = a.getAttribute('href');
      if (/^https?:/i.test(href) || href.startsWith('#/')) return;
      if (href.startsWith('#')) { a.setAttribute('href', toRoute(path, href.slice(1))); return; }
      const [file, anchor] = href.split('#');
      const target = resolve(path, file);
      if (inCourse(target)) a.setAttribute('href', toRoute(target, anchor));
      else { a.setAttribute('href', REPO + target + (anchor ? '#' + anchor : '')); a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener noreferrer'); }
    });
    root.querySelectorAll('img[src]').forEach(img => {
      const src = resolve(path, img.getAttribute('src'));
      img.addEventListener('error', () => img.replaceWith(h('span', { class: 'manual-noimg' }, '[Picture not in the kit yet: ' + (img.getAttribute('alt') || src) + ']')));
      img.setAttribute('src', '/api/course/' + src);
      img.setAttribute('loading', 'lazy');
    });
  }

  function renderToc(nav, path) {
    tocNav = nav; tocPath = path;
    const cur = (toc || []).flatMap(g => g.items).find(x => x.path === path);
    nav.replaceChildren(h('a', { class: 'manual-toc-search', href: '#/manual?q=' }, 'Search the course'),
      ...(toc || []).map(g => h('div', { class: 'manual-toc-group' }, h('div', { class: 'manual-toc-head' }, g.title),
        g.items.map(it => {
          const sc = quizScore(it.path);
          const badge = sc.total ? h('span', { class: 'manual-toc-quiz' + (sc.right === sc.total ? ' done' : ''), title: 'Quick checks right: ' + sc.right + ' of ' + sc.total }, sc.right === sc.total ? '✓' : sc.right + '/' + sc.total) : null;
          return h('a', { href: toRoute(it.path), class: 'manual-toc-item' + (it === cur ? ' active' : '') + (chapterNo(it.path) > reached() ? ' later' : '') }, it.title, badge);
        }))));
  }

  function pager(path) {
    const list = chapters();
    const k = list.findIndex(x => x.path === path);
    if (k < 0) return null;
    const prev = list[k - 1], next = list[k + 1];
    return h('nav', { class: 'manual-pager' },
      prev ? h('a', { href: toRoute(prev.path), class: 'manual-prev' }, h('span', { class: 'hint' }, 'Previous'), h('br'), prev.title) : h('span'),
      next ? h('a', { href: toRoute(next.path), class: 'manual-next' }, h('span', { class: 'hint' }, 'Next'), h('br'), next.title) : h('span'));
  }

  function crumbs(path) {
    const segs = path.split('/');
    return h('div', { class: 'manual-crumbs hint' }, segs.map((s, i) => {
      const p = segs.slice(0, i + 1).join('/');
      const last = i === segs.length - 1;
      return [i ? ' / ' : '', last ? h('span', {}, s) : h('a', { href: toRoute(p) }, s)];
    }));
  }

  // On a chapter page: offer to move "Chapter reached" up to this chapter.
  function reachedNote(path) {
    const n = chapterNo(path);
    if (n == null || n < 1 || n > COURSE_CHAPTERS || n <= reached()) return null;
    const note = h('div', { class: 'manual-note' }, 'Your notes and tools show Chapters 1 to ' + reached() + '. ',
      h('button', { class: 'btn btn-small', type: 'button', onclick: () => { Settings.set('chapter', n); note.replaceChildren('Chapter reached is now ' + n + '. The notes and tools for it are on.'); } }, 'I\'ve reached Chapter ' + n));
    return note;
  }

  // --- quick checks: the interactive quizzes in the chapters ---------------------------
  // Results are kept per browser (Settings), by page and question, so a chapter shows your score
  // when you come back to it, and the table of contents shows each chapter's progress.
  // Keyed by page and question text, so adding a question doesn't move the others' results.
  const qKey = (path, q) => path + '#' + q.slice(0, 60);
  function quizStore() {
    const all = Settings.get('quiz', {});
    let moved = false;
    for (const k of Object.keys(all)) {   // older keys carried the question's position: path#3:text
      const m = k.match(/^(.*?)#\d+:(.*)$/);
      if (m) { const nk = m[1] + '#' + m[2]; if (all[nk] !== 1) all[nk] = all[k]; delete all[k]; moved = true; }
    }
    if (moved) Settings.set('quiz', all);
    return all;
  }
  function quizScore(path) {
    const all = quizStore(), keys = Object.keys(all).filter(k => k.startsWith(path + '#'));
    const total = (Settings.get('quizCount', {})[path]) || 0;
    return { right: Math.min(total, keys.filter(k => all[k] === 1).length), total };
  }
  function normal(t) { return String(t).trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!]$/, '').replace(/^["'`]|["'`]$/g, ''); }
  function sameAnswer(typed, accepted) {
    const a = normal(typed), b = normal(accepted);
    if (a === b) return true;
    const x = Num.parse(typed, false), y = Num.parse(accepted, false);   // 28, 0x1c and 1ch are one number
    return x != null && y != null && /^[-+]?(0x[0-9a-f]+|0b[01]+|[0-9a-f]+h|\d+)$/i.test(a) && x === y;
  }
  // Wires one quiz card: picking options, Check, the result and the explanation.
  // onResult(ok) runs after each check. With again: false (the Review page), the button is
  // hidden after a check instead of turning into "Try again".
  function resetCard(card) {
    card.classList.remove('is-right', 'is-wrong', 'checked');
    card.querySelectorAll('.quiz-opt').forEach(b => { b.classList.remove('picked', 'right', 'wrong', 'missed'); b.setAttribute('aria-pressed', 'false'); b.disabled = false; });
    const inp = card.querySelector('.quiz-input'); if (inp) { inp.value = ''; inp.disabled = false; }
    card.querySelector('.quiz-explain').hidden = true;
    card.querySelector('.quiz-result').textContent = '';
    const check = card.querySelector('.quiz-check'); check.textContent = 'Check'; check.hidden = false;
  }
  function wireCard(card, onResult, again) {
    const kind = card.dataset.kind;
    const opts = [...card.querySelectorAll('.quiz-opt')], input = card.querySelector('.quiz-input');
    const check = card.querySelector('.quiz-check'), result = card.querySelector('.quiz-result');
    opts.forEach(b => b.addEventListener('click', () => {
      if (card.classList.contains('checked')) return;
      if (kind === 'single') opts.forEach(o => { if (o !== b) { o.classList.remove('picked'); o.setAttribute('aria-pressed', 'false'); } });
      b.classList.toggle('picked'); b.setAttribute('aria-pressed', String(b.classList.contains('picked')));
    }));
    if (input) input.addEventListener('keydown', e => { if (e.key === 'Enter') check.click(); });
    check.addEventListener('click', () => {
      if (card.classList.contains('checked')) { resetCard(card); (input || opts[0]).focus(); return; }
      let ok;
      if (kind === 'text') {
        if (!input.value.trim()) { result.textContent = 'Type an answer first.'; return; }
        ok = JSON.parse(card.dataset.answers || '[]').some(a => sameAnswer(input.value, a));
        input.disabled = true;
      } else {
        const picked = opts.filter(o => o.classList.contains('picked'));
        if (!picked.length) { result.textContent = 'Pick an answer first.'; return; }
        ok = opts.every(o => o.classList.contains('picked') === !!o.dataset.right);
        opts.forEach(o => {
          o.disabled = true;
          if (o.dataset.right) o.classList.add(o.classList.contains('picked') ? 'right' : 'missed');
          else if (o.classList.contains('picked')) o.classList.add('wrong');
        });
      }
      card.classList.add('checked', ok ? 'is-right' : 'is-wrong');
      const tail = again === false ? 'Read why below.' : 'Read why below, then try again.';
      result.textContent = ok ? 'Right.' : (kind === 'text' ? 'Not quite. ' + tail : 'Not quite: the right answer is marked. ' + tail);
      card.querySelector('.quiz-explain').hidden = false;
      if (again === false) check.hidden = true; else check.textContent = 'Try again';
      if (onResult) onResult(ok);
    });
  }
  function wireQuizzes(body, path) {
    const cards = [...body.querySelectorAll('.quiz')];
    if (!cards.length) return null;
    const counts = Settings.get('quizCount', {}); counts[path] = cards.length; Settings.set('quizCount', counts);
    const score = h('div', { class: 'manual-quizscore' });
    const drawScore = () => {
      const s = quizScore(path);
      score.replaceChildren(h('span', {}, 'Quick checks in this chapter: ' + s.right + ' of ' + s.total + ' right'), s.right ? h('button', { type: 'button', class: 'btn-link small', onclick: () => {
        const all = quizStore(); for (const k of Object.keys(all)) if (k.startsWith(path + '#')) delete all[k]; Settings.set('quiz', all);
        cards.forEach(c => resetCard(c)); drawScore(); if (tocNav) renderToc(tocNav, tocPath);
      } }, 'Reset') : null);
    };
    cards.forEach(card => {
      const q = card.querySelector('.quiz-q').textContent, key = qKey(path, q);
      wireCard(card, ok => {
        const all = quizStore(); if (all[key] !== 1) all[key] = ok ? 1 : 0; Settings.set('quiz', all);
        Review.seen(path, q);   // it comes back on the Review page tomorrow
        drawScore();
        if (tocNav) renderToc(tocNav, tocPath);
      });
    });
    drawScore();
    return score;
  }

  async function page(path, anchor, article) {
    const file = await fetchCourse(path);
    const parts = [crumbs(path)];
    if (isSpoiler(path)) parts.push(h('div', { class: 'manual-spoiler' }, h('strong', {}, 'Spoilers. '), 'This is from lab/solutions: answers and walkthroughs. Try the exercise first.'));
    let body, quizScore_ = null;
    if (file.body && file.body.dir) {
      body = h('div', {}, h('h1', {}, path.split('/').pop() + '/'),
        h('ul', {}, file.body.entries.map(e => h('li', {}, h('a', { href: toRoute(path.replace(/\/$/, '') + '/' + e.name) }, e.name + (e.dir ? '/' : ''))))));
    } else if (/\.md$/i.test(path)) {
      body = h('div', { html: Markdown.render(file.body, { ids: true, quiz: true }) });
      fixLinks(body, path);
      quizScore_ = wireQuizzes(body, path);
    } else if (/\.(svg|png)$/i.test(path)) {
      body = h('div', {}, h('h1', {}, path.split('/').pop()), h('img', { src: '/api/course/' + path, alt: path }));
    } else {
      const lang = (path.match(/\.(\w+)$/) || [])[1] || '';
      body = h('div', {}, h('h1', {}, h('code', {}, path.split('/').pop())),
        h('p', { class: 'hint' }, 'Read-only. To build or change it, open the file in the lab folder (Devkit.cmd opens a shell there).'),
        h('pre', {}, h('code', { class: lang ? 'lang-' + lang : null }, file.body)));
    }
    parts.push(reachedNote(path), body, quizScore_, pager(path));
    article.replaceChildren(...parts.filter(Boolean));
    Settings.set('manualLast', path);
    if (anchor) {
      const el = document.getElementById(anchor);
      if (el) { el.scrollIntoView(); const d = el.closest('details'); if (d) d.open = true; return; }
    }
    window.scrollTo(0, 0);
  }

  // --- search --------------------------------------------------------------------------
  async function search(q, article) {
    const input = h('input', { type: 'search', value: q, placeholder: 'Search the chapters and references, such as "jump table" or "XREF"', 'aria-label': 'Search the course', class: 'search-big' });
    const results = h('div', {});
    article.replaceChildren(h('h1', {}, 'Search the course'), input, results);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') location.hash = '#/manual?q=' + encodeURIComponent(input.value); });
    input.focus();
    const needle = q.trim().toLowerCase();
    if (!needle) { results.replaceChildren(h('p', { class: 'muted' }, 'Searches every chapter, the glossary and the references. Lab solutions are left out.')); return; }
    const files = ((await loadInfo()).files || []).filter(f => !f.startsWith('docs/templates/'));
    results.replaceChildren(h('p', { class: 'muted' }, 'Searching ' + files.length + ' pages…'));
    const hits = [];
    for (const f of files) {
      let text;
      try { text = (await fetchCourse(f)).body; } catch (e) { continue; }
      if (typeof text !== 'string') continue;
      const seen = new Set();
      let heading = null, anchor = null, title = f, count = 0;
      const found = [];
      let fence = false;
      for (const line of text.split(/\r?\n/)) {
        if (/^\s*(```|~~~)/.test(line)) fence = !fence;
        const hm = !fence && line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
        if (hm) {
          // Same ids as the rendered page, so a hit opens at its section.
          const tmp = Markdown.render(line, { ids: true }, seen);
          anchor = (tmp.match(/id="([^"]*)"/) || [])[1];
          heading = hm[2].replace(/[`*]/g, '');
          if (hm[1].length === 1) title = heading;
        }
        if (line.toLowerCase().includes(needle)) {
          count++;
          if (found.length < 3) found.push({ heading, anchor, line: line.replace(/^[#>\s|*-]+/, '').trim() });
        }
      }
      if (count) hits.push({ f, title, count, found });
    }
    hits.sort((a, b) => b.count - a.count);
    const snip = s => { const i = s.toLowerCase().indexOf(needle); const a = Math.max(0, i - 60); return (a ? '…' : '') + s.slice(a, i + needle.length + 80) + (s.length > i + needle.length + 80 ? '…' : ''); };
    results.replaceChildren(h('p', { class: 'muted' }, hits.length ? hits.reduce((n, x) => n + x.count, 0) + ' matches in ' + hits.length + ' pages' : 'No matches.'),
      ...hits.map(x => h('div', { class: 'manual-hit' }, h('h3', {}, h('a', { href: toRoute(x.f) }, x.title), ' ', h('span', { class: 'hint' }, x.count + (x.count === 1 ? ' match' : ' matches'))),
        h('ul', {}, x.found.map(m => h('li', {}, m.heading ? [h('a', { href: toRoute(x.f, m.anchor) }, m.heading), ': '] : null, h('span', { class: 'muted' }, snip(m.line))))))));
  }

  // --- the view ------------------------------------------------------------------------
  async function view(rest) {
    // rest is what follows "#/manual": "", "/<path>[#anchor]" or "?q=..."
    const article = h('article', { class: 'markdown-body manual-page' });
    const nav = h('nav', { class: 'manual-toc', 'aria-label': 'Course contents' });
    main().replaceChildren(h('div', { class: 'manual' }, nav, article));
    const ci = await loadInfo();
    if (!ci.found) {
      article.replaceChildren(h('h1', {}, 'Manual'), h('p', {}, 'The course files aren\'t here, so the Manual can\'t show them. ' +
        'Run the build script again (it copies docs\\ and lab\\ into atlas\\course), or start the Atlas from the repo.'),
        h('p', {}, 'You can also read the course on ', h('a', { href: REPO + INDEX, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub'), '.'));
      return;
    }
    try { await loadToc(); } catch (e) { toc = []; }
    if (rest.startsWith('?q=')) { renderToc(nav, null); return search(decodeURIComponent(rest.slice(3)), article); }
    let path = decodeURI(rest.replace(/^\//, '')), anchor = null;
    if (path.includes('#')) { anchor = path.slice(path.indexOf('#') + 1); path = path.slice(0, path.indexOf('#')); }
    if (!path) path = INDEX;
    renderToc(nav, path);
    try { await page(path, anchor, article); renderToc(nav, path); } catch (e) {
      article.replaceChildren(crumbs(path), h('h1', {}, 'Not found'), h('p', {}, path + ': ' + e.message), h('p', {}, h('a', { href: '#/manual' }, 'Back to the chapters')));
    }
    const active = nav.querySelector('.active');
    if (active && active.scrollIntoView) active.scrollIntoView({ block: 'nearest' });
  }

  return { view, resolve, cache, fetchCourse, loadInfo, loadToc, chapters, chapterNo, toRoute, fixLinks, wireCard, qKey, quizStore };
})();
