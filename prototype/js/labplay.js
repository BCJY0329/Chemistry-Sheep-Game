/* =====================================================================
   ORGO-GO! – INTERACTIVE LAB (Dec 2026)
   - Tap bought items to make them react (lights, window, taps, plant,
     clock, posters, microscope, Bunsen burner).
   - Arrange mode: drag decorations and apparatus to new places (saved in bank.pos).
   - Freed plushies walk around the lab; tap one for a chemistry tip.
   - Three experiments, each unlocked by buying its apparatus:
       Beaker set      → Functional group tests (add reagents to an unknown)
       Molecule kit    → Build a molecule (piece by piece, checked like RDKit)
       Distillation kit→ Distil a liquid, name its class from its smell / use
     No rewards: they are just for fun and practice.
   Data (RDKit-checked) comes from js/labdata.js (tools/lab_build.py).
   Exposes window.LabPlay.
   ===================================================================== */
(function (root) {
  'use strict';
  var LD = null, D = root.CHEM_DATA, PL = root.Plush, MV = root.MolView, H = null, BY = {};
  D.SERIES.forEach(function (s) { BY[s.id] = s; });
  var BLK = {};
  /* the experiment data (with drawings, ~190 KB) is only downloaded when an experiment is opened */
  var VER = (function () { var c = document.currentScript, m = c && /\?v=([^&]+)/.exec(c.src); return m ? '?v=' + m[1] : ''; })(), loading = null;
  function needData() {
    if (LD) return Promise.resolve(LD);
    if (root.LABDATA) { LD = root.LABDATA; LD.build.blocks.forEach(function (b) { BLK[b.id] = b; }); return Promise.resolve(LD); }
    if (loading) return loading;
    loading = new Promise(function (res, rej) {
      var sc = document.createElement('script'); sc.src = 'js/labdata.js' + VER;
      sc.onload = function () { loading = null; needData().then(res, rej); };
      sc.onerror = function () { loading = null; sc.remove(); rej(new Error('labdata')); };
      document.head.appendChild(sc);
    });
    return loading;
  }
  var DECO_IDS = ['plant', 'safety', 'clock', 'poster', 'beakers', 'model', 'burner', 'microscope', 'distill', 'chalkboard', 'magnifier', 'mirror', 'stool1', 'stool2', 'stool3'];
  var EXP = [
    { id: 'tests', item: 'beakers', name: 'Functional group tests', icon: 'tubes', desc: 'Add reagents to an unknown sample and work out its class of compound.' },
    { id: 'build', item: 'model', name: 'Build a molecule', icon: 'learn', desc: 'Join pieces to build the compound asked for.' },
    { id: 'distil', item: 'distill', name: 'Distillation: smell & use', icon: 'flame', desc: 'Distil a liquid and name its class from its smell or use.' },
    { id: 'naming', item: 'chalkboard', name: 'Naming station', icon: 'notes', desc: 'Name the compound on the chalkboard (IUPAC).' },
    { id: 'carbon', item: 'magnifier', name: 'Carbon classifier', icon: 'peeker', desc: 'Is it a primary, secondary, tertiary or quaternary carbon?' },
    { id: 'mirror', item: 'mirror', name: 'Mirror test', icon: 'scanner', desc: 'Find the chiral carbon, or spot cis–trans isomers.' }];
  var st = { arranging: false, lightsOff: false, burnerOff: false, windowOpen: false };

  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function fmt(s) { return D.fmt(s); }
  function name(c) { return BY[c] ? BY[c].name : c; }
  function aan(w) { return /^[aeiou]/i.test(w) ? 'an' : 'a'; }

  /* ---------------------------------------------------------------- plushies */
  function freed() {
    var m = H.load().mastery || {};
    return D.SERIES.filter(function (s) { return PL.stage(m[s.id] || 0) >= 4; }).map(function (s) { return s.id; });
  }
  var shown = null;
  function plushLayer(yBase) {   // yBase: where they walk (floor 184 in the lab; the home banner puts them on the benches so wide screens see them)
    var ids = freed(); if (!ids.length) { shown = []; return ''; }
    if (!shown || shown.some(function (i) { return ids.indexOf(i) < 0; }) || (shown.length < Math.min(6, ids.length))) shown = shuffle(ids).slice(0, 6);
    var g = '';
    shown.forEach(function (id, k) {
      var x = 20 + (k * 61) % 330, y = (yBase || 184) + (k % 3) * (yBase ? 0 : 10), d = 7 + (k * 1.7) % 5, dx = (k % 2 ? -1 : 1) * (30 + (k * 13) % 40);
      if (x + dx < 4) dx = -dx; if (x + dx > 360) dx = -dx;
      g += '<g class="lp-plush" data-plush="' + id + '" style="--d:' + d.toFixed(1) + 's;--dx:' + dx + 'px;--dl:' + (-k * 1.3).toFixed(1) + 's">' +
        '<g class="lp-walker"><g class="lp-bob"><svg x="' + x + '" y="' + y + '" width="36" height="36" viewBox="0 0 100 100" overflow="visible">' +
        '<ellipse cx="50" cy="97" rx="30" ry="5" fill="#000" opacity=".15"/>' + PL.plush(id) + '</svg></g></g></g>';
    });
    return '<g class="lp-plushies">' + g + '</g>';
  }
  function tipFor(id) {
    var s = BY[id], an = PL.ANIMALS[id], who = 'I’m the ' + (an ? an.name.toLowerCase() : 'plushie') + ' of ' + s.name.toLowerCase() + 's! ';
    var tips = [];
    if (id === 'alkane') tips.push('Alkanes have only C–C and C–H single bonds, so they have no functional group.');
    else tips.push('My functional group is ' + fmt(s.fg) + (H.FG_NAME[id] ? ' (' + H.FG_NAME[id] + ')' : '') + '.');
    if (id === 'phenol') tips.push('Phenol is C<sub>6</sub>H<sub>5</sub>OH: an –OH joined straight onto a benzene ring.');
    else tips.push('My general formula is ' + fmt(s.gf) + '.');
    if (s.ex && s.ex[0]) tips.push('Example: ' + fmt(s.ex[0][0]) + ' (' + s.ex[0][1] + ').');
    return who + rnd(tips);
  }

  /* ---------------------------------------------------------------- bubbles (speech) */
  function bubble(view, target, html, ms) {
    var old = view.querySelector('.lp-bubble'); if (old) old.remove();
    var vr = view.getBoundingClientRect(), r = target.getBoundingClientRect();
    var b = document.createElement('div'); b.className = 'lp-bubble'; b.innerHTML = html;
    view.appendChild(b);
    var x = r.left + r.width / 2 - vr.left, y = r.top - vr.top;
    var w = b.offsetWidth, left = Math.max(6, Math.min(vr.width - w - 6, x - w / 2));
    b.style.left = left + 'px';
    if (y - b.offsetHeight - 8 > 0) b.style.top = (y - b.offsetHeight - 8) + 'px'; else { b.style.top = (r.bottom - vr.top + 8) + 'px'; b.classList.add('below'); }
    b.style.setProperty('--ax', Math.max(12, Math.min(w - 12, x - left)) + 'px');
    clearTimeout(bubble.t); bubble.t = setTimeout(function () { b.classList.add('out'); setTimeout(function () { b.remove(); }, 300); }, ms || 2500);
  }
  function pulse(g, cls, ms) { g.classList.remove(cls); void g.getBoundingClientRect(); g.classList.add(cls); setTimeout(function () { g.classList.remove(cls); }, ms || 1200); }

  /* ---------------------------------------------------------------- the lab view */
  /* the sink: left running for FLOOD_MS it overflows and floods the lab (checked even after time away) */
  var FLOOD_MS = 60000, WARN_MS = 40000, warned = false, floodTimer = null;
  function floodCheck() {
    var b = H.bank(), view = document.getElementById('lab-view');
    if (!b.tapAt) return;
    var t = Date.now() - b.tapAt;
    if (t >= FLOOD_MS) {
      b.tapAt = 0; b.floods = (b.floods || 0) + 1; H.save();
      H.sfx.bad && H.sfx.bad();
      H.rerender();
      H.openModal('<div class="big-icon warm">' + H.ico('drop') + '</div><h2>Oh no – the lab flooded!</h2><p>The tap was left running and the sink overflowed. Cleaning up costs <b>' + root.Lab.FLOOD_CLEAN + ' coins</b> (in Lab activities).</p><p class="small-note">Always turn the tap off after you use it!</p>', [{ label: 'OK' }]);
      return;
    }
    if (t >= WARN_MS && !warned && view) { warned = true; var g = view.querySelector('[data-li="taps"]'); if (g) bubble(view, g, 'The sink is about to overflow – turn the tap off!', 4000); }
  }
  function attach(view) {
    view.classList.toggle('arranging', st.arranging);
    view.classList.toggle('tap-on', !!H.bank().tapAt);
    clearInterval(floodTimer); floodTimer = setInterval(function () { if (H.current() === 'lab') floodCheck(); }, 1000);
    if (H.bank().tapAt && Date.now() - H.bank().tapAt >= FLOOD_MS) setTimeout(floodCheck, 300);
    view.classList.toggle('lights-off', st.lightsOff);
    var svg = view.querySelector('.lab-svg'); if (!svg) return;
    var bn = svg.querySelector('[data-li="burner"]'); if (bn) bn.classList.toggle('off', st.burnerOff);
    var wn = svg.querySelector('[data-li="window"]'); if (wn) wn.classList.toggle('open', st.windowOpen);
    if (!view.querySelector('.lp-dark')) { var dk = document.createElement('div'); dk.className = 'lp-dark'; view.appendChild(dk); }
    if (view.lpWired) return; view.lpWired = true;
    view.addEventListener('click', function (e) {
      if (st.arranging || view.lpDragged) { view.lpDragged = false; return; }
      var p = e.target.closest('.lp-plush');
      if (p) {
        pulse(p, 'hop', 700); H.sfx.pick && H.sfx.pick();
        if (Math.random() < 1 / 3) { var pid = p.getAttribute('data-plush'); bubble(view, p, 'Quiz time!', 1200); setTimeout(function () { plushQuiz(pid); }, 600); }
        else bubble(view, p, tipFor(p.getAttribute('data-plush')), 3000);
        return;
      }
      var it = e.target.closest('[data-li]'); if (!it) return;
      react(view, it, it.getAttribute('data-li'));
    });
    view.addEventListener('pointerdown', function (e) {
      if (!st.arranging) return;
      var it = e.target.closest('[data-li]'); if (!it) return;
      var id = it.getAttribute('data-li'); if (DECO_IDS.indexOf(id) < 0) return;
      e.preventDefault();
      var svgEl = view.querySelector('.lab-svg'), m = svgEl.getScreenCTM(); if (!m) return;
      var b = H.bank(); b.pos = b.pos || {};
      var start = (b.pos[id] || [0, 0]).slice(), sx = e.clientX, sy = e.clientY, box = it.querySelector('.li-in').getBBox(), moved = false, cur = start;
      it.classList.add('dragging');
      try { view.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
      function mv(ev) {
        var dx = (ev.clientX - sx) / m.a, dy = (ev.clientY - sy) / m.d;
        if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
        var nx = Math.max(-box.x, Math.min(400 - box.x - box.width, start[0] + dx)), ny = Math.max(-box.y, Math.min(250 - box.y - box.height, start[1] + dy));
        cur = [Math.round(nx), Math.round(ny)];
        it.setAttribute('transform', 'translate(' + cur[0] + ' ' + cur[1] + ')');
      }
      function up() {
        view.removeEventListener('pointermove', mv); view.removeEventListener('pointerup', up); view.removeEventListener('pointercancel', up);
        it.classList.remove('dragging');
        if (moved) { b.pos[id] = cur; H.save(); view.lpDragged = true; H.sfx.pick && H.sfx.pick(); }
      }
      view.addEventListener('pointermove', mv); view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
    });
  }
  var SAY = {
    safety: 'Goggles on! Always wear safety goggles in the lab.',
    poster: 'Organic chemistry is the chemistry of carbon compounds – most of them also contain hydrogen.',
    microscope: 'Molecules are far too small to see – even with a microscope!'
  };
  function react(view, g, id) {
    var sfx = H.sfx;
    if (id === 'light') { st.lightsOff = !st.lightsOff; view.classList.toggle('lights-off', st.lightsOff); sfx.undo && sfx.undo(); return; }
    if (id === 'window') { st.windowOpen = !st.windowOpen; g.classList.toggle('open', st.windowOpen); sfx.pick && sfx.pick(); return; }
    if (id === 'taps') {
      var b = H.bank();
      if (root.Lab.flooded(b)) { sfx.bad && sfx.bad(); bubble(view, g, 'The lab is flooded! Clean it up first (Lab activities).'); return; }
      b.tapAt = b.tapAt ? 0 : Date.now(); warned = false; H.save(); sfx.pick && sfx.pick();
      view.classList.toggle('tap-on', !!b.tapAt);
      bubble(view, g, b.tapAt ? 'Tap on – remember to turn it off!' : 'Tap off.');
      return;
    }
    if (id === 'plant') { pulse(g, 'sway', 1400); sfx.pick && sfx.pick(); return; }
    if (id === 'clock') { pulse(g, 'spin', 1300); sfx.pick && sfx.pick(); var t = new Date(); bubble(view, g, 'It is ' + t.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '.'); return; }
    if (id === 'burner') { st.burnerOff = !st.burnerOff; g.classList.toggle('off', st.burnerOff); sfx.hint && sfx.hint(); bubble(view, g, st.burnerOff ? 'Burner off.' : 'Burner on – mind the flame!'); return; }
    if (SAY[id]) { pulse(g, 'wiggle', 700); sfx.pick && sfx.pick(); bubble(view, g, SAY[id]); return; }
    var ex = EXP.filter(function (x) { return x.item === id; })[0];
    if (ex) { pulse(g, id === 'beakers' ? 'bubbling' : 'wiggle', 900); sfx.hint && sfx.hint(); setTimeout(function () { open(ex.id); }, 450); }
  }

  /* ---------------------------------------------------------------- the activities card (under the lab picture) */
  function card() {
    var b = H.bank(), deco = b.deco || {}, renovated = H.renovated(), any = DECO_IDS.some(function (i) { return deco[i]; }) || !!(b.fix && b.fix.stools), fr = freed().length;
    var html = '<div class="card lp-card"><div class="card-head"><h3>' + H.ico('flask') + ' Lab activities</h3>' +
      (any ? '<button class="btn small ' + (st.arranging ? '' : 'alt') + '" data-lp="arrange">' + (st.arranging ? 'Done' : 'Arrange') + '</button>' : '') + '</div>';
    if (st.arranging) html += '<p class="lp-note on">Drag your stools, decorations and apparatus to move them. Tap <b>Done</b> when you finish.' +
      (b.pos && Object.keys(b.pos).length ? ' <button class="lp-link" data-lp="reset">Put everything back</button>' : '') + '</p>';
    else html += '<p class="small-note">Tap things in your lab – lights, window, taps and anything you buy – to see what they do.</p>';
    if (root.Lab.flooded(b)) html += '<div class="lp-flood">' + H.ico('drop') + '<div><b>Your lab is flooded!</b><small>The tap was left running. Clean up to dry the floor.</small></div><button class="btn small" data-lp="clean">Clean up · ' + root.Lab.FLOOD_CLEAN + ' coins</button></div>';
    html += '<div class="lp-list">' + EXP.map(function (x) {
      var have = deco[x.item], item = (H.decoName(x.item) || x.item);
      return '<div class="lp-row' + (have ? '' : ' locked') + '"><div class="lp-ic">' + H.ico(have ? x.icon : 'lock') + '</div><div class="lp-txt"><b>' + x.name + '</b><small>' +
        (have ? x.desc : 'Buy the ' + item.toLowerCase() + ' in the shop' + (renovated ? '' : ' (after the renovation)') + ' to unlock.') + '</small></div>' +
        (have ? '<button class="btn small" data-lp="exp" data-exp="' + x.id + '">Start</button>' : '') + '</div>';
    }).join('') + '</div>';
    html += '<p class="small-note lp-plush-note">' + (fr ? fr + ' plushie' + (fr > 1 ? 's are' : ' is') + ' free in your lab' + (fr > 6 ? ' (up to 6 walk around at a time)' : '') + ' – tap one for a chemistry tip!' :
      'Free a plushie from its jar (clear 10 sets of its class in rounds) and it will walk around your lab.') + '</p></div>';
    return html;
  }
  function onCardClick(e, rerender) {
    var b = e.target.closest('[data-lp]'); if (!b) return false;
    var a = b.getAttribute('data-lp');
    if (a === 'arrange') { st.arranging = !st.arranging; if (!st.arranging) H.toast('Layout saved'); rerender(); }
    else if (a === 'reset') { H.bank().pos = {}; H.save(); H.toast('Everything is back in its place'); rerender(); }
    else if (a === 'exp') open(b.getAttribute('data-exp'));
    else if (a === 'clean') {
      var bk = H.bank();
      if (!root.Lab.flooded(bk)) return true;
      if (root.Lab.coins(bk) < root.Lab.FLOOD_CLEAN) { H.sfx.bad(); H.toast('You need ' + root.Lab.FLOOD_CLEAN + ' coins to clean up – play a round to earn more!', 2600); return true; }
      bk.cleans = (bk.cleans || 0) + 1; H.save(); H.sfx.match(); H.toast('All dry again! Remember to turn the tap off.'); rerender();
    }
    return true;
  }

  /* ---------------------------------------------------------------- experiments: shared */
  var RUN = { tests: tests, build: build, distil: distil, naming: naming, carbon: carbon, mirror: mirror };
  function open(id) {
    needData().then(function () { RUN[id](); }, function () { H.sfx.bad(); H.toast('Could not load the experiment – check your internet and try again', 2600); });
  }
  function head(t, sub) { return '<div class="lp-exp-head"><h2>' + t + '</h2>' + (sub ? '<p class="small-note">' + sub + '</p>' : '') + '</div>'; }
  function optionsFor(right, pool, avoid) {
    var others = shuffle(pool.filter(function (c) { return c !== right && (avoid || []).indexOf(c) < 0; })).slice(0, 3);
    return shuffle(others.concat([right]));
  }
  function answerHtml(opts) { return '<div class="lp-opts">' + opts.map(function (c) { return '<button class="lp-opt" data-ans="' + c + '">' + name(c) + '</button>'; }).join('') + '</div>'; }

  /* ---------------------------------------------------------------- 1. functional group tests */
  var TUBE_COL = { orange: '#f0a040', clear: '#e3f2f6', decolour: '#eef7f9', yellow: '#f3c66b', violet: '#7b3fa0', mirror: '#e3f2f6', orangeppt: '#f3e3c4', whiteppt: '#eef2f2', fizz: '#e3f2f6', metal: '#e3f2f6' };
  function tube(res, reagent) {
    var col = TUBE_COL[res] || TUBE_COL.clear, s = '<svg class="lp-tube" viewBox="0 0 60 130" aria-hidden="true">';
    s += '<path d="M14 6h32v96a16 16 0 0 1-32 0z" fill="#fff" stroke="#5b7a7e" stroke-width="2"/>';
    s += '<path class="lp-liq" d="M16 60h28v42a14 14 0 0 1-28 0z" fill="' + col + '"/>';
    if (res === 'mirror') s += '<path d="M16 46h4v56a14 14 0 0 0 8 12.6V118a14 14 0 0 1-12-16z" fill="#b9c0c6"/><path d="M40 46h4v56a14 14 0 0 1-12 16v-3.4a14 14 0 0 0 8-12.6z" fill="#cfd5da"/><path d="M18 50v48" stroke="#fff" stroke-width="2" opacity=".8"/>';
    if (res === 'orangeppt' || res === 'whiteppt') for (var i = 0; i < 14; i++) s += '<circle cx="' + (20 + (i * 7) % 20) + '" cy="' + (106 + (i * 5) % 9) + '" r="2.4" fill="' + (res === 'orangeppt' ? '#e0752e' : '#fff') + '" stroke="' + (res === 'whiteppt' ? '#b8c4c4' : 'none') + '" stroke-width=".6"/>';
    if (res === 'fizz') for (var j = 0; j < 7; j++) s += '<circle class="lp-fizz" style="--fd:' + (j * 0.17).toFixed(2) + 's" cx="' + (21 + (j * 6) % 18) + '" cy="108" r="' + (1.6 + j % 2) + '" fill="#fff" stroke="#9cc" stroke-width=".6"/>';
    if (reagent === 'na') s += '<rect x="24" y="56" width="10" height="6" rx="1.5" fill="#9aa3a8" stroke="#6b7478"/>';
    return s + '<path d="M10 6h40" stroke="#5b7a7e" stroke-width="3" stroke-linecap="round"/></svg>';
  }
  function tests() {
    var T = LD.tests, u = rnd(T.unknowns), done = {}, last = null, answered = false, letter = 'ABCDEFGH'.charAt(Math.floor(Math.random() * 8));
    function draw() {
      var html = head('Functional group tests', 'Unknown sample ' + letter + ' is one of: ' + T.classes.map(name).join(', ').toLowerCase() + '. Add reagents to a fresh portion of it, then decide.');
      html += '<div class="lp-tests"><div class="lp-tube-box">' + (last ? tube(u.obs[last][0], last) + '<small>' + T.reagents.filter(function (r) { return r[0] === last; })[0][1] + '</small>' : tube('clear') + '<small>Sample ' + letter + '</small>') + '</div>' +
        '<div class="lp-reagents">' + T.reagents.map(function (r) { return '<button class="lp-reag' + (done[r[0]] ? ' used' : '') + '" data-reag="' + r[0] + '">' + r[1] + '</button>'; }).join('') + '</div></div>';
      var obs = T.reagents.filter(function (r) { return done[r[0]]; });
      if (obs.length) html += '<ul class="lp-obs">' + obs.map(function (r) { return '<li><b>' + r[1] + ':</b> ' + u.obs[r[0]][1] + '</li>'; }).join('') + '</ul>';
      if (!answered) html += obs.length ? '<p class="lp-q">Which class of compound is sample ' + letter + '?</p>' + answerHtml(draw.opts) : '<p class="small-note">Tap a reagent to test the sample.</p>';
      else html += draw.result;
      var m = H.openModal(html, answered ? [{ label: 'New sample', onClick: tests }, { label: 'Close', cls: 'alt' }] : [{ label: 'Close', cls: 'alt' }]);
      m.classList.add('lp-modal');
      m.querySelectorAll('[data-reag]').forEach(function (b) { b.addEventListener('click', function () { last = b.getAttribute('data-reag'); done[last] = true; H.sfx.pick && H.sfx.pick(); draw(); }); });
      m.querySelectorAll('[data-ans]').forEach(function (b) { b.addEventListener('click', function () {
        var c = b.getAttribute('data-ans'), ok = c === u.cls; answered = true;
        (ok ? H.sfx.match : H.sfx.bad)();
        draw.result = '<div class="lp-result ' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? 'Correct!' : 'Not quite.') + '</b> Sample ' + letter + ' was <b>' + u.name + '</b> (' + fmt(u.f) + '). Class of compound: <b>' + name(u.cls) + '</b>.<p class="lp-why">' + T.explain[u.cls] + '</p></div>';
        draw();
      }); });
    }
    draw.opts = optionsFor(u.cls, T.classes);
    draw();
  }

  /* ---------------------------------------------------------------- 2. build a molecule */
  function chainOk(seq) {   // same rules as tools/lab_build.py
    if (!seq.length || BLK[seq[0]].l !== 0 || BLK[seq[seq.length - 1]].r !== 0) return false;
    for (var i = 0; i < seq.length; i++) {
      var b = BLK[seq[i]];
      if (i && (BLK[seq[i - 1]].r === 0 || BLK[seq[i - 1]].r !== b.l)) return false;
      if (b.kind === 'm' && !(i > 0 && i < seq.length - 1 && BLK[seq[i - 1]].kind === 'h' && BLK[seq[i + 1]].kind === 'h')) return false;
      if (b.kind === 'e' && !(i > 0 && BLK[seq[i - 1]].kind === 'h')) return false;
      var oa = LD.build.onlyAfter[seq[i]]; if (oa && !(i > 0 && oa.indexOf(seq[i - 1]) >= 0)) return false;
    }
    return true;
  }
  /* can block id come next after seq (ignoring whether the chain is finished)? */
  function canAdd(seq, id) {
    var b = BLK[id];
    if (!seq.length) return b.l === 0 && b.kind === 'h';
    var p = BLK[seq[seq.length - 1]];
    if (p.r === 0 || p.r !== b.l) return false;
    if (p.kind !== 'h' && b.kind !== 'h') return false;
    if ((b.kind === 'm' || b.kind === 'e') && p.kind !== 'h') return false;
    var oa = LD.build.onlyAfter[id]; if (oa && oa.indexOf(seq[seq.length - 1]) < 0) return false;
    return true;
  }
  var GROUP = { m_co: 'ketone', m_o: 'ether', m_coo: 'ester', e_cho: 'aldehyde', e_cooh: 'carboxylic', e_nh2: 'amine', e_cl: 'haloalkane', e_br: 'haloalkane', e_cn: 'nitrile', e_cocl: 'acylchloride', e_conh2: 'amide' };
  function classify(seq) {
    var g = [], n = 0, ring = false;
    seq.forEach(function (id, i) {
      var b = BLK[id]; n += b.c;
      if (id === 's_ph') ring = true;
      if (i && b.l === 2) g.push('alkene');
      if (i && b.l === 3) g.push('alkyne');
      if (id === 'e_oh') g.push(seq[i - 1] === 's_ph' ? 'phenol' : 'alcohol');
      else if (GROUP[id]) g.push(GROUP[id]);
    });
    g = g.filter(function (x, i) { return g.indexOf(x) === i; });   // two C=C (a diene) is still an alkene, like RDKit says
    return { cls: g.length === 0 ? (ring ? 'arene' : 'alkane') : g.length === 1 ? g[0] : 'multi', n: n, groups: g };
  }
  function formula(seq) {
    return seq.map(function (id, i) { var b = BLK[id]; return (i && b.l === 2 ? '=' : i && b.l === 3 ? '≡' : '') + b.label; }).join('');
  }
  function pieceLabel(b) { return (b.l === 1 ? '–' : b.l === 2 ? '=' : b.l === 3 ? '≡' : '') + b.label + (b.r === 1 ? '–' : b.r === 2 ? '=' : b.r === 3 ? '≡' : ''); }
  var MAXLEN = 8;
  function groupWhy(c) {   // what makes a compound belong to class c
    if (c === 'alkane') return 'An alkane has only C–C and C–H single bonds (no functional group).';
    if (c === 'arene') return 'An arene has a benzene ring (C<sub>6</sub>H<sub>5</sub>–) and no other functional group.';
    if (c === 'phenol') return 'A phenol has an –OH joined straight onto a benzene ring.';
    var s = BY[c]; return 'A' + (/^[aeiou]/i.test(s.name) ? 'n ' : ' ') + s.name.toLowerCase() + ' has the ' + fmt(s.fg) + (H.FG_NAME[c] ? ' (' + H.FG_NAME[c] + ')' : '') + ' functional group.';
  }
  function build() {
    var targets = LD.build.targets.filter(function (t) { return t[0] !== 'arene' || t[1] <= 8; });
    var tg = rnd(targets), seq = [], result = '';
    function draw() {
      var tn = name(tg[0]).toLowerCase();
      var html = head('Build a molecule', 'Join pieces from left to right. Single bonds join automatically; = and ≡ pieces make double and triple bonds.') +
        '<div class="lp-target">Build ' + aan(tn) + ' <b>' + tn + '</b> with <b>' + tg[1] + ' carbon atom' + (tg[1] > 1 ? 's' : '') + '</b>' + (tg[0] === 'phenol' ? ' (a C<sub>6</sub>H<sub>5</sub> ring)' : '') + '.</div>' +
        '<div class="lp-built">' + (seq.length ? '<span>' + fmt(formula(seq)) + (BLK[seq[seq.length - 1]].r ? '<span class="lp-open">' + ['', '–', '=', '≡'][BLK[seq[seq.length - 1]].r] + '</span>' : '') + '</span>' : '<span class="small-note">Tap a starting piece below</span>') + '</div>';
      if (!result) {
        var groups = [['h', 'Carbon pieces'], ['m', 'Groups in the middle'], ['e', 'Groups at the end']];
        var full = seq.length >= MAXLEN;
        html += groups.map(function (gr) {
          var bs = LD.build.blocks.filter(function (b) { return b.kind === gr[0] && !full && canAdd(seq, b.id); });
          return bs.length ? '<div class="lp-pal"><small>' + gr[1] + '</small><div>' + bs.map(function (b) { return '<button class="lp-piece k-' + b.kind + '" data-piece="' + b.id + '">' + fmt(pieceLabel(b)) + '</button>'; }).join('') + '</div></div>' : '';
        }).join('');
        if (full && BLK[seq[seq.length - 1]].r) html += '<p class="small-note">That is the longest chain here – undo a piece.</p>';
        html += '<div class="lp-tools"><button class="btn small alt" data-bt="undo"' + (seq.length ? '' : ' disabled') + '>Undo</button><button class="btn small alt" data-bt="clear"' + (seq.length ? '' : ' disabled') + '>Clear</button><button class="btn small" data-bt="check"' + (seq.length ? '' : ' disabled') + '>Check</button></div>';
      } else html += result;
      var m = H.openModal(html, result ? [{ label: 'Next molecule', onClick: build }, { label: 'Close', cls: 'alt' }] : [{ label: 'Close', cls: 'alt' }]);
      m.classList.add('lp-modal');
      m.querySelectorAll('[data-piece]').forEach(function (b) { b.addEventListener('click', function () { seq.push(b.getAttribute('data-piece')); H.sfx.pick && H.sfx.pick(); draw(); }); });
      m.querySelectorAll('[data-bt]').forEach(function (b) { b.addEventListener('click', function () {
        var a = b.getAttribute('data-bt');
        if (a === 'undo') seq.pop(); else if (a === 'clear') seq = [];
        else {
          if (BLK[seq[seq.length - 1]].r) { H.sfx.bad(); H.toast('Finish the chain with an end piece first'); return; }
          if (!chainOk(seq)) { H.sfx.bad(); H.toast('Those pieces cannot join like that'); return; }
          var c = classify(seq), ok = c.cls === tg[0] && c.n === tg[1];
          (ok ? H.sfx.match : H.sfx.bad)();
          var what = c.cls === 'multi' ? 'a compound with more than one functional group (' + c.groups.map(function (x) { return name(x).toLowerCase(); }).join(' + ') + ')' : aan(name(c.cls)) + ' ' + name(c.cls).toLowerCase() + ' with ' + c.n + ' carbon atom' + (c.n > 1 ? 's' : '');
          result = '<div class="lp-result ' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? 'Correct!' : 'Not quite.') + '</b> ' + fmt(formula(seq)) + ' is ' + what + '.' + (ok ? '' : ' You needed ' + aan(name(tg[0])) + ' ' + name(tg[0]).toLowerCase() + ' with ' + tg[1] + ' carbon atom' + (tg[1] > 1 ? 's' : '') + '.') +
            '<p class="lp-why">' + groupWhy(tg[0]) + (ok ? '' : ' Count every C, including the ones inside groups like –CHO, –COOH and –CN.') + '</p></div>' +
            (ok ? '' : '<div class="lp-tools"><button class="btn small alt" data-bt="retry">Try again</button></div>');
        }
        draw();
        var rt = document.querySelector('#modal [data-bt="retry"]'); if (rt) rt.addEventListener('click', function () { result = ''; draw(); });
      }); });
    }
    draw();
  }

  /* ---------------------------------------------------------------- 3. distillation: smell & use */
  function distil() {
    var DL = LD.distil, it = rnd(DL), pool = [], phase = 0, result = '';
    DL.forEach(function (d) { if (pool.indexOf(d.cls) < 0) pool.push(d.cls); });
    var opts = optionsFor(it.cls, pool, it.avoid);
    function rig(temp, collected) {
      return '<svg class="lp-rig" viewBox="0 0 220 120" aria-hidden="true">' +
        '<rect x="16" y="98" width="50" height="6" rx="2" fill="#3d4b55"/>' + (phase ? '<path class="lab-flame" d="M41 98q-7-9 0-18q7 9 0 18z" fill="#6fa8ff" style="transform-origin:41px 98px"/>' : '') +
        '<circle cx="41" cy="66" r="18" fill="#e8f7fb" stroke="#3d5f63" stroke-width="2"/><path d="M24 70a17 17 0 0 0 34 0z" fill="#c8b4ec"/>' +
        '<rect x="37" y="30" width="8" height="22" fill="#e8f7fb" stroke="#3d5f63" stroke-width="2"/><rect x="40" y="14" width="2.5" height="30" fill="#e0533b"/>' +
        '<text x="50" y="20" font-size="10" font-weight="800" fill="#1e3229">' + temp + ' °C</text>' +
        '<path d="M45 36l110 40" stroke="#3d5f63" stroke-width="7" stroke-linecap="round"/><path d="M50 38l100 36" stroke="#8fc9e0" stroke-width="3" stroke-linecap="round"/>' +
        (phase === 1 ? '<circle class="lp-drop" cx="160" cy="84" r="2.5" fill="#7fc6e8"/>' : '') +
        '<path d="M148 88h26v20a4 4 0 0 1-4 4h-18a4 4 0 0 1-4-4z" fill="#e8f7fb" stroke="#3d5f63" stroke-width="2"/>' +
        (collected ? '<path d="M150 ' + (110 - collected) + 'h22v' + (collected - 2) + 'a2 2 0 0 1-2 2h-18a2 2 0 0 1-2-2z" fill="#bfe3f2"/>' : '') + '</svg>';
    }
    function draw(temp, coll) {
      var html = head('Distillation', 'Heat the mixture. The liquid that boils off is cooled in the condenser and collected.') + '<div class="lp-rig-box">' + rig(temp == null ? 25 : temp, coll || 0) + '</div>';
      if (phase === 0) html += '<div class="lp-tools"><button class="btn" data-dist="heat">Heat the mixture</button></div>';
      else if (phase === 2) {
        html += '<div class="lp-clue"><b>Collected at ' + it.bp + ' °C.</b><br>' + it.clue + '</div>';
        html += result || ('<p class="lp-q">Which class of compound was collected?</p>' + answerHtml(opts));
      }
      var m = H.openModal(html, result ? [{ label: 'Distil another', onClick: distil }, { label: 'Close', cls: 'alt' }] : [{ label: 'Close', cls: 'alt' }]);
      m.classList.add('lp-modal');
      var hb = m.querySelector('[data-dist="heat"]');
      if (hb) hb.addEventListener('click', function () {
        phase = 1; H.sfx.hint && H.sfx.hint();
        var t0 = Date.now(), dur = 1800;
        (function tick() {
          if (!document.querySelector('#modal .lp-rig')) return;   // closed
          var k = Math.min(1, (Date.now() - t0) / dur);
          var svgBox = document.querySelector('#modal .lp-rig-box'); if (svgBox) svgBox.innerHTML = rig(Math.round(25 + (it.bp - 25) * k), Math.round(14 * k));
          if (k < 1) requestAnimationFrame(tick); else { phase = 2; draw(it.bp, 14); }
        })();
      });
      m.querySelectorAll('[data-ans]').forEach(function (b) { b.addEventListener('click', function () {
        var c = b.getAttribute('data-ans'), ok = c === it.cls;
        (ok ? H.sfx.match : H.sfx.bad)();
        result = '<div class="lp-result ' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? 'Correct!' : 'Not quite.') + '</b> It was <b>' + it.name + '</b> (' + fmt(it.f) + ', boiling point ' + it.bp + ' °C). Class of compound: <b>' + name(it.cls) + '</b>.<p class="lp-why">' + it.why + '</p></div>';
        draw(it.bp, 14);
      }); });
    }
    draw();
  }

  /* ---------------------------------------------------------------- structure pictures (condensed / skeletal / expanded) */
  var STYLE_NAME = { condensed: 'Condensed formula', skeletal: 'Skeletal formula', expanded: 'Expanded structural formula' };
  function structHtml(it, style, o) {
    o = o || {};
    var pic = style === 'condensed' ? '<div class="lp-cond">' + fmt(it.f) + '</div>' : style === 'expanded' ? it.exp : MV.svg(it.mol, { width: 300, height: 170, maxBond: 44, marks: o.marks, hot: o.hot, title: it.name });
    return '<div class="lp-struct s-' + style + (o.hot ? ' hot' : '') + '">' + pic + '</div><p class="lp-style">' + STYLE_NAME[style] + '</p>';
  }
  function mark(i, color) { return [{ atoms: [i], color: color || '#d8a32b' }]; }

  /* ---------------------------------------------------------------- 4. naming station (chalkboard) */
  var NAME_TIP = [
    [/phenol$/, 'An –OH joined straight to a benzene ring is <b>phenol</b>.'],
    [/oic acid$/, 'The suffix <b>-oic acid</b> means a carboxylic acid (–COOH). The COOH carbon is carbon 1.'],
    [/oate$/, 'Esters are named <b>alkyl alkanoate</b>: first the part from the alcohol (the alkyl group on the O), then the part from the acid (-oate, counting its C=O carbon).'],
    [/oyl chloride$/, 'The suffix <b>-oyl chloride</b> means an acyl chloride (–COCl). The C=O carbon is carbon 1.'],
    [/amide$/, 'The suffix <b>-amide</b> means an amide (–CONH<sub>2</sub>). The C=O carbon is counted in the chain.'],
    [/nitrile$/, 'The suffix <b>-nitrile</b> means a nitrile (–C≡N). The carbon of the C≡N is counted in the chain.'],
    [/ol$/, 'The suffix <b>-ol</b> means an alcohol. The number shows which carbon has the –OH; number the chain so it is as low as possible.'],
    [/al$/, 'The suffix <b>-al</b> means an aldehyde (–CHO). The CHO carbon is always carbon 1, so no number is needed.'],
    [/one$/, 'The suffix <b>-one</b> means a ketone (C=O inside the chain). The number shows where the C=O is, as low as possible.'],
    [/yne$/, 'The suffix <b>-yne</b> means a C≡C triple bond. The number is the first carbon of the triple bond, as low as possible.'],
    [/ene$/, 'The suffix <b>-ene</b> means a C=C double bond. The number is the first carbon of the double bond, as low as possible.'],
    [/oxy/, 'Ethers are named <b>alkoxyalkane</b>: the smaller group becomes the alkoxy part (e.g. methoxy), the longer chain is the alkane.'],
    [/^(\d,?)*-?(\d-)?(chloro|bromo)/, 'Halogens are written as prefixes (chloro-, bromo-) with the number of the carbon they are on.'],
    [/benzene$/, 'A benzene ring with an alkyl group is named <b>alkylbenzene</b>, e.g. methylbenzene.'],
    [/ane$/, 'The suffix <b>-ane</b> means only single bonds. Find the longest chain, then name the branches (methyl-, ethyl-) with their positions.']];
  function nameTip(n) { for (var i = 0; i < NAME_TIP.length; i++) if (NAME_TIP[i][0].test(n)) return NAME_TIP[i][1]; return ''; }
  function naming() {
    var it = rnd(LD.naming), style = rnd(['condensed', 'skeletal', 'expanded']), opts = shuffle(it.wrong.concat([it.name])), result = '';
    function draw() {
      var html = head('Naming station', 'What is the IUPAC name of this compound?') + '<div class="lp-board">' + structHtml(it, style) + '</div>';
      html += result || '<div class="lp-opts names">' + opts.map(function (n) { return '<button class="lp-opt" data-nm="' + n + '">' + n + '</button>'; }).join('') + '</div>';
      var m = H.openModal(html, result ? [{ label: 'Next compound', onClick: naming }, { label: 'Close', cls: 'alt' }] : [{ label: 'Close', cls: 'alt' }]);
      m.classList.add('lp-modal');
      m.querySelectorAll('[data-nm]').forEach(function (b) { b.addEventListener('click', function () {
        var ok = b.getAttribute('data-nm') === it.name; (ok ? H.sfx.match : H.sfx.bad)();
        result = '<div class="lp-result ' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? 'Correct!' : 'Not quite.') + '</b> It is <b>' + it.name + '</b> (' + fmt(it.f) + ').<p class="lp-why">' + nameTip(it.name) + '</p></div>';
        draw();
      }); });
    }
    draw();
  }

  /* ---------------------------------------------------------------- 5. carbon classifier (magnifying glass) */
  var DEG = ['', 'primary (1°)', 'secondary (2°)', 'tertiary (3°)', 'quaternary (4°)'];
  function carbon() {
    var C = LD.carbon, chain = Math.random() < 0.5, it, at, k, choices, q, why;
    if (chain) {
      it = rnd(C.chains);
      var cs = []; it.deg.forEach(function (d, i) { if (d >= 1) cs.push(i); });
      at = rnd(cs); k = it.deg[at]; choices = [1, 2, 3, 4];
      q = 'Is the circled carbon primary, secondary, tertiary or quaternary?';
      why = 'The circled carbon is bonded to <b>' + k + '</b> other carbon atom' + (k > 1 ? 's' : '') + ', so it is ' + DEG[k] + '. (1 C = primary, 2 = secondary, 3 = tertiary, 4 = quaternary.)';
    } else {
      it = rnd(C.groups); at = it.at; k = it.k; choices = [1, 2, 3];
      var g = it.grp === 'alcohol' ? 'alcohol' : it.grp === 'haloalkane' ? 'haloalkane' : 'amine';
      q = 'Is this ' + g + ' primary, secondary or tertiary?';
      why = it.grp === 'amine' ? 'For an <b>amine</b>, count the carbon atoms joined to the <b>nitrogen</b>: ' + k + ', so it is ' + DEG[k] + '. (This is different from alcohols and haloalkanes!)'
        : 'For ' + aan(g) + ' ' + g + ', look at the carbon joined to the ' + (g === 'alcohol' ? '–OH' : 'halogen') + ': it is bonded to <b>' + k + '</b> other carbon atom' + (k > 1 ? 's' : '') + ', so it is ' + DEG[k] + '.';
    }
    var result = '';
    function draw() {
      var html = head('Carbon classifier', chain ? 'Look closely at the circled carbon.' : 'Look at the circled atom.') + '<div class="lp-board light">' + structHtml(it, 'skeletal', { marks: mark(at) }) + '</div>';
      html += '<p class="lp-q">' + q + '</p>';
      html += result || '<div class="lp-opts">' + choices.map(function (c) { return '<button class="lp-opt" data-k="' + c + '">' + DEG[c] + '</button>'; }).join('') + '</div>';
      var m = H.openModal(html, result ? [{ label: 'Next', onClick: carbon }, { label: 'Close', cls: 'alt' }] : [{ label: 'Close', cls: 'alt' }]);
      m.classList.add('lp-modal');
      m.querySelectorAll('[data-k]').forEach(function (b) { b.addEventListener('click', function () {
        var ok = +b.getAttribute('data-k') === k; (ok ? H.sfx.match : H.sfx.bad)();
        result = '<div class="lp-result ' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? 'Correct!' : 'Not quite.') + '</b> ' + it.name + ' (' + fmt(it.f) + ').<p class="lp-why">' + why + '</p></div>';
        draw();
      }); });
    }
    draw();
  }

  /* ---------------------------------------------------------------- 6. mirror test (chiral carbon / cis–trans) */
  function mirror() {
    var M = LD.mirror, result = '', picked = null;
    if (Math.random() < 0.6) {
      var it = rnd(M.chiral);
      var drawC = function () {
        var html = head('Mirror test: chiral carbon', 'A chiral carbon has four different groups joined to it.') +
          '<div class="lp-board light">' + structHtml(it, 'skeletal', result ? { marks: it.at >= 0 ? mark(it.at, '#2e8b3a') : null } : { hot: true }) + '</div>';
        if (!result) html += '<p class="lp-q">Tap the chiral carbon – or say there is none.</p><div class="lp-tools"><button class="btn small alt" data-none="1">No chiral carbon</button></div>';
        else html += result;
        var m = H.openModal(html, result ? [{ label: 'Next', onClick: mirror }, { label: 'Close', cls: 'alt' }] : [{ label: 'Close', cls: 'alt' }]);
        m.classList.add('lp-modal');
        function answer(i) {
          var ok = i === it.at; (ok ? H.sfx.match : H.sfx.bad)();
          result = '<div class="lp-result ' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? 'Correct!' : 'Not quite.') + '</b> ' + it.name + ' (' + fmt(it.f) + ') ' +
            (it.at >= 0 ? 'has one chiral carbon (circled), so it has two optical isomers.' : 'has no chiral carbon.') + '<p class="lp-why">' + it.why + '</p></div>';
          drawC();
        }
        m.querySelectorAll('[data-atom]').forEach(function (c) { c.addEventListener('click', function () { answer(+c.getAttribute('data-atom')); }); });
        var nb = m.querySelector('[data-none]'); if (nb) nb.addEventListener('click', function () { answer(-1); });
      };
      drawC();
    } else {
      var ct = rnd(M.cistrans), style = rnd(['condensed', 'skeletal']);
      var drawT = function () {
        var html = head('Mirror test: cis–trans', 'Cis–trans isomers need each carbon of the C=C to have two different groups.') + '<div class="lp-board light">' + structHtml(ct, style) + '</div>';
        html += '<p class="lp-q">Does ' + ct.name + ' have cis–trans isomers?</p>';
        html += result || '<div class="lp-opts"><button class="lp-opt" data-yes="1">Yes</button><button class="lp-opt" data-yes="0">No</button></div>';
        var m = H.openModal(html, result ? [{ label: 'Next', onClick: mirror }, { label: 'Close', cls: 'alt' }] : [{ label: 'Close', cls: 'alt' }]);
        m.classList.add('lp-modal');
        m.querySelectorAll('[data-yes]').forEach(function (b) { b.addEventListener('click', function () {
          var ok = (b.getAttribute('data-yes') === '1') === ct.yes; (ok ? H.sfx.match : H.sfx.bad)();
          result = '<div class="lp-result ' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? 'Correct!' : 'Not quite.') + '</b> ' + (ct.yes ? 'Yes' : 'No') + ' – ' + ct.name + ' (' + fmt(ct.f) + ').<p class="lp-why">' + ct.why + '</p></div>';
          drawT();
        }); });
      };
      drawT();
    }
  }

  /* ---------------------------------------------------------------- plushie quiz (1 in 3 taps) */
  var PQ_GIFT_CHANCE = 0.5, PQ_GIFT_MIN = 10, PQ_GIFT_MAX = 25;   // half of the right answers earn 10–25 coins
  function plushQuiz(id) {
    var s = BY[id], an = PL.ANIMALS[id], kinds = [];
    if (id !== 'alkane') kinds.push('fg');
    if (id !== 'phenol') kinds.push('gf');
    if (s.ex && s.ex[0]) kinds.push('ex');
    var kind = rnd(kinds), pool = D.SERIES.filter(function (x) { return x.id !== id && (kind !== 'fg' || x.id !== 'alkane') && (kind !== 'gf' || x.id !== 'phenol'); });
    var others = shuffle(pool).slice(0, 3), opts = shuffle(others.concat([s]));
    function val(x) { return kind === 'fg' ? fmt(x.fg) : kind === 'gf' ? fmt(x.gf) : fmt(x.ex[0][0]); }
    var q = kind === 'fg' ? 'What is my functional group?' : kind === 'gf' ? 'What is my general formula?' : 'Which compound is one of my family?';
    var result = '';
    function draw() {
      var html = '<div class="lp-pq-pic"><svg viewBox="0 0 100 100" width="90" height="90">' + PL.plush(id) + '</svg></div>' +
        '<h2>' + (an ? 'The ' + an.name.toLowerCase() + '’s quiz' : 'Plushie quiz') + '</h2><p class="small-note">I’m the plushie of ' + s.name.toLowerCase() + 's.</p><p class="lp-q">' + q + '</p>';
      html += result || '<div class="lp-opts">' + opts.map(function (x) { return '<button class="lp-opt" data-pq="' + x.id + '">' + val(x) + '</button>'; }).join('') + '</div>';
      var m = H.openModal(html, [{ label: result ? 'Thanks!' : 'Close', cls: result ? '' : 'alt' }]);
      m.classList.add('lp-modal', 'lp-pq');
      m.querySelectorAll('[data-pq]').forEach(function (b) { b.addEventListener('click', function () {
        var ok = b.getAttribute('data-pq') === id; (ok ? H.sfx.match : H.sfx.bad)();
        var ans = kind === 'fg' ? 'My functional group is ' + fmt(s.fg) + (H.FG_NAME[id] ? ' (' + H.FG_NAME[id] + ')' : '') + '.' :
          kind === 'gf' ? 'My general formula is ' + fmt(s.gf) + '.' : fmt(s.ex[0][0]) + ' (' + s.ex[0][1] + ') is one of the ' + s.name.toLowerCase() + 's.';
        var gift = ok && Math.random() < PQ_GIFT_CHANCE ? PQ_GIFT_MIN + Math.floor(Math.random() * (PQ_GIFT_MAX - PQ_GIFT_MIN + 1)) : 0;   // sometimes a right answer earns coins
        if (gift) H.addCoins(gift);
        result = '<div class="lp-result ' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? 'Yes, well done!' : 'Not quite.') + '</b> ' + ans + '</div>' +
          (gift ? '<div class="lp-gift">' + H.ico('coin') + '<span>The ' + (an ? an.name.toLowerCase() : 'plushie') + ' gives you <b>' + gift + ' coins</b>!</span></div>' : '');
        draw();
      }); });
    }
    draw();
  }

  root.LabPlay = {
    init: function (h) { H = h; }, plushLayer: plushLayer, attach: attach, card: card, onCardClick: onCardClick, open: open,
    needData: needData, plushQuiz: plushQuiz, nameTip: nameTip,
    classify: classify, chainOk: chainOk, canAdd: canAdd, formula: formula, tipFor: function (id) { return tipFor(id); }, state: st
  };
})(window);
