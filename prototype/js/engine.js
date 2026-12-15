/* =====================================================================
   CHEMISTRY SHEEP – GAME ENGINE (pure logic, no DOM)
   ---------------------------------------------------------------------
   Board geometry: x is counted in half tiles (a tile is 2 wide) and
   y in quarter tiles (a tile is TH = 4 high). Inside each horizontal
   "band", layer k sits k·step lower than layer k-1 (and odd layers are
   shifted half a tile sideways). step 2 = the roomy layout where the top
   half of every card shows; step 1 = the compact layout used when the
   board would not fit the screen: layers are stacked deeper (more Z)
   so the board stays short and never needs scrolling. A tile is free
   only when no board tile covers it.
   ===================================================================== */
(function (root) {
  'use strict';

  var DATA = root.CHEM_DATA || (typeof require !== 'undefined' ? require('./data.js') : null);
  var TYPES = ['fg', 'gf', 'ex', 'name'];
  var TRAY_SIZE = 7;

  /* ---------- Mode settings (edit here to rebalance) ---------- */
  /* Every series appears only once per board (no repeats). undos: -1 = unlimited. */
  var MODES = {
    easy:     { id: 'easy',     label: 'Easy',     series: 6,  repeats: 0, layers: 3, maxHeld: 4, undos: -1, hints: 3, shuffles: 1 },
    medium:   { id: 'medium',   label: 'Medium',   series: 9,  repeats: 0, layers: 4, maxHeld: 5, undos: -1, hints: 3, shuffles: 1 },
    /* Battle (1 vs 1): both players get the same 7-series board; no boss, no ? blocks */
    battle:   { id: 'battle',   label: 'Battle',   series: 7,  repeats: 0, layers: 3, maxHeld: 5, undos: -1, hints: 3, shuffles: 1 },
    /* Beginner: 3 series, and each set is only Name + Functional group + Example (3 cards) */
    beginner: { id: 'beginner', label: 'Beginner', series: 3,  repeats: 0, layers: 2, maxHeld: 4, undos: -1, hints: 3, shuffles: 1, types: ['name', 'fg', 'ex'] },
    hard:     { id: 'hard',     label: 'Hard',     series: 13, repeats: 0, layers: 4, maxHeld: 6, undos: -1, hints: 3, shuffles: 1, pattern: 'mirror' },
    /* Extreme = Hard plus "?" blocks that must be answered before the cards under them can be picked */
    extreme:  { id: 'extreme',  label: 'Extreme',  series: 17, repeats: 0, layers: 4, maxHeld: 6, undos: -1, hints: 3, shuffles: 1, questions: 8, pattern: ['mirror', 'rings'] },
    practice: { id: 'practice', label: 'Practice', series: 2,  repeats: 0, layers: 2, maxHeld: 4, undos: -1, hints: 3, shuffles: 1 }
  };
  var UNDO_TIME_PENALTY_MS = 20000, UNDO_SCORE_PENALTY = 10;
  var UNLOCK_WINS = 3;
  /* "?" blocks: each question has a time limit; a wrong (or timed-out) answer adds time; too many wrong ends the round */
  var Q_TIME_LIMIT_MS = 120000, Q_WRONG_PENALTY_MS = 30000, Q_MAX_WRONG = 4;
  var SCORE_PER_SET = 100, STREAK_STEP = 25, STREAK_MAX = 100;

  /* ---------- Board shapes: return true if a tile centred at (u,v) on layer k is allowed.
     u = horizontal position 0..1, v = vertical position 0..1. Add new shapes here. ---------- */
  /* Every shape is one solid block (no gaps). u,v run 0..1 across the board. */
  var SHAPES = {
    square:  { label: 'Square',  fn: function () { return true; } },
    diamond: { label: 'Diamond', fn: function (u, v) { return Math.abs(u - 0.5) + Math.abs(v - 0.5) * 0.9 <= 0.62; } },
    pyramid: { label: 'Pyramid', fn: function (u, v, k) { return Math.abs(u - 0.5) <= 0.16 + 0.4 * v - 0.05 * k; } },
    circle:  { label: 'Circle',  fn: function (u, v) { var dx = (u - 0.5) / 0.55, dy = (v - 0.5) / 0.62; return dx * dx + dy * dy <= 1; } },
    hexagon: { label: 'Hexagon', fn: function (u, v) { return Math.abs(u - 0.5) <= 0.56 - Math.max(0, Math.abs(v - 0.5) - 0.2) * 0.9; } },
    flask:   { label: 'Flask',   fn: function (u, v) { return Math.abs(u - 0.5) <= (v < 0.3 ? 0.2 : 0.2 + (v - 0.3) / 0.7 * 0.36); } }
  };
  var THEMES = ['lab', 'minimal', 'garden', 'notebook'];

  /* ---------- Random helpers (seeded, so a board can be reproduced) ---------- */
  function rngFrom(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function pick(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }
  function weightedPick(opts, rng) {
    var total = 0, i;
    for (i = 0; i < opts.length; i++) total += opts[i].w;
    var r = rng() * total;
    for (i = 0; i < opts.length; i++) { r -= opts[i].w; if (r <= 0) return opts[i]; }
    return opts[opts.length - 1];
  }

  /* ---------- Geometry ---------- */
  var TH = 4;
  function overlap(a, b) { return a.x < b.x + 2 && b.x < a.x + 2 && a.y < b.y + TH && b.y < a.y + TH; }
  function overlapsTopStrip(upper, lower, step) { // lower's visible top strip: [x,x+2) x [y,y+step)
    step = step || 2;
    return upper.x < lower.x + 2 && lower.x < upper.x + 2 && upper.y < lower.y + step && lower.y < upper.y + TH;
  }

  function genSlots(cols, B, layers, mask, step) {
    step = step || 2;
    var gridW = cols * 2, s = TH + (layers - 1) * step, slots = [];
    for (var b = 0; b < B; b++) {
      var v = (b + 0.5) / B, prevLayer = [];
      for (var k = 0; k < layers; k++) {
        var cur = [], xs = [];
        for (var x = k % 2; x + 2 <= gridW; x += 2) xs.push(x);
        var ok = xs.filter(function (x) { return mask((x + 1) / gridW, v, k); });
        if (k === 0 && ok.length < 2) {                 // keep every row at least 2 wide so the shape stays solid
          ok = xs.slice().sort(function (p, q) { return Math.abs(p + 1 - gridW / 2) - Math.abs(q + 1 - gridW / 2); }).slice(0, 2);
        }
        ok.forEach(function (x) {
          if (k > 0 && !prevLayer.some(function (p) { return Math.abs(p.x - x) < 2; })) return;
          var sl = { x: x, y: b * s + k * step, layer: k, band: b };
          cur.push(sl); slots.push(sl);
        });
        prevLayer = cur;
      }
    }
    return slots;
  }

  /* roomy layout picked by shape (aspect = wanted height / width) */
  function roomyPlan(count, layers, maxCols, mask, aspect) {
    var s = TH + (layers - 1) * 2, best = null;
    for (var cols = 4; cols <= Math.max(4, maxCols); cols++) {
      var found = 0;
      for (var B = 1; B <= 40 && found < 2; B++) {
        var cap = genSlots(cols, B, layers, mask, 2).length;
        if (cap < count) continue;
        found++;
        var ratio = (B * s / 2 * 0.78) / (2 * cols);
        var score = Math.abs(Math.log(ratio / aspect)) + 2 * (cap - count) / count;
        if (!best || score < best.score) best = { cols: cols, B: B, score: score, layers: layers, step: 2 };
      }
    }
    return best;
  }
  /* height of a plan in tiles (before pruning) */
  function planRows(p) { return p.B * (TH + (p.layers - 1) * p.step) / TH; }
  /* fitRows = how many tile-heights fit on the screen. Keep the roomy layout when it fits,
     otherwise stack more layers more tightly (same tile size) until the board fits. */
  function fitPlan(count, layers, maxCols, mask, fitRows, aspect) {
    var roomy = roomyPlan(count, layers, maxCols, mask, aspect || fitRows * 0.78 / Math.max(4, maxCols));
    if (planRows(roomy) <= fitRows) return roomy;
    var best = null, cols = Math.max(4, maxCols);
    for (var L = layers; L <= 24; L++) {
      for (var step = 2; step >= 1; step--) {
        for (var B = 1; B <= 40; B++) {
          if (genSlots(cols, B, L, mask, step).length < count) continue;
          var p = { cols: cols, B: B, layers: L, step: step };
          if (planRows(p) <= fitRows) return p;
          if (!best || planRows(p) < planRows(best)) best = p;
          break;
        }
      }
    }
    return best;
  }

  /* Mixed-pattern board (Extreme): every layer is a different pattern (checkerboard, frame, cross,
     diamond, diagonals, corners, scatter…), shifted by part of a tile, all inside the space that fits
     the screen. Layers overlap irregularly instead of in neat rows, so far fewer cards are free at once. */
  var PATTERNS = {
    checker:  function (i, j) { return (i + j) % 2 === 0; },
    checker2: function (i, j) { return (i + j) % 2 === 1; },
    frame:    function (i, j, n, m) { return i === 0 || j === 0 || i === n - 1 || j === m - 1; },
    cross:    function (i, j, n, m) { return Math.abs(i - (n - 1) / 2) < 1 || Math.abs(j - (m - 1) / 2) < 1; },
    diamond:  function (i, j, n, m) { return Math.abs(i - (n - 1) / 2) / Math.max(1, (n - 1) / 2) + Math.abs(j - (m - 1) / 2) / Math.max(1, (m - 1) / 2) <= 1.01; },
    diagA:    function (i, j) { return (i - j + 30) % 3 === 0; },
    diagB:    function (i, j) { return (i + j) % 3 === 1; },
    columns:  function (i) { return i % 2 === 0; },
    rows:     function (i, j) { return j % 2 === 1; },
    corners:  function (i, j, n, m) { return (i < 2 || i >= n - 2) && (j < 2 || j >= m - 2); },
    centre:   function (i, j, n, m) { return i > 0 && j > 0 && i < n - 1 && j < m - 1; },
    xshape:   function (i, j, n, m) { var u = i / Math.max(1, n - 1), v = j / Math.max(1, m - 1); return Math.abs(u - v) < 0.26 || Math.abs(u + v - 1) < 0.26; },
    scatter:  function (i, j, n, m, r) { return r() < 0.5; }
  };
  function patternSlots(count, cols, fitRows, rng) {
    // keep the area small enough that the cards pile up about 8–9 layers deep (that is what makes it hard)
    var maxRows = Math.max(2, Math.floor(fitRows - 0.25)), target = Math.ceil(count / 4.5);
    var nCols = Math.min(cols, Math.max(4, Math.ceil(Math.sqrt(target)))), nRows = Math.min(maxRows, Math.max(2, Math.ceil(target / nCols)));
    if (nRows * nCols < target) nCols = Math.min(cols, Math.ceil(target / nRows));
    var Wh = Math.min(cols * 2, nCols * 2 + 1), Hq = nRows * TH + 2, slots = [], names = Object.keys(PATTERNS), last = '';
    for (var k = 0; slots.length < count && k < 60; k++) {
      var sx = k ? Math.floor(rng() * 2) : 0, sy = k ? Math.floor(rng() * TH) : 0;
      var n = Math.floor((Wh - sx) / 2), m = Math.floor((Hq - sy) / TH);
      if (n < 1 || m < 1) continue;
      var name = 'full';
      if (k) { do { name = pick(names, rng); } while (name === last); }
      last = name;
      for (var j = 0; j < m; j++) for (var i = 0; i < n; i++)
        if (name === 'full' || PATTERNS[name](i, j, n, m, rng)) slots.push({ x: sx + 2 * i, y: sy + TH * j, layer: k, band: 0 });
    }
    return slots.length >= count ? { slots: slots, layers: k } : null;
  }

  /* ---- tidy, left-right symmetric boards for Hard and Extreme (style = 'mirror' | 'rings') ---- */
  function symTrim(slots, count) {        // remove from the top layer in mirrored pairs so the board stays symmetric
    var cx = Math.max.apply(null, slots.map(function (a) { return a.x + 2; })) / 2;
    while (slots.length > count) {
      var top = Math.max.apply(null, slots.map(function (a) { return a.layer; }));
      var layer = slots.filter(function (a) { return a.layer === top && !slots.some(function (o) { return o.layer > a.layer && overlap(a, o); }); });
      if (!layer.length) layer = slots.filter(function (a) { return a.layer === top; });
      // outermost first, bottom first
      layer.sort(function (a, b) { return Math.abs(b.x + 1 - cx) - Math.abs(a.x + 1 - cx) || b.y - a.y; });
      var v = layer[0], need = slots.length - count;
      var mate = layer.filter(function (o) { return o !== v && o.y === v.y && Math.abs((o.x + 1) - (2 * cx - v.x - 1)) < 0.01; })[0];
      if (mate && need >= 2) { slots.splice(slots.indexOf(mate), 1); slots.splice(slots.indexOf(v), 1); }
      else {
        var mid = layer.filter(function (o) { return Math.abs(o.x + 1 - cx) < 0.01; }).sort(function (a, b) { return b.y - a.y; })[0];
        slots.splice(slots.indexOf(mid || v), 1);
      }
    }
    return slots;
  }
  function rect(slots, layer, x0, y0, n, m, keep) {
    for (var j = 0; j < m; j++) for (var i = 0; i < n; i++) if (!keep || keep(i, j, n, m)) slots.push({ x: x0 + 2 * i, y: y0 + TH * j, layer: layer, band: 0 });
  }
  var SYM = {
    checker:  function (i, j) { return (i + j) % 2 === 0; },
    frame:    function (i, j, n, m) { return i === 0 || j === 0 || i === n - 1 || j === m - 1; },
    cross:    function (i, j, n, m) { return Math.abs(i - (n - 1) / 2) < 1 || Math.abs(j - (m - 1) / 2) < 1; },
    diamond:  function (i, j, n, m) { return Math.abs(i - (n - 1) / 2) / Math.max(1, (n - 1) / 2) + Math.abs(j - (m - 1) / 2) / Math.max(1, (m - 1) / 2) <= 1.01; },
    columns:  function (i, j, n) { return i % 2 === 0; },
    rows:     function (i, j) { return j % 2 === 0; },
    xshape:   function (i, j, n, m) { var u = i / Math.max(1, n - 1), v = j / Math.max(1, m - 1); return Math.abs(u - v) < 0.26 || Math.abs(u + v - 1) < 0.26; },
    corners:  function (i, j, n, m) { return (i < 2 || i >= n - 2) && (j < 2 || j >= m - 2); }
  };
  function styledSlots(style, count, cols, rows, rng) {
    rows = Math.max(2, Math.min(rows, Math.floor(count / (1.6 * cols))));   // fill the height but stay at least ~1.6 layers deep, so ? blocks and covered cards exist
    var slots = [], k, n = cols, m = rows;
    if (style === 'mirror') {
      rect(slots, 0, 0, 0, n, m);
      var names = Object.keys(SYM), last = '';
      for (k = 1; slots.length < count && k < 30; k++) {
        var odd = k % 2 === 1, name; do { name = pick(names, rng); } while (name === last); last = name;
        if (odd) rect(slots, k, 1, 2, n - 1, m - 1, SYM[name]); else rect(slots, k, 0, 0, n, m, SYM[name]);
      }
    } else if (style === 'pyramid') {
      var pile = Math.min(8, Math.floor(count / 9)), body = count - pile * 2;   // two fanned piles at the bottom
      var pm = m - 2;
      for (k = 0; slots.length < body && k < 12; k++) {
        var nn = n - k, mm = pm - k; if (nn < 1 || mm < 1) break;
        rect(slots, k, k, k * 2, nn, mm);
      }
      symTrim(slots, body);
      var baseY = pm * TH + 2;
      for (var q = 0; q < pile; q++) {
        slots.push({ x: 0, y: baseY + q, layer: q, band: 1 });
        slots.push({ x: n * 2 - 2, y: baseY + q, layer: q, band: 1 });
      }
    } else {   // rings: full block, then frames and inner blocks, each shifted half a tile
      for (k = 0; slots.length < count && k < 20; k++) {
        var inset = Math.floor(k / 2), sh = k % 2;
        var n2 = n - inset * 2 - sh, m2 = m - inset * 2 - sh;
        if (n2 < 1 || m2 < 1) break;
        rect(slots, k, inset * 2 + sh, inset * TH + sh * 2, n2, m2, sh ? SYM.frame : null);
      }
    }
    if (slots.length < count) return style === 'mirror' ? null : styledSlots('mirror', count, cols, rows, rng);
    return { style: style, slots: symTrim(slots, count), layers: 1 + Math.max.apply(null, slots.map(function (a) { return a.layer; })) };
  }

  function buildLayout(count, layers, maxCols, shapeName, rng, aspect, fitRows, pattern) {
    if (!SHAPES[shapeName]) shapeName = 'square';
    var mask = SHAPES[shapeName].fn;
    var style = Array.isArray(pattern) ? pick(pattern, rng) : pattern;
    // tidy styles fill the width and may run about a third of a screen past the bottom (a short scroll)
    var pat = style && fitRows ? (typeof style === 'string' ? styledSlots(style, count, Math.max(4, maxCols), Math.max(3, Math.round(fitRows * 1.3)), rng) : patternSlots(count, Math.max(4, maxCols), fitRows, rng)) : null;
    var best = pat ? { step: 1, layers: pat.layers } : fitRows ? fitPlan(count, layers, maxCols, mask, fitRows, aspect) : roomyPlan(count, layers, maxCols, mask, aspect || 1.2);
    if (!pat && fitRows && planRows(best) > fitRows && shapeName !== 'square') {   // this shape is too tall for the screen: use a plain block
      var sq = fitPlan(count, layers, maxCols, SHAPES.square.fn, fitRows, aspect);
      if (planRows(sq) < planRows(best)) { best = sq; shapeName = 'square'; mask = SHAPES.square.fn; }
    }
    var slots = pat ? pat.slots : genSlots(best.cols, best.B, best.layers, mask, best.step);
    // prune down to the exact count: take from the top layers first so the outline keeps its shape
    while (slots.length > count) {
      var cands = slots.filter(function (a) {
        return !slots.some(function (o) { return o.layer > a.layer && overlap(a, o); });
      });
      var opts = cands.map(function (c) { return { w: Math.pow(c.layer + 1, 3), c: c }; });
      var victim = weightedPick(opts, rng).c;
      slots.splice(slots.indexOf(victim), 1);
    }
    var minX = Infinity, minY = Infinity, maxX = 0, maxY = 0;
    slots.forEach(function (a) { minX = Math.min(minX, a.x); minY = Math.min(minY, a.y); maxX = Math.max(maxX, a.x + 2); maxY = Math.max(maxY, a.y + TH); });
    slots.forEach(function (a, i) { a.x -= minX; a.y -= minY; a.id = i; });
    return { gridW: maxX - minX, gridH: maxY - minY, slots: slots, step: best.step, layers: best.layers, shape: shapeName, pattern: !!pat, style: pat && typeof style === 'string' ? pat.style || style : null };
  }

  function computeCoveredBy(slots) {
    return slots.map(function (a) {
      var list = [];
      slots.forEach(function (b, j) { if (b.layer > a.layer && overlap(a, b)) list.push(j); });
      return list;
    });
  }

  /* A random order in which tiles can legally be removed (tops first). */
  function removalOrder(ids, coveredBy, rng) {
    var remaining = {}, order = [];
    ids.forEach(function (i) { remaining[i] = true; });
    var left = ids.length;
    while (left > 0) {
      var free = ids.filter(function (i) {
        return remaining[i] && coveredBy[i].every(function (j) { return !remaining[j]; });
      });
      var c = pick(free, rng);
      order.push(c); remaining[c] = false; left--;
    }
    return order;
  }

  /* ---------- Card sets ---------- */
  function makeInstance(series, exIndex, instId, types) {
    var cards = {};
    (types || TYPES).forEach(function (t) {
      var text = t === 'name' ? series.name : t === 'fg' ? series.fg : t === 'gf' ? series.gf : series.ex[exIndex][0];
      cards[t] = { series: series.id, type: t, text: text, inst: instId,
                   exName: t === 'ex' ? series.ex[exIndex][1] : null };
    });
    return { id: instId, series: series.id, cards: cards };
  }

  /* Cards with identical text for the same card type are interchangeable between series. */
  var KEY_CACHE = null;
  function cardKeys(card) {
    if (!KEY_CACHE) {
      KEY_CACHE = {};
      DATA.SERIES.forEach(function (s) {
        var add = function (t, txt) { var k = t + '|' + txt; (KEY_CACHE[k] = KEY_CACHE[k] || []); if (KEY_CACHE[k].indexOf(s.id) < 0) KEY_CACHE[k].push(s.id); };
        add('fg', s.fg); add('gf', s.gf); add('name', s.name);
        s.ex.forEach(function (e) { add('ex', e[0]); });
      });
    }
    return KEY_CACHE[card.type + '|' + card.text] || [card.series];
  }

  /* Assign cards to a removal order so that following that order never
     holds more than `maxHeld` cards in the tray -> board is solvable.  */
  function assignCards(order, openInit, unopenedInit, heldInit, maxHeld, rng, tries, traySize, types) {
    tries = tries || 400; traySize = traySize || TRAY_SIZE; types = types || TYPES;
    for (var attempt = 0; attempt < tries; attempt++) {
      var sets = openInit.map(function (o) { return { cards: o.cards, missing: o.missing.slice() }; });
      var un = shuffled(unopenedInit, rng);
      var held = heldInit, map = {}, failed = false;
      for (var p = 0; p < order.length; p++) {
        var opts = [];
        var anyOne = sets.some(function (st) { return st.missing.length === 1; });
        sets.forEach(function (st) {
          st.missing.forEach(function (t) {
            var completes = st.missing.length === 1, nh = held + 1;
            if (completes) { if (nh <= traySize) opts.push({ w: 4, st: st, t: t }); return; }
            if (nh > maxHeld) return;
            if (nh === maxHeld && !(anyOne || st.missing.length === 2)) return;
            opts.push({ w: 1.6, st: st, t: t });
          });
        });
        if (un.length && held + 1 <= maxHeld && (held + 1 < maxHeld || anyOne)) {
          opts.push({ w: 1.2 + (maxHeld - held) * 0.15, isNew: true });
        }
        if (!opts.length) { failed = true; break; }
        var o = weightedPick(opts, rng), pos = order[p];
        if (o.isNew) {
          var inst = un.pop(), t0 = pick(types, rng);
          map[pos] = inst.cards[t0];
          sets.push({ cards: inst.cards, missing: types.filter(function (t) { return t !== t0; }) });
          held++;
        } else {
          map[pos] = o.st.cards[o.t];
          o.st.missing.splice(o.st.missing.indexOf(o.t), 1);
          held++;
          if (o.st.missing.length === 0) { held -= types.length; sets.splice(sets.indexOf(o.st), 1); }
        }
      }
      if (!failed && !un.length && !sets.length) return map;
    }
    return null;
  }

  function sequentialAssign(order, instances, types) {
    var map = {}, i = 0;
    instances.forEach(function (inst) { (types || TYPES).forEach(function (t) { map[order[i++]] = inst.cards[t]; }); });
    return map;
  }

  /* ---------- Game state ---------- */
  function newGame(opts) {
    opts = opts || {};
    var base = MODES[opts.mode] || MODES.easy, mode = {};
    Object.keys(base).forEach(function (k) { mode[k] = base[k]; });
    // optional rule changes (used by Today's Experiment)
    if (opts.noHelp) { mode.undos = 0; mode.hints = 0; mode.shuffles = 0; }
    if (opts.questions != null) mode.questions = opts.questions;
    if (opts.repeats != null) mode.repeats = opts.repeats;
    if (opts.types) mode.types = opts.types;   // PROTOTYPE: the guided tutorial uses Beginner's 3 card types
    var traySize = opts.traySize || TRAY_SIZE;
    mode.maxHeld = Math.min(mode.maxHeld, traySize - 1);
    var seed = opts.seed != null ? opts.seed : Math.floor(Math.random() * 1e9);
    var rng = rngFrom(seed);
    var cols = opts.cols || 5;

    var chosen = opts.seriesIds
      ? DATA.SERIES.filter(function (s) { return opts.seriesIds.indexOf(s.id) >= 0; })
      : shuffled(DATA.SERIES, rng).slice(0, mode.series);
    var repeatIds = shuffled(chosen, rng).slice(0, mode.repeats).map(function (s) { return s.id; });
    var types = mode.types || TYPES;
    var instances = [], instId = 0;
    chosen.forEach(function (s) {
      var first = Math.floor(rng() * s.ex.length);
      instances.push(makeInstance(s, first, instId++, types));
      if (repeatIds.indexOf(s.id) >= 0) instances.push(makeInstance(s, (first + 1) % s.ex.length, instId++, types));
    });

    var qCount = mode.questions || 0;
    var count = instances.length * types.length + qCount;
    var shape = opts.shape || pick(Object.keys(SHAPES), rng);
    var theme = opts.theme || pick(THEMES, rng);
    var layout = buildLayout(count, mode.layers, cols, shape, rng, opts.aspect, opts.fitRows, opts.boardStyle || mode.pattern);
    var coveredBy = computeCoveredBy(layout.slots);
    var allIds = layout.slots.map(function (s) { return s.id; });
    var order = removalOrder(allIds, coveredBy, rng);
    // "?" blocks take slots that cover other tiles (preferring higher layers), so they really block cards
    var qIds = {};
    if (qCount) {
      var cand = shuffled(allIds.filter(function (i) { return layout.slots[i].layer > 0; }), rng)
        .sort(function (a, b) { return layout.slots[b].layer - layout.slots[a].layer; });
      var spread = [];  // avoid two ? blocks on the same spot of neighbouring layers
      for (var ci = 0; ci < cand.length && spread.length < qCount; ci++) {
        var a = layout.slots[cand[ci]];
        if (!spread.some(function (j) { var b = layout.slots[j]; return Math.abs(a.x - b.x) < 3 && Math.abs(a.y - b.y) < 6; })) spread.push(cand[ci]);
      }
      for (ci = 0; ci < cand.length && spread.length < qCount; ci++) if (spread.indexOf(cand[ci]) < 0) spread.push(cand[ci]);
      spread.forEach(function (i) { qIds[i] = true; });
    }
    var cardOrder = order.filter(function (i) { return !qIds[i]; });
    var map = assignCards(cardOrder, [], instances, 0, mode.maxHeld, rng, 400, traySize, types) || sequentialAssign(cardOrder, instances, types);
    Object.keys(qIds).forEach(function (i) { map[i] = { series: null, type: 'q', text: '?' }; });
    if (opts.nameIt) Object.keys(map).forEach(function (i) { if (map[i].type === 'ex') map[i] = { series: map[i].series, type: 'ex', text: map[i].exName, exName: map[i].exName }; });

    var uid = 0;
    var tiles = layout.slots.map(function (sl) {
      var c = map[sl.id];
      return { id: sl.id, slot: sl, card: { uid: uid++, series: c.series, type: c.type, text: c.text, exName: c.exName }, where: 'board' };
    });

    return {
      mode: mode.id, cfg: mode, seed: seed, theme: theme, shape: layout.shape, cols: cols,
      gridW: layout.gridW, gridH: layout.gridH, step: layout.step, layers: layout.layers, pattern: layout.pattern, style: layout.style,
      tiles: tiles, coveredBy: coveredBy, tray: [], solutionOrder: order, traySize: traySize, types: types,
      qTotal: qCount, qWrong: 0, qRight: 0, qMaxWrong: Q_MAX_WRONG, timeLimitMs: opts.timeLimitMs || 0, lossReason: null,
      seriesIds: chosen.map(function (s) { return s.id; }),
      undosLeft: mode.undos, timePenaltyMs: 0, hintsLeft: mode.hints, shufflesLeft: mode.shuffles,
      undosUsed: 0, hintsUsed: 0, shufflesUsed: 0,
      score: 0, streak: 0, bestStreak: 0, setsCleared: 0, totalSets: instances.length, picks: 0,
      status: 'playing', rngState: Math.floor(rng() * 1e9)
    };
  }

  function isFree(state, id) {
    return state.tiles[id].where === 'board' &&
      state.coveredBy[id].every(function (j) { return state.tiles[j].where !== 'board'; });
  }
  function boardCount(state) { return state.tiles.filter(function (t) { return t.where === 'board'; }).length; }

  /* Look for 4 tray cards (one of each type) from the same series. */
  function findMatch(state, preferId) {
    var trayTiles = state.tray.map(function (id) { return state.tiles[id]; });
    var candidates = [];
    if (preferId != null) cardKeys(state.tiles[preferId].card).forEach(function (s) { candidates.push(s); });
    trayTiles.forEach(function (t) { cardKeys(t.card).forEach(function (s) { if (candidates.indexOf(s) < 0) candidates.push(s); }); });
    for (var c = 0; c < candidates.length; c++) {
      var s = candidates[c], chosen = [];
      for (var k = 0; k < state.types.length; k++) {
        var t = state.types[k], found = null;
        if (preferId != null && state.tiles[preferId].card.type === t && cardKeys(state.tiles[preferId].card).indexOf(s) >= 0 && state.tray.indexOf(preferId) >= 0) found = preferId;
        for (var i = 0; found == null && i < trayTiles.length; i++) {
          if (trayTiles[i].card.type === t && cardKeys(trayTiles[i].card).indexOf(s) >= 0) found = trayTiles[i].id;
        }
        if (found == null) break;
        chosen.push(found);
      }
      if (chosen.length === state.types.length) return { series: s, ids: chosen };
    }
    return null;
  }

  function pickTile(state, id) {
    if (state.status !== 'playing') return { ok: false, reason: 'over' };
    if (!state.tiles[id] || state.tiles[id].where !== 'board') return { ok: false, reason: 'gone' };
    if (!isFree(state, id)) return { ok: false, reason: 'covered' };
    if (state.tiles[id].card.type === 'q') return { ok: false, reason: 'question' };
    if (state.tray.length >= state.traySize) return { ok: false, reason: 'full' };
    state.tiles[id].where = 'tray';
    state.tray.push(id);
    state.picks++;
    var res = { ok: true, matched: null, gained: 0 };
    var m = findMatch(state, id);
    if (m) {
      m.ids.forEach(function (mid) { state.tiles[mid].where = 'gone'; state.tray.splice(state.tray.indexOf(mid), 1); });
      state.setsCleared++;
      state.streak++;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      var bonus = Math.min(STREAK_STEP * (state.streak - 1), STREAK_MAX);
      res.gained = SCORE_PER_SET + bonus;
      res.bonus = bonus;
      state.score += res.gained;
      res.matched = m;
    }
    if (boardCount(state) === 0 && state.tray.length === 0) state.status = 'won';
    else if (state.tray.length >= state.traySize) { state.status = 'lost'; state.lossReason = 'tray'; }
    res.status = state.status;
    return res;
  }

  /* Answer the question on a free "?" block. Right: the block disappears. Wrong: +30 s, block stays. */
  function answerQuestion(state, id, correct) {
    if (state.status !== 'playing') return { ok: false, reason: 'over' };
    var t = state.tiles[id];
    if (!t || t.card.type !== 'q' || !isFree(state, id)) return { ok: false, reason: 'notFree' };
    if (correct) {
      t.where = 'gone'; state.qRight++;
      if (boardCount(state) === 0 && state.tray.length === 0) state.status = 'won';
      return { ok: true, correct: true, status: state.status };
    }
    state.qWrong++; state.streak = 0;
    state.timePenaltyMs += Q_WRONG_PENALTY_MS;
    if (state.qWrong >= state.qMaxWrong) { state.status = 'lost'; state.lossReason = 'questions'; }
    return { ok: true, correct: false, timeAdded: Q_WRONG_PENALTY_MS, status: state.status };
  }
  /* Countdown rounds (Today's Experiment): call with the elapsed time */
  function checkTimeLimit(state, elapsedMs) {
    if (state.status === 'playing' && state.timeLimitMs && elapsedMs >= state.timeLimitMs) { state.status = 'lost'; state.lossReason = 'time'; return true; }
    return false;
  }

  /* Undo: send a tray card back to its exact original slot.
     Unlimited, but each undo adds 20 s to the time and takes 10 points (score never drops below 0). */
  function undoTile(state, id) {
    if (state.status !== 'playing') return { ok: false, reason: 'over' };
    if (state.cfg.undos >= 0 && state.undosLeft <= 0) return { ok: false, reason: 'noUndos' };
    var idx = state.tray.indexOf(id);
    if (idx < 0) return { ok: false, reason: 'notInTray' };
    state.tray.splice(idx, 1);
    state.tiles[id].where = 'board';
    if (state.cfg.undos >= 0) state.undosLeft--;
    state.undosUsed++; state.streak = 0;
    var lost = Math.min(UNDO_SCORE_PENALTY, state.score);
    state.score -= lost;
    state.timePenaltyMs += UNDO_TIME_PENALTY_MS;
    return { ok: true, scoreLost: lost, timeAdded: UNDO_TIME_PENALTY_MS };
  }

  /* ---------- Coin power-ups (no time or score penalty) ---------- */
  /* Put tray cards back on their own board spots (they were free when picked, so they are free again). */
  function returnToBoard(state, ids) {
    ids.forEach(function (id) {
      var i = state.tray.indexOf(id);
      if (i >= 0) { state.tray.splice(i, 1); state.tiles[id].where = 'board'; }
    });
    return { ok: true, ids: ids };
  }
  /* 50/50 Scanner: the two tray cards least likely to complete a set of 4
     (fewest partners already in the tray, then fewest partners free on the board). */
  function scannerPick(state) {
    if (state.status !== 'playing' || !state.tray.length) return [];
    var freeIds = state.tiles.filter(function (t) { return t.where === 'board' && isFree(state, t.id); }).map(function (t) { return t.id; });
    var rated = state.tray.map(function (id, pos) {
      var c = state.tiles[id].card, best = 0;
      cardKeys(c).forEach(function (k) {
        var inTray = {}, onBoard = {};
        state.tray.forEach(function (o) { var oc = state.tiles[o].card; if (o !== id && cardKeys(oc).indexOf(k) >= 0 && oc.type !== c.type) inTray[oc.type] = 1; });
        freeIds.forEach(function (o) { var oc = state.tiles[o].card; if (cardKeys(oc).indexOf(k) >= 0 && oc.type !== c.type) onBoard[oc.type] = 1; });
        best = Math.max(best, Object.keys(inTray).length * 10 + Object.keys(onBoard).length);
      });
      return { id: id, chance: best, pos: pos };
    });
    rated.sort(function (a, b) { return a.chance - b.chance || a.pos - b.pos; });
    return rated.slice(0, 2).map(function (r) { return r.id; });
  }
  function useScanner(state) {
    var ids = scannerPick(state);
    if (!ids.length) return { ok: false, reason: 'empty' };
    returnToBoard(state, ids);
    return { ok: true, ids: ids };
  }
  /* Safety Shield: the tray just filled up – send the last card back and keep playing. */
  function rescueTray(state) {
    if (state.status !== 'lost' || state.lossReason !== 'tray' || !state.tray.length) return { ok: false };
    var last = state.tray[state.tray.length - 1];
    returnToBoard(state, [last]);
    state.status = 'playing'; state.lossReason = null;
    return { ok: true, id: last };
  }

  /* Hint (Dec 2026): first look for the missing cards of the set in the tray that is closest to complete –
     anywhere on the board. If such a card is free, point at it; if it is buried, point at the free card on top of it
     (state.hintInfo says which). Otherwise fall back to the old "best free card" heuristic. */
  function coverChain(state, id) {   // every board tile that (directly or indirectly) sits on top of id
    var seen = {}, out = [], stack = [id];
    while (stack.length) {
      var cur = stack.pop();
      state.coveredBy[cur].forEach(function (j) { if (!seen[j] && state.tiles[j].where === 'board') { seen[j] = 1; out.push(j); stack.push(j); } });
    }
    return out;
  }
  function findHint(state) {
    state.hintInfo = null;
    var have = {};   // series -> { type: true } in the tray
    state.tray.forEach(function (id) { var c = state.tiles[id].card; cardKeys(c).forEach(function (k) { (have[k] = have[k] || {})[c.type] = true; }); });
    var series = Object.keys(have).sort(function (x, y) { return Object.keys(have[y]).length - Object.keys(have[x]).length; });
    var room = state.traySize - state.tray.length;
    function helpsTray(t) { return cardKeys(t.card).some(function (k) { return have[k] && !have[k][t.card.type]; }); }
    var bestDig = null;
    for (var i = 0; i < series.length; i++) {
      var k = series[i], n = Object.keys(have[k]).length;
      if (bestDig && n < bestDig.n) break;   // a closer set already has a card to dig out
      var need = state.tiles.filter(function (t) { return t.where === 'board' && t.card.type !== 'q' && !have[k][t.card.type] && cardKeys(t.card).indexOf(k) >= 0; });
      var freeNeed = need.filter(function (t) { return isFree(state, t.id); });
      if (freeNeed.length) { state.hintInfo = { kind: 'take', id: freeNeed[0].id, completes: n === state.types.length - 1 }; return freeNeed[0].id; }
      need.forEach(function (t) {
        var chain = coverChain(state, t.id), tops = chain.filter(function (j) { return isFree(state, j); });
        if (!tops.length) return;
        var top = tops.filter(function (j) { return helpsTray(state.tiles[j]); })[0];
        if (top == null) { if (room <= 1) return; top = tops[0]; }   // nearly full tray: only dig through cards that fit the tray
        if (!bestDig || chain.length < bestDig.depth) bestDig = { n: n, id: top, target: t.id, depth: chain.length };
      });
    }
    if (bestDig) { state.hintInfo = { kind: 'dig', id: bestDig.id, target: bestDig.target }; return bestDig.id; }
    var id = findHintFree(state);
    if (id != null) state.hintInfo = { kind: 'free', id: id };
    return id;
  }
  /* the old heuristic: the best free tile to pick next */
  function findHintFree(state) {
    var trayTypes = {};
    state.tray.forEach(function (id) {
      var c = state.tiles[id].card;
      cardKeys(c).forEach(function (s) { (trayTypes[s] = trayTypes[s] || {})[c.type] = true; });
    });
    var freeAll = state.tiles.filter(function (t) { return isFree(state, t.id); });
    var free = freeAll.filter(function (t) { return t.card.type !== 'q'; });
    var qFree = freeAll.filter(function (t) { return t.card.type === 'q'; });
    if (!free.length) return qFree.length ? qFree[0].id : null;
    var best = null, bestScore = -1;
    free.forEach(function (t) {
      var sc = 0;
      cardKeys(t.card).forEach(function (s) {
        var have = trayTypes[s] ? Object.keys(trayTypes[s]).length : 0;
        var v;
        if (have && !trayTypes[s][t.card.type]) v = have === state.types.length - 1 ? 1000 : 50 + have * 10;
        else if (!have) {
          var sameFree = {};
          free.forEach(function (o) { if (o.id !== t.id && cardKeys(o.card).indexOf(s) >= 0 && o.card.type !== t.card.type) sameFree[o.card.type] = true; });
          v = 5 + Object.keys(sameFree).length * 6;
        } else v = 1;
        sc = Math.max(sc, v);
      });
      if (sc > bestScore || (sc === bestScore && Math.random() < 0.5)) { bestScore = sc; best = t; }
    });
    if (bestScore < 10 && qFree.length) return qFree[0].id;   // nothing useful to pick: open a ? block instead
    return best ? best.id : null;
  }
  function useHint(state) {
    if (state.status !== 'playing' || state.hintsLeft <= 0) return null;
    var id = findHint(state);
    if (id != null) { state.hintsLeft--; state.hintsUsed++; }
    return id;
  }

  /* Shuffle: re-deal the cards still on the board (positions stay), keeping it solvable. */
  function shuffleBoard(state) {
    if (state.status !== 'playing' || state.shufflesLeft <= 0) return { ok: false };
    var rng = rngFrom(state.rngState + state.picks * 7919 + state.shufflesUsed * 104729);
    var boardIds = state.tiles.filter(function (t) { return t.where === 'board' && t.card.type !== 'q'; }).map(function (t) { return t.id; });
    if (boardIds.length < 2) return { ok: false };
    // rebuild groups per series (tray cards first so they join open groups)
    var bySeries = {};
    state.tiles.forEach(function (t) {
      if (t.where === 'gone' || t.card.type === 'q') return;
      var g = (bySeries[t.card.series] = bySeries[t.card.series] || { fg: [], gf: [], ex: [], name: [] });   // unused types stay empty
      if (t.where === 'tray') g[t.card.type].unshift({ card: t.card, inTray: true });
      else g[t.card.type].push({ card: t.card, inTray: false });
    });
    var open = [], unopened = [];
    Object.keys(bySeries).forEach(function (s) {
      var g = bySeries[s], n = g.fg.length;
      for (var i = 0; i < n; i++) {
        var cards = {}, missing = [], anyTray = false;
        state.types.forEach(function (t) { var e = g[t][i]; cards[t] = e.card; if (e.inTray) anyTray = true; else missing.push(t); });
        if (anyTray) open.push({ cards: cards, missing: missing }); else unopened.push({ cards: cards });
      }
    });
    // ? blocks can always be answered once free, so plan through them: a card under a ? block
    // must wait for every card that sits on top of that block.
    function effCov(i, seen) {
      var out = [];
      state.coveredBy[i].forEach(function (j) {
        if (state.tiles[j].where !== 'board' || seen[j]) return;
        seen[j] = true;
        if (state.tiles[j].card.type === 'q') effCov(j, seen).forEach(function (k) { if (out.indexOf(k) < 0) out.push(k); });
        else if (out.indexOf(j) < 0) out.push(j);
      });
      return out;
    }
    var cov = state.coveredBy.map(function (list, i) { return effCov(i, {}); });
    var order = removalOrder(boardIds, cov, rng);
    var map = assignCards(order, open, unopened, state.tray.length, Math.min(6, state.traySize - 1), rng, 600, state.traySize, state.types);
    var guaranteed = !!map;
    if (!map) { // no solvable deal exists from here: plain random shuffle
      var cards = shuffled(boardIds.map(function (id) { return state.tiles[id].card; }), rng);
      map = {}; boardIds.forEach(function (id, i) { map[id] = cards[i]; });
    }
    boardIds.forEach(function (id) { state.tiles[id].card = map[id]; });
    state.shufflesLeft--; state.shufflesUsed++;
    return { ok: true, guaranteed: guaranteed, order: guaranteed ? order : null };
  }

  var api = {
    MODES: MODES, UNDO_TIME_PENALTY_MS: UNDO_TIME_PENALTY_MS, UNDO_SCORE_PENALTY: UNDO_SCORE_PENALTY, SHAPES: SHAPES, THEMES: THEMES, TYPES: TYPES, TRAY_SIZE: TRAY_SIZE, UNLOCK_WINS: UNLOCK_WINS,
    rngFrom: rngFrom, buildLayout: buildLayout, computeCoveredBy: computeCoveredBy, removalOrder: removalOrder,
    returnToBoard: returnToBoard, scannerPick: scannerPick, useScanner: useScanner, rescueTray: rescueTray,
    assignCards: assignCards, overlap: overlap, TH: TH, overlapsTopStrip: overlapsTopStrip, cardKeys: cardKeys,
    newGame: newGame, isFree: isFree, pickTile: pickTile, undoTile: undoTile, findMatch: findMatch,
    findHint: findHint, useHint: useHint, shuffleBoard: shuffleBoard, boardCount: boardCount,
    answerQuestion: answerQuestion, checkTimeLimit: checkTimeLimit,
    Q_TIME_LIMIT_MS: Q_TIME_LIMIT_MS, Q_WRONG_PENALTY_MS: Q_WRONG_PENALTY_MS, Q_MAX_WRONG: Q_MAX_WRONG
  };
  root.ChemEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
