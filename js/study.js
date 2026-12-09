/* =====================================================================
   ORGO-GO! – STUDY: does the app help? (Dec 2026)
   - Check-up: a 10-question test taken twice (before = "pre", after = "post").
     Two matched forms (A and B) with the same kinds of questions at the same
     difficulty; half the players get A first, half get B first.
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
  var POST_DAYS = 7, POST_ROUNDS = 20, DAY = 864e5;   // check-up 1 opens 7 days (or 20 rounds) after starting; check-up 2 the same after check-up 1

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

  /* ---------- state kept in the player's save (store.study) ---------- */
  var H = null;   // helpers from ui.js: load, save, openModal, closeModal, modalOpen, toast, show, current, sfx
  function st() {
    var s = H.load(); s.study = s.study || {};
    var t = s.study;
    if (!t.pid) { t.pid = rid(); t.order = Math.random() < 0.5 ? 'AB' : 'BA'; t.firstAt = Date.now(); t.prior = 0; t.rounds = 0; }
    t.stats = t.stats || { src: {}, cls: {}, wk: {} };
    return t;
  }
  function rid() { var a = 'abcdefghjkmnpqrstuvwxyz23456789', o = ''; for (var i = 0; i < 16; i++) o += a.charAt(Math.floor(Math.random() * a.length)); return o; }
  function code(pid) { return 'S-' + String(pid || '').slice(0, 5).toUpperCase(); }
  function pct(r, t) { return t ? Math.round(r / t * 100) : null; }

  /* a gameplay answer: src = q (? block) | fc (Quiz me) | draw (Draw It!) | snap (Orgo-Snap!) */
  function record(src, sid, ok) {
    if (!H) return;
    var t = st(), base = t.pre ? t.pre.at : t.firstAt, wk = String(Math.max(0, Math.floor((Date.now() - base) / (7 * DAY))));
    function bump(map, k) { var v = map[k] || [0, 0]; if (ok) v[0]++; v[1]++; map[k] = v; }
    bump(t.stats.src, src); if (sid && BY[sid]) bump(t.stats.cls, sid); bump(t.stats.wk, wk);
    if (!t.pre) t.stats.beforePre = (t.stats.beforePre || 0) + 1;   // answers given before the first check-up
    H.save(); upload();
  }
  function roundDone() {
    if (!H) return;
    var t = st(); if (t.pre) t.rounds = (t.rounds || 0) + 1; else t.prior = (t.prior || 0) + 1;
    H.save(); upload();
  }
  function preDue(t) { return !t.pre && (Date.now() - (t.firstAt || Date.now()) >= POST_DAYS * DAY || (t.prior || 0) >= POST_ROUNDS); }
  function postDue(t) { return t.pre && !t.post && (Date.now() - t.pre.at >= POST_DAYS * DAY || (t.rounds || 0) >= POST_ROUNDS); }

  /* ---------- the check-up itself ---------- */
  var asked = false;   // "Later" waits until the next time the game is opened
  function maybeAsk() {
    if (!H || asked || H.modalOpen() || H.current() !== 'home') return;
    var s = H.load(); if (!s.profile || !s.profile.username) return;
    var t = st();
    if (preDue(t)) { asked = true; intro('pre'); }
    else if (postDue(t)) { asked = true; intro('post'); }
  }
  function intro(which) {
    var t = st(), first = which === 'pre';
    H.openModal('<div class="big-icon">' + H.ico('learn') + '</div><h2>' + (first ? 'Quick check-up!' : 'Time for your second check-up!') + '</h2>' +
      '<p>' + (first ? 'Answer <b>10 quick questions</b> so we can see how much you improve while you use Orgo-Go!' :
        'You did the first check-up ' + daysAgo(t.pre.at) + '. Answer 10 new questions to see how much you have improved!') + '</p>' +
      '<p class="small-note">It does not affect your score, and there are no hints. Just answer what you know – it is fine to guess.</p>' +
      '<p class="ck-consent">' + H.ico('lock') + '<span>Your answers are recorded <b>anonymously</b> (with your class, e.g. H16) for a student report on how useful this app is. Your name and email are never included.</span></p>', [
      { label: 'Start check-up', onClick: function () { run(which); } },
      { label: 'Later', cls: 'alt', onClick: function () { H.toast(first ? 'OK! We will ask again next time.' : 'OK! We will ask again next time you open the game.', 2200); } }
    ]);
  }
  function daysAgo(at) { var d = Math.floor((Date.now() - at) / DAY); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'; }
  function formFor(which) { var t = st(); return which === 'pre' ? t.order.charAt(0) : t.order.charAt(1); }
  function run(which) {
    var form = formFor(which), items = FORMS[form], ans = [], i = 0, started = Date.now();
    function q() {
      var it = items[i];
      var m = H.openModal('<div class="ck-top"><span>Check-up</span><b>' + (i + 1) + ' / ' + items.length + '</b></div>' +
        '<div class="ck-bar"><i style="width:' + (i / items.length * 100) + '%"></i></div>' +
        '<h2 class="ck-q">' + prompt(it) + '</h2><div class="ck-opts">' +
        it.opts.map(function (id, k) { return '<button class="ck-opt" data-k="' + k + '"><span class="fc-letter">' + 'ABCD'.charAt(k) + '</span><span>' + optHtml(it, id) + '</span></button>'; }).join('') +
        '</div>', []);
      m.classList.add('ck-modal');
      m.querySelectorAll('.ck-opt').forEach(function (b) {
        b.addEventListener('click', function () {
          var k = +b.getAttribute('data-k'); ans.push(it.opts[k] === it.s ? 1 : 0); H.sfx.pick && H.sfx.pick();
          i++; if (i < items.length) q(); else done();
        });
      });
    }
    function done() {
      var t = st(), score = ans.reduce(function (a, b) { return a + b; }, 0);
      t[which] = { form: form, score: score, total: items.length, items: ans.join(''), at: Date.now(), secs: Math.round((Date.now() - started) / 1000) };
      if (which === 'pre') t.rounds = 0;
      H.save(); upload(true);
      var html = '<div class="big-icon">' + H.ico('trophy') + '</div><h2>Check-up done!</h2>' +
        (which === 'pre' ? '<p>You got <b class="ck-score">' + score + ' / ' + items.length + '</b></p><p>Now play, revise and come back for a second check-up in ' + POST_DAYS + ' days (or after ' + POST_ROUNDS + ' rounds) to see your improvement!</p>' :
          '<p class="ck-compare"><span>Before<b>' + t.pre.score + '/' + t.pre.total + '</b></span>' + H.ico('arrow') + '<span>Now<b>' + score + '/' + items.length + '</b></span></p>' +
          '<p>' + (score > t.pre.score ? 'You improved by ' + (score - t.pre.score) + ' mark' + (score - t.pre.score > 1 ? 's' : '') + '. Great work!' : score === t.pre.score ? 'Same score as before – keep revising your weak classes!' : 'Keep going – check your weak classes in My progress.') + '</p>') +
        '<p class="small-note">You can see your progress any time under Ranks → My progress.</p>';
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
    return { v: 1, pid: t.pid, code: code(t.pid), cls: String((s.profile && s.profile.className) || '').slice(0, 10),
      acct: !!(C && C.user && C.user()), order: t.order, prior: t.prior || 0, rounds: t.rounds || 0, firstAt: t.firstAt || 0,
      pre: t.pre || null, post: t.post || null, stats: t.stats, updatedAt: Date.now() };
  }
  function push() {
    if (upBusy || !H) return; var t = st();
    if (!t.pre && !Object.keys(t.stats.src).length) return;   // nothing to send yet
    upBusy = true;
    studyAuth().then(function (u) { return sApp.firestore().collection('study').doc(u.uid).set(docOf(t)); })
      .then(function () { upBusy = false; }, function () { upBusy = false; });   // offline / not set up yet: it is sent next time
  }

  /* ---------- student page: My progress ---------- */
  function renderProgress(box) {
    var t = st(), html = '';
    html += '<div class="card"><div class="card-head"><h3>' + H.ico('learn') + ' Check-up</h3></div>';
    if (!t.pre) {
      if (preDue(t)) html += '<p>Your first check-up is ready. It takes about 2 minutes.</p><div class="btns"><button class="btn" id="ck-start-pre">Start check-up</button></div>';
      else {
        var dl = Math.max(0, Math.ceil(((t.firstAt || Date.now()) + POST_DAYS * DAY - Date.now()) / DAY)), rl = Math.max(0, POST_ROUNDS - (t.prior || 0));
        html += '<p class="small-note">Your first check-up opens in ' + dl + ' day' + (dl === 1 ? '' : 's') + ' or after ' + rl + ' more round' + (rl === 1 ? '' : 's') + ', whichever comes first.</p>';
      }
    }
    else {
      html += '<div class="ck-compare big"><span>Before<b>' + t.pre.score + '/' + t.pre.total + '</b><small>' + new Date(t.pre.at).toLocaleDateString() + '</small></span>' + H.ico('arrow') +
        '<span>After<b>' + (t.post ? t.post.score + '/' + t.post.total : '–') + '</b><small>' + (t.post ? new Date(t.post.at).toLocaleDateString() : 'not yet') + '</small></span></div>';
      if (!t.post) {
        var daysLeft = Math.max(0, Math.ceil((t.pre.at + POST_DAYS * DAY - Date.now()) / DAY)), roundsLeft = Math.max(0, POST_ROUNDS - (t.rounds || 0));
        html += postDue(t) ? '<div class="btns"><button class="btn" id="ck-start-post">Do the second check-up</button></div>'
          : '<p class="small-note">Your second check-up opens in ' + daysLeft + ' day' + (daysLeft === 1 ? '' : 's') + ' or after ' + roundsLeft + ' more round' + (roundsLeft === 1 ? '' : 's') + ', whichever comes first.</p>';
      }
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
    if ((b = box.querySelector('#ck-start-pre'))) b.addEventListener('click', function () { intro('pre'); });
    if ((b = box.querySelector('#ck-start-post'))) b.addEventListener('click', function () { intro('post'); });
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
    return Object.keys(by).map(function (k) { return by[k]; });
  }
  function analyse(docs) {
    var P = latest(docs), pre = P.filter(function (d) { return d.pre; }), both = P.filter(function (d) { return d.pre && d.post; });
    function stats(list) {
      var a = list.map(function (d) { return d.pre.score / d.pre.total * 100; }), b = list.map(function (d) { return d.post.score / d.post.total * 100; });
      var diff = list.map(function (d, i) { return b[i] - a[i]; }), md = mean(diff), sdd = sd(diff), n = list.length;
      var t = n > 1 && sdd > 0 ? md / (sdd / Math.sqrt(n)) : NaN;
      return { n: n, pre: mean(a), preSd: sd(a), post: mean(b), postSd: sd(b), gain: md, gainSd: sdd, t: t, df: n - 1, p: isFinite(t) ? pT(t, n - 1) : NaN, d: sdd > 0 ? md / sdd : NaN,
        up: diff.filter(function (x) { return x > 0; }).length, same: diff.filter(function (x) { return x === 0; }).length, down: diff.filter(function (x) { return x < 0; }).length };
    }
    var R = { players: P.length, pre: pre.length, both: both.length, all: stats(both),
      fresh: stats(both.filter(function (d) { return !d.prior && !(d.stats && d.stats.beforePre); })), order: {}, cls: {}, items: { A: [], B: [] }, chem: {}, play: { src: {}, cls: {}, wk: {} } };
    ['AB', 'BA'].forEach(function (o) { R.order[o] = stats(both.filter(function (d) { return d.order === o; })); });
    var classes = {}; both.forEach(function (d) { (classes[d.cls || '?'] = classes[d.cls || '?'] || []).push(d); });
    Object.keys(classes).sort().forEach(function (c) { R.cls[c] = stats(classes[c]); });
    ['A', 'B'].forEach(function (f) {
      FORMS[f].forEach(function (it, i) {
        var asPre = pre.filter(function (d) { return d.pre.form === f; }), asPost = P.filter(function (d) { return d.post && d.post.form === f; });
        var r1 = asPre.filter(function (d) { return d.pre.items.charAt(i) === '1'; }).length, r2 = asPost.filter(function (d) { return d.post.items.charAt(i) === '1'; }).length;
        R.items[f].push({ it: it, preN: asPre.length, preP: pct(r1, asPre.length), postN: asPost.length, postP: pct(r2, asPost.length) });
      });
    });
    both.forEach(function (d) {   // check-up answers per class of compound (the class each question is about)
      ['pre', 'post'].forEach(function (w) {
        FORMS[d[w].form].forEach(function (it, i) { var c = R.chem[it.s] = R.chem[it.s] || { pre: [0, 0], post: [0, 0] }; c[w][1]++; if (d[w].items.charAt(i) === '1') c[w][0]++; });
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
        '<div class="kpis"><div><b>' + R.players + '</b><small>players</small></div><div><b>' + R.pre + '</b><small>did check-up 1</small></div><div><b>' + R.both + '</b><small>did both</small></div></div>' +
        '<div class="btns"><button class="btn" id="study-csv">' + H.ico('download') + ' Download CSV</button></div>' +
        '<p class="small-note">Data is anonymous (codes like S-K7P2Q). Numbers below use only players who did both check-ups.</p></div>';
      html += '<div class="card"><div class="card-head"><h3>Check-up scores: before vs after</h3></div>';
      if (A.n) {
        html += '<div class="ck-compare big"><span>Before<b>' + fix(A.pre) + '%</b><small>SD ' + fix(A.preSd) + '</small></span>' + H.ico('arrow') + '<span>After<b>' + fix(A.post) + '%</b><small>SD ' + fix(A.postSd) + '</small></span></div>' +
          '<p>Average change: <b>' + (A.gain > 0 ? '+' : '') + fix(A.gain) + ' percentage points</b> (n = ' + A.n + '). Improved: ' + A.up + ' · same: ' + A.same + ' · lower: ' + A.down + '.</p>' +
          '<p class="small-note">Paired t-test: t(' + A.df + ') = ' + fix(A.t, 2) + ', p ' + (A.p < 0.001 ? '< 0.001' : '= ' + fix(A.p, 3)) + ' · effect size d<sub>z</sub> = ' + fix(A.d, 2) +
          (A.n < 10 ? ' · fewer than 10 students, so treat this as a rough guide.' : '') + '</p>';
        html += '<table class="st-table"><tr><th>Group</th><th>n</th><th>Before</th><th>After</th><th>Change</th></tr>' + statRow('Everyone', A) +
          (R.fresh.n ? statRow('New players only', R.fresh) : '') + (R.order.AB.n ? statRow('Form A then B', R.order.AB) : '') + (R.order.BA.n ? statRow('Form B then A', R.order.BA) : '') + '</table>' +
          '<p class="small-note">"New players only" = did the first check-up before playing any round. If both form orders show a similar change, the two forms are equally hard.</p>';
      } else html += '<p>No one has done both check-ups yet. The second check-up opens ' + POST_DAYS + ' days (or ' + POST_ROUNDS + ' rounds) after the first.</p>';
      html += '</div>';
      var cl = Object.keys(R.cls);
      if (cl.length) html += '<div class="card"><div class="card-head"><h3>By class</h3></div><table class="st-table"><tr><th>Class</th><th>n</th><th>Before</th><th>After</th><th>Change</th></tr>' +
        cl.map(function (c) { return statRow(c, R.cls[c]); }).join('') + '</table></div>';
      var chem = Object.keys(R.chem);
      if (chem.length) html += '<div class="card"><div class="card-head"><h3>Check-up by class of compound</h3></div><table class="st-table"><tr><th>Class of compound</th><th>Before</th><th>After</th></tr>' +
        chem.map(function (c) { var v = R.chem[c]; return '<tr><td>' + BY[c].name + '</td><td>' + pct(v.pre[0], v.pre[1]) + '%</td><td>' + pct(v.post[0], v.post[1]) + '%</td></tr>'; }).join('') + '</table></div>';
      var wk = Object.keys(R.play.wk).sort(function (a, b) { return a - b; });
      if (wk.length) html += '<div class="card"><div class="card-head"><h3>Gameplay accuracy by week</h3></div><table class="st-table"><tr><th>Week</th><th>Answers</th><th>Accuracy</th></tr>' +
        wk.map(function (w) { var v = R.play.wk[w]; return '<tr><td>' + (+w + 1) + '</td><td>' + v[1] + '</td><td>' + pct(v[0], v[1]) + '%</td></tr>'; }).join('') + '</table>' +
        '<p class="small-note">Week 1 starts at each player\'s first check-up. ? blocks, Quiz me, Draw It! and Orgo-Snap! answers.</p></div>';
      var pc = Object.keys(R.play.cls).sort(function (a, b) { return R.play.cls[a][0] / R.play.cls[a][1] - R.play.cls[b][0] / R.play.cls[b][1]; });
      if (pc.length) html += '<div class="card"><div class="card-head"><h3>Gameplay accuracy by class of compound</h3></div><table class="st-table"><tr><th>Class of compound</th><th>Answers</th><th>Accuracy</th></tr>' +
        pc.map(function (c) { var v = R.play.cls[c]; return '<tr><td>' + BY[c].name + '</td><td>' + v[1] + '</td><td>' + pct(v[0], v[1]) + '%</td></tr>'; }).join('') + '</table><p class="small-note">Hardest first.</p></div>';
      html += '<div class="card"><div class="card-head"><h3>Check-up questions</h3></div><table class="st-table"><tr><th>#</th><th>Form A</th><th>Right</th><th>Form B</th><th>Right</th></tr>' +
        FORMS.A.map(function (it, i) { var a = R.items.A[i], b = R.items.B[i];
          return '<tr><td>' + (i + 1) + '</td><td>' + BY[it.s].name + '<small>' + KIND_LABEL[it.k] + '</small></td><td>' + (a.preN + a.postN ? pct(a.preN * (a.preP || 0) / 100 + a.postN * (a.postP || 0) / 100, a.preN + a.postN) + '%' : '–') +
            '</td><td>' + BY[FORMS.B[i].s].name + '<small>' + KIND_LABEL[FORMS.B[i].k] + '</small></td><td>' + (b.preN + b.postN ? pct(b.preN * (b.preP || 0) / 100 + b.postN * (b.postP || 0) / 100, b.preN + b.postN) + '%' : '–') + '</td></tr>'; }).join('') +
        '</table><p class="small-note">Each pair of questions (same row) is the same kind of question, so the two forms should be about equally hard.</p></div>';
      box.innerHTML = html;
      box.querySelector('#study-back').addEventListener('click', function () { renderProgress(box); });
      box.querySelector('#study-csv').addEventListener('click', function () { download(R.list); });
    }, function (e) {
      box.innerHTML = '<div class="card"><p>Could not load the results: ' + (C.explain ? C.explain(e) : e) + '</p><p class="small-note">Check that firestore.rules (with your email) has been published in the Firebase console.</p></div>';
    });
  }
  function csvCell(v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCsv(list) {
    var head = ['code', 'class', 'signed_in', 'rounds_before_checkup1', 'answers_before_checkup1', 'form_order', 'checkup1_form', 'checkup1_score', 'checkup1_total', 'checkup1_percent', 'checkup1_date', 'checkup1_seconds', 'checkup1_answers',
      'checkup2_form', 'checkup2_score', 'checkup2_total', 'checkup2_percent', 'checkup2_date', 'checkup2_seconds', 'checkup2_answers', 'days_between', 'rounds_between', 'change_points',
      'play_answers', 'play_accuracy', 'q_accuracy', 'quizme_accuracy', 'drawit_accuracy', 'orgosnap_accuracy'];
    for (var w = 1; w <= 8; w++) head.push('week' + w + '_accuracy');
    var rows = [head];
    list.forEach(function (d) {
      var s = d.stats || { src: {}, cls: {}, wk: {} }, tot = [0, 0];
      Object.keys(s.src || {}).forEach(function (k) { tot[0] += s.src[k][0]; tot[1] += s.src[k][1]; });
      function acc(v) { return v && v[1] ? Math.round(v[0] / v[1] * 1000) / 10 : ''; }
      function day(t) { return t ? new Date(t).toISOString().slice(0, 10) : ''; }
      var a = d.pre, b = d.post;
      var row = [d.code, d.cls, d.acct ? 'yes' : 'no', d.prior || 0, s.beforePre || 0, d.order,
        a ? a.form : '', a ? a.score : '', a ? a.total : '', a ? Math.round(a.score / a.total * 1000) / 10 : '', a ? day(a.at) : '', a ? a.secs : '', a ? "'" + a.items : '',
        b ? b.form : '', b ? b.score : '', b ? b.total : '', b ? Math.round(b.score / b.total * 1000) / 10 : '', b ? day(b.at) : '', b ? b.secs : '', b ? "'" + b.items : '',
        a && b ? Math.round((b.at - a.at) / DAY * 10) / 10 : '', b ? d.rounds : '', a && b ? Math.round((b.score / b.total - a.score / a.total) * 1000) / 10 : '',
        tot[1], acc(tot), acc((s.src || {}).q), acc((s.src || {}).fc), acc((s.src || {}).draw), acc((s.src || {}).snap)];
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

  /* merge two copies of store.study (phone + cloud save of a signed-in player) */
  function merge(a, b) {
    if (!a) return b; if (!b) return a;
    var m = a.pre && b.pre ? (a.pre.at <= b.pre.at ? a : b) : a.pre ? a : b.pre ? b : ((a.firstAt || 0) <= (b.firstAt || 0) ? a : b);
    var o = m === a ? b : a, r = JSON.parse(JSON.stringify(m));
    if (!r.post && o.post && o.pre && r.pre && o.pre.at === r.pre.at) r.post = o.post;
    r.rounds = Math.max(m.rounds || 0, o.pre && m.pre && o.pre.at === m.pre.at ? o.rounds || 0 : 0);
    var cnt = function (x) { var n = 0, s = (x && x.stats && x.stats.src) || {}; Object.keys(s).forEach(function (k) { n += s[k][1]; }); return n; };
    if (cnt(o) > cnt(r)) r.stats = JSON.parse(JSON.stringify(o.stats));
    return r;
  }

  root.OrgoStudy = {
    init: function (helpers) { H = helpers; }, record: record, roundDone: roundDone, maybeAsk: maybeAsk, renderProgress: renderProgress,
    merge: merge, FORMS: FORMS, analyse: analyse, toCsv: toCsv, pT: pT, ADMINS: ADMINS, push: push
  };
})(window);
