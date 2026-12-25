/* =====================================================================
   ORGO-GO! – STUDY: does the app help? (Dec 2026)
   - Check-up: a 10-question test, up to 5 times: the first one 7 days (or 20
     rounds) after starting, then every 7 days (or 20 rounds) again.
     Five matched forms (A–E) with the same kinds of questions in the same
     order; each player gets them in a rotated order (e.g. CDEAB), so every
     form is used as the first check-up equally often.
     The compounds in the check-up never appear on a game card, so a better
     score means better chemistry, not a remembered card.
   - Gameplay answers (? blocks, Quiz me, Draw It!, Orgo-Snap!) are counted
     right / wrong per source, per class of compound and per week.
   - Everything is sent ANONYMOUSLY to Firestore study/{uid} using a separate
     Firebase app with anonymous sign-in (no name, no email; the class code
     like H16 is kept so results can be grouped by class).
   - Results page for the accounts in ADMINS (also enforced by firestore.rules),
     with a CSV download. Students get a "My progress" page.
   Exposes window.OrgoStudy; ui.js passes it the helpers it needs (init()).
   ===================================================================== */
(function (root) {
  'use strict';
  var D = root.CHEM_DATA, BY = {};
  D.SERIES.forEach(function (s) { BY[s.id] = s; });

  /* >>> The Google accounts that may open the research results. Keep this list the same as in firestore.rules. <<< */
  var ADMINS = ['bcxy1221@gmail.com'];
  var GAP_DAYS = 7, GAP_ROUNDS = 20, MAX_CHECKS = 5, DAY = 864e5;   // check-up 1 opens 7 days (or 20 rounds) after starting, each next one 7 days (or 20 rounds) after the one before; 5 in total

  /* ---------- the two check-up forms (fixed, so every student gets exactly the same test) ----------
     k: cmp = which class is this compound · fg2c = which class has this functional group · c2fg = functional group of a class
        gf2c = which class has this general formula · c2gf = general formula of a class
     s: the right answer (a class id) · opts: the 4 choices in the order shown · show: the compound (cmp only) */
  var FORMS = {
    A: [
      { k: 'cmp', s: 'ester', show: 'CH_3CH_2COOCH_3', opts: ['carboxylic', 'ester', 'ketone', 'ether'] },
      { k: 'cmp', s: 'amine', show: 'CH_3CH_2CH_2NH_2', opts: ['amide', 'nitrile', 'alkane', 'amine'] },
      { k: 'cmp', s: 'aldehyde', show: 'CH_3CH_2CH_2CHO', opts: ['aldehyde', 'ketone', 'alcohol', 'carboxylic'] },
      { k: 'cmp', s: 'haloalkane', show: 'CH_3CH_2CH_2Br', opts: ['alkane', 'acylchloride', 'haloalkane', 'alkene'] },
      { k: 'fg2c', s: 'carboxylic', opts: ['ester', 'aldehyde', 'alcohol', 'carboxylic'] },
      { k: 'fg2c', s: 'alkyne', opts: ['alkene', 'alkyne', 'nitrile', 'alkane'] },
      { k: 'c2fg', s: 'alcohol', opts: ['ether', 'carboxylic', 'alcohol', 'aldehyde'] },
      { k: 'c2fg', s: 'amide', opts: ['amide', 'amine', 'ester', 'ketone'] },
      { k: 'gf2c', s: 'alkene', opts: ['alkane', 'alkyne', 'ketone', 'alkene'] },
      { k: 'c2gf', s: 'carboxylic', opts: ['ester', 'carboxylic', 'aldehyde', 'alcohol'] }
    ],
    B: [
      { k: 'cmp', s: 'amide', show: 'CH_3CH_2CH_2CONH_2', opts: ['amine', 'amide', 'ketone', 'carboxylic'] },
      { k: 'cmp', s: 'ether', show: 'CH_3CH_2OCH_2CH_3', opts: ['alcohol', 'ester', 'ketone', 'ether'] },
      { k: 'cmp', s: 'ketone', show: 'CH_3COCH_2CH_3', opts: ['ketone', 'aldehyde', 'ether', 'ester'] },
      { k: 'cmp', s: 'nitrile', show: 'CH_3CH_2CH_2CN', opts: ['amine', 'amide', 'nitrile', 'alkyne'] },
      { k: 'fg2c', s: 'acylchloride', opts: ['haloalkane', 'ketone', 'amide', 'acylchloride'] },
      { k: 'fg2c', s: 'alkene', opts: ['alkene', 'alkyne', 'ketone', 'alkane'] },
      { k: 'c2fg', s: 'nitrile', opts: ['amine', 'nitrile', 'alkyne', 'amide'] },
      { k: 'c2fg', s: 'aldehyde', opts: ['ketone', 'carboxylic', 'aldehyde', 'alcohol'] },
      { k: 'gf2c', s: 'alkane', opts: ['alkane', 'alkene', 'ether', 'alkyne'] },
      { k: 'c2gf', s: 'alcohol', opts: ['ether', 'carboxylic', 'aldehyde', 'alcohol'] }
    ],
    C: [
      { k: 'cmp', s: 'alcohol', show: 'CH_3CH_2CH_2CH_2OH', opts: ['ether', 'alcohol', 'aldehyde', 'alkane'] },
      { k: 'cmp', s: 'carboxylic', show: 'CH_3CH_2CH_2COOH', opts: ['ester', 'aldehyde', 'carboxylic', 'alcohol'] },
      { k: 'cmp', s: 'alkene', show: 'CH_3CH_2CH=CH_2', opts: ['alkane', 'alkyne', 'arene', 'alkene'] },
      { k: 'cmp', s: 'acylchloride', show: 'CH_3CH_2CH_2COCl', opts: ['acylchloride', 'haloalkane', 'ketone', 'carboxylic'] },
      { k: 'fg2c', s: 'ester', opts: ['carboxylic', 'ketone', 'ester', 'ether'] },
      { k: 'fg2c', s: 'amine', opts: ['amide', 'amine', 'nitrile', 'ether'] },
      { k: 'c2fg', s: 'ketone', opts: ['ketone', 'aldehyde', 'ester', 'ether'] },
      { k: 'c2fg', s: 'haloalkane', opts: ['acylchloride', 'haloalkane', 'alkane', 'alkene'] },
      { k: 'gf2c', s: 'alkyne', opts: ['alkene', 'alkane', 'alkyne', 'arene'] },
      { k: 'c2gf', s: 'amine', opts: ['amide', 'amine', 'nitrile', 'alcohol'] }
    ],
    D: [
      { k: 'cmp', s: 'alkyne', show: 'CH_3CH_2C≡CH', opts: ['alkene', 'alkyne', 'alkane', 'nitrile'] },
      { k: 'cmp', s: 'anhydride', show: '(CH_3CH_2CH_2CO)_2O', opts: ['ester', 'carboxylic', 'ketone', 'anhydride'] },
      { k: 'cmp', s: 'phenol', show: 'CH_3CH_2CH_2C_6H_4OH', opts: ['phenol', 'alcohol', 'arene', 'ether'] },
      { k: 'cmp', s: 'alkane', show: 'CH_3CH_2CH_2CH_3', opts: ['alkene', 'alkane', 'alkyne', 'arene'] },
      { k: 'fg2c', s: 'amide', opts: ['amine', 'amide', 'acylchloride', 'ester'] },
      { k: 'fg2c', s: 'ketone', opts: ['aldehyde', 'alkene', 'carboxylic', 'ketone'] },
      { k: 'c2fg', s: 'ester', opts: ['carboxylic', 'ether', 'ester', 'ketone'] },
      { k: 'c2fg', s: 'alkene', opts: ['alkene', 'alkyne', 'alkane', 'arene'] },
      { k: 'gf2c', s: 'haloalkane', opts: ['alcohol', 'haloalkane', 'amine', 'ether'] },
      { k: 'c2gf', s: 'ketone', opts: ['aldehyde', 'ether', 'ketone', 'ester'] }
    ],
    E: [
      { k: 'cmp', s: 'arene', show: 'CH_3CH_2CH_2C_6H_5', opts: ['alkene', 'phenol', 'arene', 'alkane'] },
      { k: 'cmp', s: 'ester', show: 'CH_3COOCH_3', opts: ['ester', 'ether', 'carboxylic', 'ketone'] },
      { k: 'cmp', s: 'haloalkane', show: 'CH_3CHClCH_3', opts: ['acylchloride', 'alkane', 'haloalkane', 'alkene'] },
      { k: 'cmp', s: 'ether', show: 'CH_3CH_2CH_2OCH_3', opts: ['alcohol', 'ketone', 'ester', 'ether'] },
      { k: 'fg2c', s: 'anhydride', opts: ['ester', 'anhydride', 'carboxylic', 'ketone'] },
      { k: 'fg2c', s: 'phenol', opts: ['alcohol', 'arene', 'phenol', 'ether'] },
      { k: 'c2fg', s: 'carboxylic', opts: ['alcohol', 'carboxylic', 'aldehyde', 'ester'] },
      { k: 'c2fg', s: 'amine', opts: ['amide', 'nitrile', 'amine', 'alcohol'] },
      { k: 'gf2c', s: 'amide', opts: ['amine', 'carboxylic', 'amide', 'nitrile'] },
      { k: 'c2gf', s: 'nitrile', opts: ['nitrile', 'amine', 'amide', 'alkyne'] }
    ]
  };
  var KIND_LABEL = { cmp: 'Name the class of a compound', fg2c: 'Class from functional group', c2fg: 'Functional group of a class', gf2c: 'Class from general formula', c2gf: 'General formula of a class' };
  function prompt(it) {
    var s = BY[it.s];
    if (it.k === 'cmp') return 'Which class of compound is <b class="ck-big">' + D.fmt(it.show) + '</b> ?';
    if (it.k === 'fg2c') return 'Which class of compound has the functional group <b class="ck-big">' + D.fmt(s.fg) + '</b> ?';
    if (it.k === 'c2fg') return 'What is the functional group of <b>' + s.name.toLowerCase() + '</b>?';
    if (it.k === 'gf2c') return 'Which class of compound has the general formula <b class="ck-big">' + D.fmt(s.gf) + '</b> ?';
    return 'What is the general formula of <b>' + s.name.toLowerCase() + '</b>?';
  }
  function optHtml(it, id) {
    var s = BY[id];
    if (it.k === 'c2fg') return D.fmt(s.fg);
    if (it.k === 'c2gf') return D.fmt(s.gf);
    return s.name;
  }

  /* ---------- state kept in the player's save (store.study) ----------
     checks: the check-ups done so far (max MAX_CHECKS), each { form, score, total, items, at, secs }
     order:  the form for each check-up, e.g. 'CDEAB' (rotated at random so every form is used first equally often)
     prior:  rounds played before check-up 1 · rounds: rounds since the latest check-up */
  var H = null;   // helpers from ui.js: load, save, openModal, closeModal, modalOpen, toast, show, current, sfx
  function st() {
    var s = H.load(); s.study = s.study || {};
    var t = s.study;
    if (!t.pid) { var k = Math.floor(Math.random() * 5); t.pid = rid(); t.order = 'ABCDE'.slice(k) + 'ABCDE'.slice(0, k); t.firstAt = Date.now(); t.prior = 0; t.rounds = 0; }
    upgrade(t);
    t.stats = t.stats || { src: {}, cls: {}, wk: {} };
    return t;
  }
  function upgrade(t) {   // saves from v35/v36 had only two check-ups (pre / post) and the order 'AB' or 'BA'
    if (!t) return t;
    if (!t.checks) { t.checks = []; if (t.pre) t.checks.push(t.pre); if (t.post) t.checks.push(t.post); }
    delete t.pre; delete t.post;
    if (t.order === 'AB') t.order = 'ABCDE'; else if (t.order === 'BA') t.order = 'BACDE';
    return t;
  }
  function rid() { var a = 'abcdefghjkmnpqrstuvwxyz23456789', o = ''; for (var i = 0; i < 16; i++) o += a.charAt(Math.floor(Math.random() * a.length)); return o; }
  function code(pid) { return 'S-' + String(pid || '').slice(0, 5).toUpperCase(); }
  function pct(r, t) { return t ? Math.round(r / t * 100) : null; }
  function lastCheck(t) { return t.checks.length ? t.checks[t.checks.length - 1] : null; }

  /* a gameplay answer: src = q (? block) | fc (Quiz me) | draw (Draw It!) | snap (Orgo-Snap!) */
  function record(src, sid, ok) {
    if (!H) return;
    var t = st(), base = t.checks.length ? t.checks[0].at : t.firstAt, wk = String(Math.max(0, Math.floor((Date.now() - base) / (7 * DAY))));
    function bump(map, k) { var v = map[k] || [0, 0]; if (ok) v[0]++; v[1]++; map[k] = v; }
    bump(t.stats.src, src); if (sid && BY[sid]) bump(t.stats.cls, sid); bump(t.stats.wk, wk);
    if (!t.checks.length) t.stats.beforePre = (t.stats.beforePre || 0) + 1;   // answers given before the first check-up
    H.save(); upload();
  }
  function roundDone() {
    if (!H) return;
    var t = st(); if (t.checks.length) t.rounds = (t.rounds || 0) + 1; else t.prior = (t.prior || 0) + 1;
    H.save(); upload();
  }
  /* the next check-up opens GAP_DAYS days or GAP_ROUNDS rounds after the start (check-up 1) or after the latest check-up */
  function since(t) { var l = lastCheck(t); return { at: l ? l.at : (t.firstAt || Date.now()), rounds: l ? (t.rounds || 0) : (t.prior || 0) }; }
  function isDue(t) {
    if (t.checks.length >= MAX_CHECKS) return false;
    var x = since(t); return Date.now() - x.at >= GAP_DAYS * DAY || x.rounds >= GAP_ROUNDS;
  }
  function waitNote(t) {
    var x = since(t), dl = Math.max(0, Math.ceil((x.at + GAP_DAYS * DAY - Date.now()) / DAY)), rl = Math.max(0, GAP_ROUNDS - x.rounds);
    return 'Check-up ' + (t.checks.length + 1) + ' opens in ' + dl + ' day' + (dl === 1 ? '' : 's') + ' or after ' + rl + ' more round' + (rl === 1 ? '' : 's') + ', whichever comes first.';
  }

  /* ---------- the check-up itself ---------- */
  var asked = false;   // "Later" waits until the next time the game is opened
  function maybeAsk() {
    if (!H || asked || H.modalOpen() || H.current() !== 'home') return;
    var s = H.load(); if (!s.profile || !s.profile.username) return;
    if (isDue(st())) { asked = true; intro(); }
  }
  function intro() {
    var t = st(), n = t.checks.length, first = n === 0, last = lastCheck(t);
    H.openModal('<div class="big-icon">' + H.ico('learn') + '</div><h2>' + (first ? 'Quick check-up!' : 'Time for check-up ' + (n + 1) + ' of ' + MAX_CHECKS + '!') + '</h2>' +
      '<p>' + (first ? 'Answer <b>10 quick questions</b> so we can see how much you improve while you use Orgo-Go!' :
        'Your last check-up was ' + daysAgo(last.at) + '. Answer 10 new questions to see how much you have improved!') + '</p>' +
      '<p class="small-note">It does not affect your score, and there are no hints. Just answer what you know – it is fine to guess.</p>' +
      '<p class="ck-consent">' + H.ico('lock') + '<span>Your answers are recorded <b>anonymously</b> (with your class, e.g. H16) for a student report on how useful this app is. Your name and email are never included.</span></p>', [
      { label: 'Start check-up', onClick: function () { run(); } },
      { label: 'Later', cls: 'alt', onClick: function () { H.toast('OK! We will ask again next time you open the game.', 2200); } }
    ]);
  }
  function daysAgo(at) { var d = Math.floor((Date.now() - at) / DAY); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'; }
  function run() {
    var n = st().checks.length; if (n >= MAX_CHECKS) return;
    var form = st().order.charAt(n) || 'ABCDE'.charAt(n), items = FORMS[form], ans = [], i = 0, started = Date.now();
    function q() {
      var it = items[i];
      var m = H.openModal('<div class="ck-top"><span>Check-up ' + (n + 1) + '</span><b>' + (i + 1) + ' / ' + items.length + '</b></div>' +
        '<div class="ck-bar"><i style="width:' + (i / items.length * 100) + '%"></i></div>' +
        '<h2 class="ck-q">' + prompt(it) + '</h2><div class="ck-opts">' +
        it.opts.map(function (id, k) { return '<button class="ck-opt" data-k="' + k + '"><span class="fc-letter">' + 'ABCD'.charAt(k) + '</span><span>' + optHtml(it, id) + '</span></button>'; }).join('') +
        '</div>', [], { noBack: true });
      m.classList.add('ck-modal');
      m.querySelectorAll('.ck-opt').forEach(function (b) {
        b.addEventListener('click', function () {
          var k = +b.getAttribute('data-k'); ans.push(it.opts[k] === it.s ? 1 : 0); H.sfx.pick && H.sfx.pick();
          i++; if (i < items.length) q(); else done();
        });
      });
    }
    function done() {
      var t = st(), score = ans.reduce(function (a, b) { return a + b; }, 0), prev = lastCheck(t), first = t.checks[0];
      t.checks.push({ form: form, score: score, total: items.length, items: ans.join(''), at: Date.now(), secs: Math.round((Date.now() - started) / 1000) });
      t.rounds = 0;
      H.save(); upload(true);
      var more = t.checks.length < MAX_CHECKS;
      var next = more ? '<p>Keep playing and revising – check-up ' + (t.checks.length + 1) + ' opens in ' + GAP_DAYS + ' days (or after ' + GAP_ROUNDS + ' rounds).</p>' : '<p>That was your <b>last check-up</b>. Thank you for taking part!</p>';
      var html = '<div class="big-icon">' + H.ico('trophy') + '</div><h2>Check-up ' + t.checks.length + ' done!</h2>' +
        (!prev ? '<p>You got <b class="ck-score">' + score + ' / ' + items.length + '</b></p>' :
          '<p class="ck-compare"><span>Last time<b>' + prev.score + '/' + prev.total + '</b></span>' + H.ico('arrow') + '<span>Now<b>' + score + '/' + items.length + '</b></span></p>' +
          '<p>' + (score > prev.score ? 'You improved by ' + (score - prev.score) + ' mark' + (score - prev.score > 1 ? 's' : '') + '. Great work!' : score === prev.score ? 'Same score as last time – keep revising your weak classes!' : 'Keep going – check your weak classes in My progress.') +
          (t.checks.length > 2 ? ' (First check-up: ' + first.score + '/' + first.total + '.)' : '') + '</p>') +
        next + '<p class="small-note">You can see your progress any time under Ranks → My progress.</p>';
      H.openModal(html, [{ label: 'OK' }, { label: 'My progress', cls: 'alt', onClick: function () { H.show('progress'); } }]);
      if (H.sfx.win) H.sfx.win();
    }
    q();
  }

  /* ---------- anonymous upload (separate Firebase app, so it never touches the player's Google account) ---------- */
  var upTimer = null, upBusy = false, sApp = null;
  function upload(now) {
    clearTimeout(upTimer);
    upTimer = setTimeout(push, now ? 300 : 15000);
  }
  function studyAuth() {
    var C = root.OrgoCloud;
    if (!C || location.protocol === 'file:') return Promise.reject(new Error('offline'));
    return C.init().then(function () {
      var fb = root.firebase;
      sApp = sApp || fb.apps.filter(function (a) { return a.name === 'study'; })[0] || fb.initializeApp(C.config, 'study');
      var a = sApp.auth();
      if (a.currentUser) return a.currentUser;
      return new Promise(function (res) { var un = a.onAuthStateChanged(function (u) { un(); res(u); }); })
        .then(function (u) { return u || a.signInAnonymously().then(function (c) { return c.user; }); });
    });
  }
  function docOf(t) {
    var s = H.load(), C = root.OrgoCloud;
    return { v: 2, pid: t.pid, code: code(t.pid), cls: String((s.profile && s.profile.className) || '').slice(0, 10),
      acct: !!(C && C.user && C.user()), order: t.order, prior: t.prior || 0, rounds: t.rounds || 0, firstAt: t.firstAt || 0,
      checks: t.checks, stats: t.stats, updatedAt: Date.now() };
  }
  function push() {
    if (upBusy || !H) return; var t = st();
    if (!t.checks.length && !Object.keys(t.stats.src).length) return;   // nothing to send yet
    upBusy = true;
    studyAuth().then(function (u) { return sApp.firestore().collection('study').doc(u.uid).set(docOf(t)); })
      .then(function () { upBusy = false; }, function () { upBusy = false; });   // offline / not set up yet: it is sent next time
  }

  /* Feedback centre (js/me.js): one anonymous document per message in "feedback" (create only; the research accounts read it) */
  function sendFeedback(doc) {
    return studyAuth().then(function (u) { doc.uid = u.uid; return sApp.firestore().collection('feedback').add(doc); });
  }
  var FB_LABEL = { bug: 'Bug', idea: 'Idea', chem: 'Chemistry mistake', other: 'Other' };
  function feedbackCard(box) {
    var C = root.OrgoCloud; if (!C || !C.feedbackAll) return;
    var card = document.createElement('div'); card.className = 'card'; card.innerHTML = '<div class="card-head"><h3>Feedback</h3></div><p class="small-note">Loading…</p>';
    box.appendChild(card);
    C.feedbackAll().then(function (list) {
      list.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
      card.innerHTML = '<div class="card-head"><h3>Feedback (' + list.length + ')</h3></div>' + (list.length ? '<div class="fb-list">' + list.slice(0, 200).map(function (f) {
        return '<div class="fb-item"><div class="fb-meta"><b>' + esc(FB_LABEL[f.cat] || f.cat || 'Other') + '</b> · ' + (f.at ? new Date(f.at).toLocaleString() : '') + (f.name ? ' · ' + esc(f.name) + (f.cls ? ' (' + esc(f.cls) + ')' : '') : ' · anonymous') + '</div><p>' + esc(f.text) + '</p></div>';
      }).join('') + '</div>' : '<p>No feedback yet.</p>');
    }, function (e) { card.innerHTML = '<div class="card-head"><h3>Feedback</h3></div><p class="small-note">Could not load feedback: ' + esc(C.explain ? C.explain(e) : e) + '. Check that the new firestore.rules (with the feedback section) are published.</p>'; });
  }

  /* ---------- small SVG graphs (results page + My progress) ---------- */
  function esc(x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function r1(v) { return Math.round(v * 10) / 10; }
  /* line graph: pts = [{ label, v (0–100 or null), n (optional, shown under the label) }] */
  function lineSvg(pts, title) {
    var W = 320, L = 34, R = 300, T = 18, B = 128, X = function (i) { return pts.length < 2 ? (L + R) / 2 : L + (R - L) * i / (pts.length - 1); }, Y = function (v) { return B - (B - T) * v / 100; };
    var g = '<svg class="st-graph" viewBox="0 0 ' + W + ' 170" role="img" aria-label="' + esc(title) + '">';
    [0, 50, 100].forEach(function (v) { g += '<line class="g-grid" x1="' + L + '" x2="' + R + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text class="g-ax" x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + v + '%</text>'; });
    var line = pts.map(function (p, i) { return p.v == null ? null : r1(X(i)) + ',' + r1(Y(p.v)); }).filter(Boolean);
    if (line.length > 1) g += '<polyline class="g-line" points="' + line.join(' ') + '"/>';
    pts.forEach(function (p, i) {
      if (p.v != null) g += '<circle class="g-dot" cx="' + r1(X(i)) + '" cy="' + r1(Y(p.v)) + '" r="4.5"/><text class="g-val" x="' + r1(X(i)) + '" y="' + r1(Y(p.v) - 9) + '" text-anchor="middle">' + Math.round(p.v) + '%</text>';
      g += '<text class="g-ax" x="' + r1(X(i)) + '" y="146" text-anchor="middle">' + esc(p.label) + '</text>';
      if (p.n != null) g += '<text class="g-n" x="' + r1(X(i)) + '" y="161" text-anchor="middle">n=' + p.n + '</text>';
    });
    return g + '</svg>';
  }
  /* bar graph: items = [{ label, v (0–100), alt (true = lighter bar) }] */
  function barSvg(items, title) {
    var L = 34, R = 300, T = 18, B = 128, w = Math.min(70, (R - L) / items.length * 0.6), Y = function (v) { return B - (B - T) * v / 100; };
    var g = '<svg class="st-graph" viewBox="0 0 320 152" role="img" aria-label="' + esc(title) + '">';
    [0, 50, 100].forEach(function (v) { g += '<line class="g-grid" x1="' + L + '" x2="' + R + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text class="g-ax" x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + v + '%</text>'; });
    items.forEach(function (it, i) {
      var cx = L + (R - L) * (i + 0.5) / items.length;
      g += '<rect class="' + (it.alt ? 'g-bar2' : 'g-bar') + '" x="' + r1(cx - w / 2) + '" y="' + r1(Y(it.v)) + '" width="' + r1(w) + '" height="' + r1(B - Y(it.v)) + '" rx="4"/>' +
        '<text class="g-val" x="' + r1(cx) + '" y="' + r1(Y(it.v) - 6) + '" text-anchor="middle">' + Math.round(it.v) + '%</text><text class="g-ax" x="' + r1(cx) + '" y="146" text-anchor="middle">' + esc(it.label) + '</text>';
    });
    return g + '</svg>';
  }
  /* change graph (percentage points, can be negative): items = [{ label, v, n }] */
  function gainSvg(items, title) {
    var top = Math.max(10, Math.ceil(Math.max.apply(null, items.map(function (i) { return Math.abs(i.v); })) / 10) * 10), neg = items.some(function (i) { return i.v < 0; });
    var L = 74, R = 268, Z = neg ? (L + R) / 2 : L, S = (R - Z) / top, rowH = 24, H0 = items.length * rowH + 10;
    var g = '<svg class="st-graph" viewBox="0 0 320 ' + H0 + '" role="img" aria-label="' + esc(title) + '"><line class="g-grid" x1="' + Z + '" x2="' + Z + '" y1="2" y2="' + (H0 - 4) + '"/>';
    items.forEach(function (it, i) {
      var y = 6 + i * rowH, x1 = it.v >= 0 ? Z : Z + it.v * S, wd = Math.max(1, Math.abs(it.v) * S);
      g += '<text class="g-ax" x="' + (L - 8) + '" y="' + (y + 13) + '" text-anchor="end">' + esc(it.label) + '</text>' +
        '<rect class="' + (it.v < 0 ? 'g-bar2' : 'g-bar') + '" x="' + r1(x1) + '" y="' + y + '" width="' + r1(wd) + '" height="16" rx="3"/>' +
        '<text class="g-val" x="' + r1(it.v >= 0 ? Z + wd + 5 : x1 - 5) + '" y="' + (y + 13) + '" text-anchor="' + (it.v >= 0 ? 'start' : 'end') + '">' + (it.v > 0 ? '+' : '') + Math.round(it.v) + (it.n != null ? ' (n=' + it.n + ')' : '') + '</text>';
    });
    return g + '</svg>';
  }

  /* ---------- student page: My progress ---------- */
  function renderProgress(box) {
    var t = st(), html = '';
    html += '<div class="card"><div class="card-head"><h3>' + H.ico('learn') + ' Check-ups</h3></div>';
    if (!t.checks.length) html += isDue(t) ? '<p>Your first check-up is ready. It takes about 2 minutes.</p><div class="btns"><button class="btn" id="ck-start">Start check-up</button></div>'
      : '<p class="small-note">' + waitNote(t) + '</p>';
    else {
      html += '<p>' + t.checks.length + ' of ' + MAX_CHECKS + ' done.</p>';
      if (t.checks.length > 1) html += lineSvg(t.checks.map(function (c, i) { return { label: '#' + (i + 1), v: c.score / c.total * 100 }; }), 'Your check-up scores');
      html += '<div class="ck-list">' + t.checks.map(function (c, i) { return '<span>#' + (i + 1) + '<b>' + c.score + '/' + c.total + '</b><small>' + new Date(c.at).toLocaleDateString() + '</small></span>'; }).join('') + '</div>';
      if (t.checks.length < MAX_CHECKS) html += isDue(t) ? '<div class="btns"><button class="btn" id="ck-start">Do check-up ' + (t.checks.length + 1) + '</button></div>' : '<p class="small-note">' + waitNote(t) + '</p>';
      else html += '<p class="small-note">All ' + MAX_CHECKS + ' check-ups done – thank you!</p>';
    }
    html += '</div>';
    var cls = Object.keys(t.stats.cls).map(function (k) { var v = t.stats.cls[k]; return { id: k, r: v[0], n: v[1], p: v[0] / v[1] }; })
      .sort(function (a, b) { return a.p - b.p || b.n - a.n; });
    html += '<div class="card"><div class="card-head"><h3>' + H.ico('target') + ' Accuracy by class of compound</h3></div>';
    if (!cls.length) html += '<p class="small-note">Answer some ? blocks, Quiz me cards, Draw It! or Orgo-Snap! missions and your accuracy shows up here.</p>';
    else html += '<p class="small-note">Weakest first – revise the top ones!</p><div class="acc-list">' + cls.map(function (c) {
      var p = Math.round(c.p * 100);
      return '<div class="acc-row"><span>' + BY[c.id].name + '</span><div class="acc-bar"><i class="' + (p >= 80 ? 'good' : p >= 50 ? 'mid' : 'low') + '" style="width:' + p + '%"></i></div><b>' + p + '%</b><small>' + c.n + '</small></div>';
    }).join('') + '</div>';
    html += '</div>';
    var SRC = { q: '? blocks', fc: 'Quiz me', draw: 'Draw It!', snap: 'Orgo-Snap!' };
    var srcRows = Object.keys(SRC).filter(function (k) { return t.stats.src[k]; });
    if (srcRows.length) html += '<div class="card"><div class="card-head"><h3>' + H.ico('chart') + ' By activity</h3></div><div class="acc-list">' + srcRows.map(function (k) {
      var v = t.stats.src[k], p = pct(v[0], v[1]);
      return '<div class="acc-row"><span>' + SRC[k] + '</span><div class="acc-bar"><i class="' + (p >= 80 ? 'good' : p >= 50 ? 'mid' : 'low') + '" style="width:' + p + '%"></i></div><b>' + p + '%</b><small>' + v[1] + '</small></div>';
    }).join('') + '</div></div>';
    if (isAdmin()) html += '<div class="card admin-card"><div class="card-head"><h3>' + H.ico('lock') + ' Research results</h3></div><p>Results of every student, for the report.</p><div class="btns"><button class="btn" id="study-admin">Open research results</button></div></div>';
    box.innerHTML = html;
    var b;
    if ((b = box.querySelector('#ck-start'))) b.addEventListener('click', function () { intro(); });
    if ((b = box.querySelector('#study-admin'))) b.addEventListener('click', function () { renderAdmin(box); });
  }

  /* ---------- results page (admins only) ---------- */
  function isAdmin() {
    var C = root.OrgoCloud, u = C && C.user && C.user(); if (!u || !u.email) return false;
    var me = u.email.toLowerCase(); return ADMINS.some(function (a) { return a.toLowerCase() === me; });
  }
  function mean(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : NaN; }
  function sd(a) { if (a.length < 2) return NaN; var m = mean(a); return Math.sqrt(a.reduce(function (x, y) { return x + (y - m) * (y - m); }, 0) / (a.length - 1)); }
  /* two-sided p-value of a t statistic (regularised incomplete beta, Numerical Recipes) */
  function betacf(a, b, x) {
    var qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; var h = d;
    for (var m = 1; m <= 200; m++) {
      var m2 = 2 * m, aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d;
      var del = d * c; h *= del; if (Math.abs(del - 1) < 3e-12) break;
    }
    return h;
  }
  function lgamma(z) { var g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5], x = z, y = z, t = x + 5.5; t -= (x + 0.5) * Math.log(t); var s = 1.000000000190015; for (var j = 0; j < 6; j++) s += g[j] / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
  function ibeta(x, a, b) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    var bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  function pT(t, df) { return ibeta(df / (df + t * t), df / 2, 0.5); }
  function fix(n, d) { return isFinite(n) ? n.toFixed(d == null ? 1 : d) : '–'; }

  function latest(docs) {   // one record per player (pid): the newest
    var by = {};
    docs.forEach(function (d) { if (d && d.pid && (!by[d.pid] || (d.updatedAt || 0) > (by[d.pid].updatedAt || 0))) by[d.pid] = d; });
    return Object.keys(by).map(function (k) { return upgrade(JSON.parse(JSON.stringify(by[k]))); });
  }
  function per(c) { return c.score / c.total * 100; }
  function analyse(docs) {
    var P = latest(docs), one = P.filter(function (d) { return d.checks.length; }), two = P.filter(function (d) { return d.checks.length > 1; });
    function stats(list) {   // first check-up vs each player's latest check-up (paired)
      var a = list.map(function (d) { return per(d.checks[0]); }), b = list.map(function (d) { return per(d.checks[d.checks.length - 1]); });
      var diff = list.map(function (d, i) { return b[i] - a[i]; }), md = mean(diff), sdd = sd(diff), n = list.length;
      var t = n > 1 && sdd > 0 ? md / (sdd / Math.sqrt(n)) : NaN;
      return { n: n, pre: mean(a), preSd: sd(a), post: mean(b), postSd: sd(b), gain: md, gainSd: sdd, t: t, df: n - 1, p: isFinite(t) ? pT(t, n - 1) : NaN, d: sdd > 0 ? md / sdd : NaN,
        up: diff.filter(function (x) { return x > 0; }).length, same: diff.filter(function (x) { return x === 0; }).length, down: diff.filter(function (x) { return x < 0; }).length };
    }
    var R = { players: P.length, one: one.length, two: two.length, all: stats(two), byN: [], start: {}, cls: {}, forms: {}, chem: {}, play: { src: {}, cls: {}, wk: {} } };
    for (var k = 0; k < MAX_CHECKS; k++) {
      var at = one.filter(function (d) { return d.checks[k]; }).map(function (d) { return per(d.checks[k]); });
      R.byN.push({ n: at.length, v: at.length ? mean(at) : null });
    }
    'ABCDE'.split('').forEach(function (f) {
      R.start[f] = stats(two.filter(function (d) { return d.checks[0].form === f; }));
      R.forms[f] = { n: 0, sum: 0, items: FORMS[f].map(function () { return [0, 0]; }) };
    });
    var classes = {}; two.forEach(function (d) { (classes[d.cls || '?'] = classes[d.cls || '?'] || []).push(d); });
    Object.keys(classes).sort().forEach(function (c) { R.cls[c] = stats(classes[c]); });
    one.forEach(function (d) {
      d.checks.forEach(function (c) {
        var F = R.forms[c.form]; if (!F) return;
        F.n++; F.sum += per(c);
        String(c.items || '').split('').forEach(function (x, i) { if (F.items[i]) { F.items[i][1]++; if (x === '1') F.items[i][0]++; } });
      });
    });
    two.forEach(function (d) {   // first vs latest check-up answers per class of compound (the class each question is about)
      [['first', d.checks[0]], ['last', d.checks[d.checks.length - 1]]].forEach(function (w) {
        (FORMS[w[1].form] || []).forEach(function (it, i) { var c = R.chem[it.s] = R.chem[it.s] || { first: [0, 0], last: [0, 0] }; c[w[0]][1]++; if (String(w[1].items).charAt(i) === '1') c[w[0]][0]++; });
      });
    });
    P.forEach(function (d) {
      var s = d.stats || {};
      ['src', 'cls', 'wk'].forEach(function (k) { Object.keys(s[k] || {}).forEach(function (x) { var v = R.play[k][x] = R.play[k][x] || [0, 0]; v[0] += s[k][x][0]; v[1] += s[k][x][1]; }); });
    });
    R.list = P;
    return R;
  }
  function statRow(label, s) {
    return '<tr><td>' + label + '</td><td>' + s.n + '</td><td>' + fix(s.pre) + '%</td><td>' + fix(s.post) + '%</td><td><b>' + (s.gain > 0 ? '+' : '') + fix(s.gain) + '</b></td></tr>';
  }
  function renderAdmin(box) {
    box.innerHTML = '<div class="card"><p>Loading research results…</p></div>';
    var C = root.OrgoCloud;
    if (!isAdmin()) { box.innerHTML = '<div class="card"><p>Only the research accounts can open this page.</p></div>'; return; }
    C.studyAll().then(function (docs) {
      var R = analyse(docs), A = R.all, html = '';
      html += '<div class="card"><div class="card-head"><h3>Research results</h3><button class="btn small alt" id="study-back">Back</button></div>' +
        '<div class="kpis"><div><b>' + R.players + '</b><small>players</small></div><div><b>' + R.one + '</b><small>did check-up 1</small></div><div><b>' + R.two + '</b><small>did 2 or more</small></div></div>' +
        '<div class="btns"><button class="btn" id="study-csv">' + H.ico('download') + ' Download CSV</button></div>' +
        '<p class="small-note">Data is anonymous (codes like S-K7P2Q). Each player gets up to ' + MAX_CHECKS + ' check-ups: the first ' + GAP_DAYS + ' days (or ' + GAP_ROUNDS + ' rounds) after starting, then every ' + GAP_DAYS + ' days (or ' + GAP_ROUNDS + ' rounds).</p></div>';
      html += '<div class="card"><div class="card-head"><h3>Average score at each check-up</h3></div>';
      if (R.one) html += lineSvg(R.byN.map(function (b, i) { return { label: '#' + (i + 1), v: b.v, n: b.n }; }), 'Average score at each check-up') +
        '<p class="small-note">#1–#5 = check-up 1–5. Each point is the average of everyone who has done that check-up (n = number of players). Later check-ups have fewer players until everyone catches up.</p>';
      else html += '<p>No one has done a check-up yet.</p>';
      html += '</div>';
      html += '<div class="card"><div class="card-head"><h3>First vs latest check-up</h3></div>';
      if (A.n) {
        html += barSvg([{ label: 'First check-up', v: A.pre, alt: true }, { label: 'Latest check-up', v: A.post }], 'First vs latest check-up') +
          '<p>Average change: <b>' + (A.gain > 0 ? '+' : '') + fix(A.gain) + ' percentage points</b> (n = ' + A.n + '). Improved: ' + A.up + ' · same: ' + A.same + ' · lower: ' + A.down + '.</p>' +
          '<p class="small-note">Paired t-test: t(' + A.df + ') = ' + fix(A.t, 2) + ', p ' + (A.p < 0.001 ? '< 0.001' : '= ' + fix(A.p, 3)) + ' · effect size d<sub>z</sub> = ' + fix(A.d, 2) +
          ' · first: SD ' + fix(A.preSd) + ', latest: SD ' + fix(A.postSd) + (A.n < 10 ? ' · fewer than 10 students, so treat this as a rough guide.' : '') + '</p>';
        html += '<table class="st-table"><tr><th>Group</th><th>n</th><th>First</th><th>Latest</th><th>Change</th></tr>' + statRow('Everyone', A) +
          'ABCDE'.split('').filter(function (f) { return R.start[f].n; }).map(function (f) { return statRow('Started with set ' + f, R.start[f]); }).join('') + '</table>' +
          '<p class="small-note">Only players with 2 or more check-ups. If every starting set shows a similar change, the sets are equally hard.</p>';
      } else html += '<p>No one has done 2 check-ups yet. Check-up 2 opens ' + GAP_DAYS + ' days (or ' + GAP_ROUNDS + ' rounds) after check-up 1.</p>';
      html += '</div>';
      var cl = Object.keys(R.cls);
      if (cl.length) html += '<div class="card"><div class="card-head"><h3>Improvement by class</h3></div>' +
        gainSvg(cl.map(function (c) { return { label: c, v: R.cls[c].gain, n: R.cls[c].n }; }), 'Improvement by class, percentage points') +
        '<table class="st-table"><tr><th>Class</th><th>n</th><th>First</th><th>Latest</th><th>Change</th></tr>' + cl.map(function (c) { return statRow(c, R.cls[c]); }).join('') + '</table>' +
        '<p class="small-note">Change = latest check-up minus first check-up, in percentage points.</p></div>';
      var chem = Object.keys(R.chem);
      if (chem.length) html += '<div class="card"><div class="card-head"><h3>Check-up by class of compound</h3></div><table class="st-table"><tr><th>Class of compound</th><th>First</th><th>Latest</th></tr>' +
        chem.map(function (c) { var v = R.chem[c]; return '<tr><td>' + BY[c].name + '</td><td>' + (v.first[1] ? pct(v.first[0], v.first[1]) + '%' : '–') + '</td><td>' + (v.last[1] ? pct(v.last[0], v.last[1]) + '%' : '–') + '</td></tr>'; }).join('') + '</table></div>';
      var wk = Object.keys(R.play.wk).sort(function (a, b) { return a - b; });
      if (wk.length) html += '<div class="card"><div class="card-head"><h3>Gameplay accuracy by week</h3></div>' +
        lineSvg(wk.map(function (w) { var v = R.play.wk[w]; return { label: 'W' + (+w + 1), v: v[0] / v[1] * 100, n: v[1] }; }), 'Gameplay accuracy by week') +
        '<p class="small-note">Week 1 starts at each player\'s first check-up (or when they started, before it). n = answers that week: ? blocks, Quiz me, Draw It! and Orgo-Snap!</p></div>';
      var pc = Object.keys(R.play.cls).sort(function (a, b) { return R.play.cls[a][0] / R.play.cls[a][1] - R.play.cls[b][0] / R.play.cls[b][1]; });
      if (pc.length) html += '<div class="card"><div class="card-head"><h3>Gameplay accuracy by class of compound</h3></div><table class="st-table"><tr><th>Class of compound</th><th>Answers</th><th>Accuracy</th></tr>' +
        pc.map(function (c) { var v = R.play.cls[c]; return '<tr><td>' + BY[c].name + '</td><td>' + v[1] + '</td><td>' + pct(v[0], v[1]) + '%</td></tr>'; }).join('') + '</table><p class="small-note">Hardest first.</p></div>';
      var FS = 'ABCDE'.split('');
      html += '<div class="card"><div class="card-head"><h3>Check-up question sets</h3></div><table class="st-table"><tr><th>Set</th><th>Times done</th><th>Average</th></tr>' +
        FS.map(function (f) { var F = R.forms[f]; return '<tr><td>' + f + '</td><td>' + F.n + '</td><td>' + (F.n ? fix(F.sum / F.n) + '%' : '–') + '</td></tr>'; }).join('') + '</table>' +
        '<div class="st-scroll"><table class="st-table"><tr><th>#</th><th>Kind of question</th>' + FS.map(function (f) { return '<th>' + f + '</th>'; }).join('') + '</tr>' +
        FORMS.A.map(function (it, i) { return '<tr><td>' + (i + 1) + '</td><td>' + KIND_LABEL[it.k] + '</td>' + FS.map(function (f) { var v = R.forms[f].items[i]; return '<td>' + (v[1] ? pct(v[0], v[1]) + '%' : '–') + '<small>' + BY[FORMS[f][i].s].name + '</small></td>'; }).join('') + '</tr>'; }).join('') +
        '</table></div><p class="small-note">% right for each question (scroll sideways to see all 5 sets). Every row is the same kind of question in all 5 sets, so the sets should be about equally hard.</p></div>';
      box.innerHTML = html;
      feedbackCard(box);
      box.querySelector('#study-back').addEventListener('click', function () { renderProgress(box); });
      box.querySelector('#study-csv').addEventListener('click', function () { download(R.list); });
    }, function (e) {
      box.innerHTML = '<div class="card"><p>Could not load the results: ' + (C.explain ? C.explain(e) : e) + '</p><p class="small-note">Check that firestore.rules (with your email) has been published in the Firebase console.</p></div>';
    });
  }
  function csvCell(v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCsv(list) {
    var head = ['code', 'class', 'signed_in', 'rounds_before_checkup1', 'answers_before_checkup1', 'set_order', 'checkups_done'];
    for (var k = 1; k <= MAX_CHECKS; k++) ['set', 'score', 'total', 'percent', 'date', 'seconds', 'answers'].forEach(function (x) { head.push('checkup' + k + '_' + x); });
    head.push('days_first_to_latest', 'change_first_to_latest_points', 'play_answers', 'play_accuracy', 'q_accuracy', 'quizme_accuracy', 'drawit_accuracy', 'orgosnap_accuracy');
    for (var w = 1; w <= 8; w++) head.push('week' + w + '_accuracy');
    var rows = [head];
    list.forEach(function (d) {
      d = upgrade(JSON.parse(JSON.stringify(d)));
      var s = d.stats || { src: {}, cls: {}, wk: {} }, tot = [0, 0], ch = d.checks, a = ch[0], b = ch[ch.length - 1];
      Object.keys(s.src || {}).forEach(function (k) { tot[0] += s.src[k][0]; tot[1] += s.src[k][1]; });
      function acc(v) { return v && v[1] ? Math.round(v[0] / v[1] * 1000) / 10 : ''; }
      function day(t) { return t ? new Date(t).toISOString().slice(0, 10) : ''; }
      var row = [d.code, d.cls, d.acct ? 'yes' : 'no', d.prior || 0, s.beforePre || 0, d.order, ch.length];
      for (var k = 0; k < MAX_CHECKS; k++) { var c = ch[k]; row.push(c ? c.form : '', c ? c.score : '', c ? c.total : '', c ? Math.round(per(c) * 10) / 10 : '', c ? day(c.at) : '', c ? c.secs : '', c ? "'" + c.items : ''); }
      row.push(ch.length > 1 ? Math.round((b.at - a.at) / DAY * 10) / 10 : '', ch.length > 1 ? Math.round((per(b) - per(a)) * 10) / 10 : '',
        tot[1], acc(tot), acc((s.src || {}).q), acc((s.src || {}).fc), acc((s.src || {}).draw), acc((s.src || {}).snap));
      for (var w = 0; w < 8; w++) row.push(acc((s.wk || {})[String(w)]));
      rows.push(row);
    });
    return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\n');
  }
  function download(list) {
    var blob = new Blob(['﻿' + toCsv(list)], { type: 'text/csv' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'orgo-go-study-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* merge two copies of store.study (phone + cloud save of a signed-in player): keep the copy with more check-ups */
  function merge(a, b) {
    if (!a) return b; if (!b) return a;
    a = upgrade(JSON.parse(JSON.stringify(a))); b = upgrade(JSON.parse(JSON.stringify(b)));
    var m = a.checks.length !== b.checks.length ? (a.checks.length > b.checks.length ? a : b)
      : a.checks.length ? (a.checks[0].at <= b.checks[0].at ? a : b) : ((a.firstAt || 0) <= (b.firstAt || 0) ? a : b);
    var o = m === a ? b : a, r = m;
    var la = lastCheck(r), lo = lastCheck(o);
    if (la && lo && la.at === lo.at) r.rounds = Math.max(r.rounds || 0, o.rounds || 0);
    if (!r.checks.length && !o.checks.length) r.prior = Math.max(r.prior || 0, o.prior || 0);
    var cnt = function (x) { var n = 0, s = (x && x.stats && x.stats.src) || {}; Object.keys(s).forEach(function (k) { n += s[k][1]; }); return n; };
    if (cnt(o) > cnt(r)) r.stats = JSON.parse(JSON.stringify(o.stats));
    return r;
  }

  root.OrgoStudy = {
    init: function (helpers) { H = helpers; }, record: record, roundDone: roundDone, maybeAsk: maybeAsk, renderProgress: renderProgress,
    merge: merge, FORMS: FORMS, analyse: analyse, toCsv: toCsv, pT: pT, ADMINS: ADMINS, push: push, MAX_CHECKS: MAX_CHECKS, sendFeedback: sendFeedback
  };
})(window);
