// Note Atlas: Review, spaced retrieval practice over the course's quick checks.
//   #/review
// A quick check you answer in the Manual comes back here the next day. Each time you get it right
// it waits longer (1, 3, 7, 16, then 35 days); a miss brings it back the next day. A session mixes
// questions from different chapters, because telling topics apart is part of what you practise.
// The schedule is kept per browser (Settings 'review'), like the quick-check scores.
'use strict';

const Review = (() => {
  const DAYS = [0, 1, 3, 7, 16, 35];   // wait after reaching box 1..5
  const SESSION = 20;                  // most questions in one session; the rest stay due
  const keyOf = (path, q) => path + '|' + q;
  const store = () => Settings.get('review', {});
  const save = s => Settings.set('review', s);
  const day = (offset) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + (offset || 0)); return d.toISOString().slice(0, 10); };
  const niceDay = iso => { const t = day(), m = day(1); return iso <= t ? 'today' : iso === m ? 'tomorrow' : new Date(iso + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); };

  // Called by the Manual after any quick check: a question seen for the first time is due tomorrow.
  function seen(path, q) {
    const s = store(), k = keyOf(path, q);
    if (!s[k]) { s[k] = { box: 1, due: day(1) }; save(s); }
    updateBadge();
  }
  function dueCount() { const t = day(); return Object.values(store()).filter(e => e.due <= t).length; }
  function updateBadge() {
    const b = document.getElementById('review-due');
    if (!b) return;
    const n = dueCount();
    b.textContent = n ? String(n) : '';
    b.hidden = !n;
  }

  // Every quick check in the chapters, rendered as cards: [{ key, path, q, title, card }].
  async function loadCards() {
    await Manual.loadToc();
    const out = [];
    for (const ch of Manual.chapters()) {
      let md;
      try { md = (await Manual.fetchCourse(ch.path)).body; } catch (e) { continue; }
      if (typeof md !== 'string' || !md.includes('Quiz:')) continue;
      // Only the quiz blocks: rendering the whole chapter here would also load its pictures.
      const blocks = md.replace(/\r\n/g, '\n').match(/^<details><summary>Quiz:[\s\S]*?^<\/details>[ \t]*$/gm) || [];
      const div = h('div', { html: Markdown.render(blocks.join('\n\n'), { quiz: true }) });
      [...div.querySelectorAll('.quiz')].forEach(card => {
        const q = card.querySelector('.quiz-q').textContent;
        out.push({ key: keyOf(ch.path, q), path: ch.path, q, title: ch.title, card });
      });
    }
    return out;
  }

  // Quick checks answered in the Manual before Review existed join the schedule, due today.
  function adoptAnswered(cards) {
    const s = store(), answered = Manual.quizStore();
    let changed = false;
    for (const c of cards) if (!s[c.key] && answered[Manual.qKey(c.path, c.q)] != null) { s[c.key] = { box: 1, due: day() }; changed = true; }
    if (changed) save(s);
  }

  // Shuffle, then spread the chapters out so two questions from one chapter rarely follow each other.
  function interleave(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    for (let i = 1; i < a.length; i++) {
      if (a[i].path !== a[i - 1].path) continue;
      const j = a.findIndex((x, n) => n > i && x.path !== a[i - 1].path);
      if (j > 0) [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function summary(cards) {
    const s = store(), t = day();
    const known = cards.filter(c => s[c.key]);
    const due = known.filter(c => s[c.key].due <= t);
    const later = known.filter(c => s[c.key].due > t).map(c => s[c.key].due).sort();
    const next = later.length ? later[0] : null;
    return { total: cards.length, known: known.length, due, next, nextCount: next ? later.filter(d => d === next).length : 0,
      learned: known.filter(c => s[c.key].box >= 4).length };
  }

  // One session: a card at a time. practice = true changes no schedule (the "practise anyway" run).
  function session(article, queue, practice, done) {
    const firstTry = new Map();
    let i = 0;
    const show = () => {
      if (i >= queue.length) return done(firstTry);
      const c = queue[i];
      const card = c.card.cloneNode(true);
      Manual.fixLinks(card, c.path);
      const source = h('p', { class: 'review-source hint', hidden: true }, 'From ', h('a', { href: Manual.toRoute(c.path) }, c.title));
      const next = h('button', { type: 'button', class: 'btn', hidden: true, onclick: () => { i++; show(); } }, i + 1 < queue.length ? 'Next question' : 'Finish');
      Manual.wireCard(card, ok => {
        source.hidden = false; next.hidden = false; next.focus();
        if (firstTry.has(c.key)) return;
        firstTry.set(c.key, ok);
        if (!ok) { queue.push(c); next.textContent = 'Next question'; }   // ask it again at the end of this session
        if (practice) return;
        const s = store(), e = s[c.key] || { box: 1 };
        e.box = ok ? Math.min(5, e.box + 1) : 1;
        e.due = day(DAYS[e.box]);
        s[c.key] = e; save(s); updateBadge();
      }, false);
      article.replaceChildren(h('h1', {}, practice ? 'Practice' : 'Review'),
        h('p', { class: 'hint' }, 'Question ' + (i + 1) + ' of ' + queue.length + (firstTry.has(c.key) ? ' (again)' : '')),
        card, source, h('div', { class: 'review-next' }, next));
      const first = card.querySelector('.quiz-input, .quiz-opt');
      if (first) first.focus();
    };
    show();
  }

  async function view() {
    const article = h('article', { class: 'markdown-body review-page' });
    main().replaceChildren(article);
    article.replaceChildren(h('h1', {}, 'Review'), h('p', { class: 'muted' }, 'Gathering the quick checks…'));
    const ci = await Manual.loadInfo();
    if (!ci.found) {
      article.replaceChildren(h('h1', {}, 'Review'), h('p', {}, 'The course files aren\'t here, so there are no quick checks to review. Run the build script again, or start the Atlas from the repo.'));
      return;
    }
    const cards = await loadCards();
    adoptAnswered(cards);
    const home = () => {
      const sm = summary(cards);
      const intro = h('p', {}, 'Questions you have answered in the Manual come back here: the next day, then after 3, 7, 16 and 35 days while you keep getting them right. ',
        'A miss starts the question over. Recalling something just as you are about to forget it is what makes it last, so a few minutes here beats rereading a chapter. ',
        h('a', { href: Manual.toRoute('docs/how-to-study.md') }, 'Why this works'), '.');
      const stats = h('p', { class: 'review-stats' },
        h('strong', {}, sm.due.length + (sm.due.length === 1 ? ' question' : ' questions') + ' due'), ' · ',
        sm.known + ' of ' + sm.total + ' quick checks in your review · ' + sm.learned + ' well learned (a week or more between reviews)');
      const parts = [h('h1', {}, 'Review'), intro, stats];
      if (sm.due.length) {
        const n = Math.min(SESSION, sm.due.length);
        parts.push(h('button', { type: 'button', class: 'btn btn-primary', onclick: () => run(interleave(sm.due).slice(0, n), false) },
          'Start: ' + n + (n === 1 ? ' question' : ' questions')));
        if (sm.due.length > n) parts.push(h('p', { class: 'hint' }, 'The other ' + (sm.due.length - n) + ' stay due for your next session.'));
      } else if (sm.known) {
        parts.push(h('p', {}, 'Nothing is due. Next: ' + sm.nextCount + (sm.nextCount === 1 ? ' question ' : ' questions ') + niceDay(sm.next) + '.'),
          h('button', { type: 'button', class: 'btn', onclick: () => run(interleave(cards.filter(c => store()[c.key])).slice(0, 10), true) }, 'Practise anyway (doesn\'t change the schedule)'));
      } else {
        parts.push(h('p', {}, 'Nothing to review yet. Answer the quick checks as you read a chapter in the ', h('a', { href: '#/manual' }, 'Manual'), ', and they will start coming back here tomorrow.'));
      }
      if (sm.known) parts.push(h('p', { class: 'hint review-reset' }, 'Kept in this browser. ',
        h('button', { type: 'button', class: 'btn-link small', onclick: () => {
          if (!confirm('Forget the review schedule for every question? Your quick-check scores in the Manual stay.')) return;
          save({}); updateBadge(); home();
        } }, 'Forget the schedule')));
      article.replaceChildren(...parts);
    };
    const run = (queue, practice) => session(article, queue, practice, firstTry => {
      const right = [...firstTry.values()].filter(Boolean).length;
      const sm = summary(cards);
      article.replaceChildren(h('h1', {}, practice ? 'Practice done' : 'Review done'),
        h('p', {}, right + ' of ' + firstTry.size + ' right the first time.' + (right < firstTry.size && !practice ? ' The ones you missed come back tomorrow.' : '')),
        sm.next && !sm.due.length ? h('p', {}, 'Next review: ' + sm.nextCount + (sm.nextCount === 1 ? ' question ' : ' questions ') + niceDay(sm.next) + '.') : null,
        h('button', { type: 'button', class: 'btn', onclick: home }, 'Back to Review'));
    });
    home();
  }

  return { view, seen, updateBadge, dueCount };
})();
