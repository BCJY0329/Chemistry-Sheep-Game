/* =====================================================================
   ORGO-GO! – DRAW IT! marking
   Gemini (js/vision.js) only turns the player's drawing into SMILES.
   This file marks it with RDKit (loaded on demand from vendor/rdkit) using
   the same rules that tools/draw_build.py used to check every question,
   and writes the explanation shown when an answer is wrong.
   Exposes window.OrgoDraw (and module.exports for the Node tests).
   ===================================================================== */
(function (root) {
  'use strict';
  var Q = root.DRAWQ || {};
  var R = null, loading = null, PATT = null;

  /* ---------- RDKit ---------- */
  function setRDKit(r) { R = r; PATT = null; }
  function loadRDKit(base) {
    if (R) return Promise.resolve(R);
    if (loading) return loading;
    base = base || '../vendor/rdkit/';
    loading = new Promise(function (res, rej) {
      function go() {
        root.initRDKitModule({ locateFile: function () { return base + 'RDKit_minimal.wasm'; } })
          .then(function (r) { R = r; res(r); }, rej);
      }
      if (root.initRDKitModule) return go();
      var s = document.createElement('script'); s.src = base + 'RDKit_minimal.js';
      s.onload = go; s.onerror = function () { rej(new Error('rdkit')); };
      document.head.appendChild(s);
    }).catch(function (e) { loading = null; throw e; });
    return loading;
  }
  function patt() {
    if (!PATT) PATT = Q.series.map(function (s) { return { k: s[0], q: R.get_qmol(s[2]) }; });
    return PATT;
  }

  /* ---------- molecule facts ---------- */
  function info(smi) {
    var m = R.get_mol(smi);
    if (!m || !m.is_valid()) { if (m) m.delete(); return null; }
    var j = JSON.parse(m.get_json()).molecules[0], d = JSON.parse(m.get_json()).defaults;
    var atoms = j.atoms.map(function (a) { return { z: a.z != null ? a.z : d.atom.z, h: a.impHs || 0, rad: a.nRad || 0, chg: a.chg || 0 }; });
    var bonds = (j.bonds || []).map(function (b) { return { a: b.atoms[0], b: b.atoms[1], bo: b.bo != null ? b.bo : 1 }; });
    var cnt = {}, SYM = { 1: 'H', 6: 'C', 7: 'N', 8: 'O', 9: 'F', 17: 'Cl', 35: 'Br', 53: 'I' };
    atoms.forEach(function (a) { var s = SYM[a.z] || ('Z' + a.z); cnt[s] = (cnt[s] || 0) + 1; if (a.h) cnt.H = (cnt.H || 0) + a.h; });
    var keys = (cnt.C ? ['C', 'H'] : []).concat(Object.keys(cnt).filter(function (k) { return k !== 'C' && k !== 'H'; }).sort());
    var formula = keys.filter(function (k) { return cnt[k]; }).map(function (k) { return k + (cnt[k] > 1 ? cnt[k] : ''); }).join('');
    var series = patt().filter(function (p) { var r = JSON.parse(m.get_substruct_match(p.q)); return r && r.atoms && r.atoms.length; }).map(function (p) { return p.k; });
    var rings = 0;   // rings = bonds − atoms + pieces
    var pieces = countPieces(atoms.length, bonds);
    rings = bonds.length - atoms.length + pieces;
    if (!series.length && atoms.every(function (a) { return a.z === 6; })) series = [rings ? 'cycloalkane' : 'alkane'];
    var out = {
      smiles: m.get_smiles(JSON.stringify({ doIsomericSmiles: false })), formula: formula, count: cnt, series: series,
      radicals: atoms.filter(function (a) { return a.rad; }).length, charged: atoms.some(function (a) { return a.chg; }),
      pieces: pieces, skeleton: skeleton(atoms, bonds)
    };
    m.delete();
    return out;
  }
  function countPieces(n, bonds) {
    var p = []; for (var i = 0; i < n; i++) p[i] = i;
    function f(x) { while (p[x] !== x) x = p[x] = p[p[x]]; return x; }
    bonds.forEach(function (b) { p[f(b.a)] = f(b.b); });
    var s = {}; for (i = 0; i < n; i++) s[f(i)] = 1;
    return Object.keys(s).length;
  }
  /* carbon-only graph, all bonds single (same as skeleton() in draw_build.py) */
  function skeleton(atoms, bonds) {
    var idx = [], map = {};
    atoms.forEach(function (a, i) { if (a.z === 6) { map[i] = idx.length; idx.push(i); } });
    var cb = bonds.filter(function (b) { return map[b.a] != null && map[b.b] != null; });
    var pad = function (s, n) { s = String(s); while (s.length < n) s = ' ' + s; return s; };
    var mb = '\n  OrgoGo\n\n' + pad(idx.length, 3) + pad(cb.length, 3) + '  0  0  0  0  0  0  0  0999 V2000\n' +
      idx.map(function () { return '    0.0000    0.0000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0\n'; }).join('') +
      cb.map(function (b) { return pad(map[b.a] + 1, 3) + pad(map[b.b] + 1, 3) + '  1  0\n'; }).join('') + 'M  END\n';
    var m = R.get_mol(mb); if (!m) return '';
    var s = m.get_smiles(); m.delete(); return s;
  }
  function canon(smi) { var m = R.get_mol(smi); if (!m) return null; var s = m.get_smiles(JSON.stringify({ doIsomericSmiles: false })); m.delete(); return s; }

  /* ---------- words ---------- */
  function label(k) { return (Q.labels && Q.labels[k]) || (k === 'anhydride' ? 'acid anhydride' : k); }
  function an(w) { return /^[aeiou]/i.test(w) ? 'an ' + w : 'a ' + w; }
  function isA(s) { return s.length === 1 ? 'is ' + an(label(s[0])) : 'has ' + listSeries(s) + ' groups'; }
  function listSeries(s) {
    var w = s.map(label);
    return w.length < 2 ? w.join('') : w.slice(0, -1).join(', ') + ' and ' + w[w.length - 1];
  }
  var GROUP_TIP = {
    alkane: 'An alkane has only C–C single bonds and C–H bonds, with no ring.',
    cycloalkane: 'A cycloalkane is a ring of carbons joined by single bonds.',
    alkene: 'An alkene has a C=C double bond.',
    alkyne: 'An alkyne has a C≡C triple bond.',
    arene: 'An arene has a benzene ring.',
    haloalkane: 'A haloalkane has a halogen (F, Cl, Br or I) joined to a carbon with 4 single bonds.',
    alcohol: 'An alcohol has an –OH joined to a carbon with 4 single bonds.',
    phenol: 'A phenol has an –OH joined straight to a benzene ring.',
    ether: 'An ether has an O between two carbons: C–O–C.',
    aldehyde: 'An aldehyde has –CHO: a C=O at the end of the chain, with an H on that same carbon.',
    ketone: 'A ketone has a C=O in the middle of the chain, with a carbon on both sides.',
    carboxylic: 'A carboxylic acid has –COOH: a C=O and an –OH on the same carbon.',
    ester: 'An ester has –COO– between two carbon parts: a C=O with an O–C on the same carbon.',
    amine: 'An amine has a nitrogen joined to carbon(s) and H, with no C=O next to it.',
    amide: 'An amide has –CONH–: a C=O with an N on the same carbon.',
    nitrile: 'A nitrile has –C≡N.',
    acylchloride: 'An acyl chloride has –COCl: a C=O with a Cl on the same carbon.'
  };
  var KIND_TIP = {
    chain: 'A chain isomer has the same functional group but a different carbon chain (for example, branched instead of straight).',
    positional: 'A positional isomer keeps the same carbon chain and the same functional group, but the group (or C=C) sits in a different position.',
    functional: 'A functional group isomer has the same molecular formula but belongs to a different class of compound.'
  };
  var STEM = { 1: 'meth', 2: 'eth', 3: 'prop', 4: 'but', 5: 'pent', 6: 'hex', 7: 'hept', 8: 'oct' };
  function fmlDiff(want, got, wf, gf) {
    var c1 = want.C || 0, c2 = got.C || 0, h1 = want.H || 0, h2 = got.H || 0, why = [];
    why.push('Your structure is <b>' + gf + '</b>, but the answer must be <b>' + wf + '</b>.');   // (formulas already formatted)
    if (c1 !== c2) why.push('Count the carbons: you have ' + c2 + ', it needs ' + c1 + '.');
    else if (h1 !== h2) why.push('The carbons are right but the hydrogens are not (' + h2 + ' instead of ' + h1 + '). Each C=C, C=O or ring has 2 fewer H.');
    else why.push('The other atoms (O, N or halogen) do not match. Check them.');
    return why;
  }
  function wantCounts(f) { var c = {}; f.replace(/(Cl|Br|[A-Z])(\d*)/g, function (_, e, n) { c[e] = (c[e] || 0) + (n ? +n : 1); }); return c; }

  /* ---------- isomer kind (same as isomer_kind() in draw_build.py) ---------- */
  function isomerKind(g, d) {
    if (g.formula !== d.formula) return 'notisomer';
    if (g.smiles === d.smiles) return 'same';
    if (g.series.slice().sort().join() !== d.series.slice().sort().join()) return 'functional';
    if (g.skeleton !== d.skeleton) return 'chain';
    return 'positional';
  }

  /* ---------- marking ----------
     read = { readable, structures:[{smiles, style}] } from OrgoVision.readDrawing
     answers { result: 'right'|'wrong'|'unclear', why:[html], tip, mine } */
  function mark(q, read) {
    if (!read || !read.readable || !read.structures || !read.structures.length)
      return { result: 'unclear', why: ['We could not find a structure in your picture. Use a clear photo with good light, and draw one answer.'] };
    if (read.structures.length > 1)
      return { result: 'unclear', why: ['We found ' + read.structures.length + ' structures. Please send just one answer.'] };
    var st = read.structures[0], d = info(st.smiles);
    if (!d) return { result: 'wrong', why: ['Some atoms in your structure have too many bonds. Each C needs exactly 4 bonds, O needs 2, N needs 3, and H or a halogen needs 1.'], tip: 'Count the bonds around every atom, including the H atoms.' };
    var res = { mine: d, style: st.style };
    if (d.pieces > 1) return fill(res, 'wrong', ['Your structure is in ' + d.pieces + ' separate pieces. All the atoms must be joined into one molecule.']);
    if (d.radicals) return fill(res, 'wrong', [d.radicals === 1 ? 'One atom in your structure is missing a bond (or an H).' : d.radicals + ' atoms in your structure are missing a bond (or an H).',
      'Each C needs exactly 4 bonds. Check every C for the right number of H atoms.']);
    if (d.charged) return fill(res, 'wrong', ['Your structure has a charged atom. The answer is a neutral molecule.']);

    if (q.t === 'condensed' || q.t === 'name' || q.t === 'toskel' || q.t === 'toexp') {
      var want = info(q.smi);
      if (q.t === 'toskel' && (st.style === 'condensed' || st.style === 'structural'))
        return fill(res, 'wrong', ['You drew ' + (st.style === 'condensed' ? 'a condensed' : 'an expanded') + ' formula. The question wants the <b>skeletal</b> formula: lines only, where every corner and line end is a carbon.'],
          'Draw the carbon chain as a zigzag. Do not write C or the H atoms on carbons – only O, N, halogens and the H on O or N.');
      if (q.t === 'toexp' && (st.style === 'skeletal' || st.style === 'condensed'))
        return fill(res, 'wrong', ['You drew ' + (st.style === 'skeletal' ? 'a skeletal' : 'a condensed') + ' formula. The question wants the <b>expanded</b> structural formula, with every atom written and every bond drawn, including every C–H bond.'],
          'Write each C, then draw a line to each of its H atoms and to the atoms next to it.');
      if (q.t === 'condensed' && st.style === 'skeletal')
        return fill(res, 'wrong', ['You drew a skeletal formula. The question wants the <b>condensed</b> formula, with every C and H written out, like CH<sub>3</sub>CH<sub>2</sub>…'], 'Write each carbon with its H atoms in order along the chain. Put branches in brackets.');
      if (want.smiles === d.smiles) return fill(res, 'right');
      var why = [];
      if (want.formula !== d.formula) {
        why = fmlDiff(want.count, d.count, fmt(want.formula), fmt(d.formula));
        if (q.t === 'name' && want.count.C !== d.count.C) why.push('Use the name: the stem and every branch tell you how many carbons.');
        if ((q.t === 'condensed' || q.t === 'toexp') && want.count.C !== d.count.C) why.push('In a skeletal drawing every corner and every line end is a carbon.');
        if (q.t === 'toskel' && want.count.C !== d.count.C) why.push('Count the carbons in the condensed formula: each C, including those in brackets like (CH<sub>3</sub>)<sub>2</sub>, is one corner or line end.');
      } else if (want.series.join() !== d.series.join()) {
        why.push('Your structure ' + isA(d.series) + ', but the answer ' + isA(want.series) + '.');
        why.push(GROUP_TIP[want.series[0]] || '');
      } else if (want.skeleton !== d.skeleton) {
        why.push('The atoms add up, but the carbon chain is different. Check the length of the main chain and where the branches are.');
      } else why.push('The atoms and groups are right, but something is in the wrong position. ' + (q.t === 'name' ? 'Check the numbers in the name.' : 'Check where each group or double bond is.'));
      return fill(res, 'wrong', why, q.t === 'name' ? 'Break the name into parts: the stem gives the main chain, the ending gives the group, and the numbers give the positions.' : 'Every corner and line end is a C. Give each C enough H atoms to make 4 bonds.');
    }

    if (q.t === 'formula') {
      var gf = fmt(q.gf || q.formula);
      if (q.formula !== d.formula) {
        var fw = fmlDiff(wantCounts(q.formula), d.count, fmt(q.formula), fmt(d.formula));
        if (q.gf && q.gf !== q.formula) fw[0] = gf + ' has <b>' + fmt(q.formula) + '</b> in total, but your structure is <b>' + fmt(d.formula) + '</b>.';
        return fill(res, 'wrong', fw, GROUP_TIP[q.series]);
      }
      if (d.series.length === 1 && d.series[0] === q.series) {
        var nd = q.need || {}, got;
        if (nd.nh2 && !hasNH2(st.smiles, q.series))
          return fill(res, 'wrong', [gf + ' ends in <b>NH<sub>2</sub></b>: the N has 2 H atoms' + (q.series === 'amine' ? ' and is joined to only one carbon.' : ' and is joined to the C=O.') + ' In your structure the N does not have 2 H atoms.']);
        if (nd.ketone && (got = sides(st.smiles, 'ketone')) && got.join() !== nd.ketone.join())
          return fill(res, 'wrong', [gf + ' has a ' + nd.ketone[0] + '-carbon group on one side of the C=O and a ' + nd.ketone[1] + '-carbon group on the other.',
            'Yours has ' + got[0] + ' and ' + got[1] + ' carbons on the two sides.']);
        if (nd.ester && (got = sides(st.smiles, 'ester')) && got.join() !== nd.ester.join())
          return fill(res, 'wrong', [gf + ' has ' + nd.ester[0] + ' carbon' + (nd.ester[0] > 1 ? 's' : '') + ' on the C=O side (counting the C of C=O) and ' + nd.ester[1] + ' carbon' + (nd.ester[1] > 1 ? 's' : '') + ' on the –O– side.',
            'Yours has ' + got[0] + ' on the C=O side and ' + got[1] + ' on the –O– side.']);
        return fill(res, 'right');
      }
      var w2 = d.series.indexOf(q.series) >= 0
        ? ['Your structure has the right formula, but besides the ' + label(q.series) + ' group it also has: ' + listSeries(d.series.filter(function (s) { return s !== q.series; })) + '. It should only be ' + an(label(q.series)) + '.']
        : ['Your structure has the right formula, but it ' + isA(d.series) + ', not ' + an(label(q.series)) + '.'];
      w2.push(GROUP_TIP[q.series]);
      return fill(res, 'wrong', w2);
    }

    if (q.t === 'isomer') {
      var g = info(q.smi), k = isomerKind(g, d);
      if (k === q.kind) return fill(res, 'right');
      var w3 = k === 'notisomer' ? ['Isomers have the same molecular formula. ' + fmt(q.given) + ' is <b>' + fmt(g.formula) + '</b>, but yours is <b>' + fmt(d.formula) + '</b>.']
        : k === 'same' ? ['That is the same compound as ' + fmt(q.given) + ', just drawn differently. An isomer must be a different compound.']
        : ['Yours is a <b>' + k + ' isomer</b>, not a ' + q.kind + ' isomer.'];
      w3.push(KIND_TIP[q.kind]);
      return fill(res, 'wrong', w3);
    }
    return fill(res, 'unclear', ['Unknown question']);
  }
  function fmt(f) { return String(f).replace(/(\d+)/g, '<sub>$1</sub>'); }
  var NH2Q = { amine: '[CX4,c][NX3H2]', amide: '[CX3](=O)[NX3H2]' };
  function hasNH2(smi, series) {
    var m = R.get_mol(smi), q = R.get_qmol(NH2Q[series]), r = JSON.parse(m.get_substruct_match(q));
    m.delete(); q.delete(); return !!(r && r.atoms && r.atoms.length);
  }
  /* carbons on each side of a ketone C=O (sorted), or [C=O side incl. that C, –O– side] of an ester – as sides() in draw_build.py */
  function sides(smi, kind) {
    var m = R.get_mol(smi), q = R.get_qmol(kind === 'ketone' ? '[#6][CX3](=O)[#6]' : '[CX3](=O)[OX2][#6]');
    var t = JSON.parse(m.get_substruct_match(q)).atoms, j = JSON.parse(m.get_json()).molecules[0];
    m.delete(); q.delete();
    if (!t || !t.length) return null;
    var nb = j.atoms.map(function () { return []; });
    (j.bonds || []).forEach(function (b) { nb[b.atoms[0]].push(b.atoms[1]); nb[b.atoms[1]].push(b.atoms[0]); });
    function carbons(start, block) {
      var seen = {}, todo = [start], n = 0; seen[start] = 1; block.forEach(function (x) { seen[x] = 1; });
      while (todo.length) { var a = todo.pop(); if ((j.atoms[a].z == null ? 6 : j.atoms[a].z) === 6) n++; nb[a].forEach(function (x) { if (!seen[x]) { seen[x] = 1; todo.push(x); } }); }
      return n;
    }
    return kind === 'ketone' ? [carbons(t[0], [t[1]]), carbons(t[3], [t[1]])].sort(function (a, b) { return a - b; })
      : [carbons(t[0], [t[2]]), carbons(t[3], [t[2]])];
  }
  function fill(res, result, why, tip) { res.result = result; res.why = (why || []).filter(Boolean); if (tip) res.tip = tip; return res; }

  /* RDKit picture of a structure (for "we read your drawing as" and "show answer") */
  function svg(smi, w, h) {
    var m = R && R.get_mol(smi); if (!m) return '';
    var s = m.get_svg_with_highlights(JSON.stringify({ width: w || 260, height: h || 160, bondLineWidth: 2, clearBackground: false, fixedBondLength: 34, padding: 0.1 }));
    m.delete();
    return s.replace(/<\?xml[^>]*\?>/, '').replace(/<!--[\s\S]*?-->/g, '');
  }

  /* PROTOTYPE: picture in the student's own style – expanded: every C and every H written; otherwise skeletal */
  function svgExpanded(smi, w, h) {
    var m = R && R.get_mol(smi); if (!m) return '';
    var mb = m.add_hs(); m.delete();
    var m2 = R.get_mol(mb); if (!m2) return '';
    try { m2.set_new_coords(); } catch (e) { /* keep coords */ }
    var j = JSON.parse(m2.get_json()), dz = j.defaults.atom.z, lab = {};
    j.molecules[0].atoms.forEach(function (a, i) { if ((a.z == null ? dz : a.z) === 6) lab[i] = 'C'; });
    var s = m2.get_svg_with_highlights(JSON.stringify({ width: w || 260, height: h || 180, atomLabels: lab, bondLineWidth: 2, clearBackground: false, fixedBondLength: 32, padding: 0.08, minFontSize: 14, baseFontSize: 0.7 }));
    m2.delete();
    return s.replace(/<\?xml[^>]*\?>/, '').replace(/<!--[\s\S]*?-->/g, '');
  }
  /* Gemini lists atoms {id, el, h} and bonds {a, b, order}; turn that into SMILES.
     h >= 0: exactly that many H (as written), so missing H show up as a mistake; h = -1: no H written, so they are filled in. */
  var ORGANIC = { C: 1, N: 1, O: 1, F: 1, Cl: 1, Br: 1, I: 1 };
  function graphSmiles(atoms, bonds) {
    atoms = (atoms || []).filter(function (a) { return a && a.el; });
    if (!atoms.length) return '';
    var idx = {}, A = [], nb = [];
    atoms.forEach(function (a) {
      var el = String(a.el).trim(); el = el.charAt(0).toUpperCase() + el.slice(1).toLowerCase();
      idx[a.id] = A.length; A.push({ el: el, h: a.h == null ? -1 : +a.h }); nb.push([]);
    });
    var seen = {};
    (bonds || []).forEach(function (b) {
      var i = idx[b.a], j = idx[b.b];
      if (i == null || j == null || i === j) return;
      var k = Math.min(i, j) + '-' + Math.max(i, j); if (seen[k]) return; seen[k] = 1;
      var o = Math.max(1, Math.min(3, +b.order || 1));
      nb[i].push({ j: j, o: o }); nb[j].push({ j: i, o: o });
    });
    // H written as its own atom (if Gemini listed one anyway): count it on its neighbour
    A.forEach(function (a, i) {
      if (a.el !== 'H') return;
      nb[i].forEach(function (e) { var t = A[e.j]; if (t.el !== 'H') t.h = Math.max(t.h, 0) + 1; nb[e.j] = nb[e.j].filter(function (x) { return x.j !== i; }); });
      nb[i] = [];
    });
    var vis = [], kids = A.map(function () { return []; }), ring = A.map(function () { return []; }), next = 1, done = {};
    function walk(i, from) {
      vis[i] = 1;
      nb[i].forEach(function (e) {
        if (e.j === from) return;
        var k = Math.min(i, e.j) + '-' + Math.max(i, e.j);
        if (!vis[e.j]) { done[k] = 1; kids[i].push(e); walk(e.j, i); }
        else if (!done[k]) { done[k] = 1; var d = next++ % 100; ring[e.j].push({ d: d, o: e.o, open: true }); ring[i].push({ d: d, o: e.o }); }
      });
    }
    var BS = { 1: '', 2: '=', 3: '#' };
    function digit(d) { return d < 10 ? String(d) : '%' + d; }
    function atom(a) { return ORGANIC[a.el] && a.h < 0 ? a.el : '[' + a.el + (a.h > 0 ? 'H' + (a.h > 1 ? a.h : '') : '') + ']'; }
    function write(i) {
      var s = atom(A[i]) + ring[i].map(function (r) { return (r.open ? BS[r.o] : '') + digit(r.d); }).join('');
      kids[i].forEach(function (e, n) { var part = BS[e.o] + write(e.j); s += n < kids[i].length - 1 ? '(' + part + ')' : part; });
      return s;
    }
    var parts = [];
    A.forEach(function (a, i) { if (a.el !== 'H' && !vis[i]) { walk(i, -1); parts.push(i); } });
    // ring digits must be written at the atom visited first: re-walk order is the same, so 'open' marks the earlier atom
    return parts.map(write).join('.');
  }


  /* ---------- PROTOTYPE: Guided mode (step-by-step coach). Every hint and check comes from the answer's structure (RDKit), no AI text. ---------- */
  var GUIDE_TYPES = { name: 1, condensed: 1, toskel: 1, toexp: 1 };
  function cstats(smi) {   // carbon graph: count, pieces, longest chain (no ring), ring
    var m = R.get_mol(smi); if (!m) return null;
    var j = JSON.parse(m.get_json()), mol = j.molecules[0], dz = j.defaults.atom.z; m.delete();
    var C = [], at = {}, adj = {};
    mol.atoms.forEach(function (a, i) { if ((a.z != null ? a.z : dz) === 6) { at[i] = C.length; C.push(i); adj[C.length - 1] = []; } });
    var edges = 0;
    (mol.bonds || []).forEach(function (b) { var x = at[b.atoms[0]], y = at[b.atoms[1]]; if (x != null && y != null) { adj[x].push(y); adj[y].push(x); edges++; } });
    var n = C.length, comp = [], seen = {};
    for (var i = 0; i < n; i++) if (!seen[i]) { var c = [], st = [i]; seen[i] = 1; while (st.length) { var v = st.pop(); c.push(v); adj[v].forEach(function (w) { if (!seen[w]) { seen[w] = 1; st.push(w); } }); } comp.push(c); }
    var rings = edges - n + comp.length, longest = 0;
    if (!rings && n <= 40) {   // longest path in a tree: farthest from a farthest node
      var far = function (s) { var d = {}, q = [s], last = s; d[s] = 1; while (q.length) { var v = q.shift(); last = v; adj[v].forEach(function (w) { if (!d[w]) { d[w] = d[v] + 1; q.push(w); } }); } return [last, d[last]]; };
      comp.forEach(function (c) { var a = far(c[0]); longest = Math.max(longest, far(a[0])[1]); });
    }
    return { n: n, pieces: comp.map(function (c) { return c.length; }).sort(function (a, b) { return b - a; }), rings: rings, longest: longest };
  }
  function guide(q) {
    if (!GUIDE_TYPES[q.t]) return null;
    var w = info(q.smi), c = cstats(q.smi), steps = [], t = [];
    t.push('This compound has <b>' + c.n + ' carbon atom' + (c.n > 1 ? 's' : '') + '</b>.');
    if (w.series.indexOf('arene') >= 0 || w.series.indexOf('phenol') >= 0) t.push('6 of them make a <b>benzene ring</b>' + (c.n > 6 ? '; the other ' + (c.n - 6) + ' ' + (c.n - 6 > 1 ? 'are' : 'is') + ' joined to the ring' : '') + '.');
    else if (c.rings) t.push('The carbons make a <b>ring</b>' + (c.n > c.pieces[0] ? '' : '') + '.');
    else if (c.pieces.length > 1) t.push('They are in <b>' + c.pieces.length + ' parts</b> (' + c.pieces.join(' C and ') + ' C), joined through an O or N atom. Draw the carbon parts with that O or N between them (it is faint in the demo) – the rest of the group comes in the next step.');
    else {
      var stem = STEM[c.longest], br = c.n - c.longest;
      t.push('The longest carbon chain has <b>' + c.longest + ' C</b>' + (q.t === 'name' && stem && q.name.indexOf(stem) >= 0 ? ' (<b>' + stem + '-</b> in the name = ' + c.longest + ')' : '') + '.');
      t.push(br ? 'The other <b>' + br + ' C</b> ' + (br > 1 ? 'are in branches' : 'is a branch') + (q.t === 'name' ? ' – the numbers in the name tell you which carbon they hang from' : '') + '.' : 'There are no branches: it is a straight chain.');
    }
    var arom = w.series.indexOf('arene') >= 0 || w.series.indexOf('phenol') >= 0;
    var lettersQ = q.t === 'toexp' || q.t === 'condensed';
    if (c.pieces.length > 1 && !arom && q.t !== 'condensed') t.push('');
    else t.push(arom ? 'Draw the benzene ring with its <b>3 C=C double bonds</b> (alternating), plus any other carbons. No other atoms yet.' :
      q.t === 'condensed' ? 'Write <b>only the C atoms</b> in order, with any branch in brackets – no H and no bond lines yet.' :
      lettersQ ? 'Write <b>only the C atoms</b> and join them with lines for now – no H yet.' : 'Draw <b>only the carbons</b> and the C–C bonds for now (a zigzag line is fine).');
    var W = q.t === 'condensed' ? condWalk(q) : null;
    if (W && W.chunks.length > 1) {   // condensed: one step per carbon – write the formula so far, checked carbon by carbon
      var nC = W.chunks.length, intro = 'This compound has <b>' + c.n + ' carbon atoms</b>. Write the formula one carbon at a time, from the end circled in the demo. ';
      return W.chunks.map(function (ch, k) {
        var ring = ch.text.join('').indexOf('C6H5') >= 0, last = k === nC - 1;
        var body = ring ? 'This part is the <b>benzene ring</b>. Write it as C<sub>6</sub>H<sub>5</sub>.' :
          (ch.many ? 'There are <b>' + ch.atoms.length + '</b> carbons like this here (same branch). Each one' : (k ? 'The next carbon along' : 'The first carbon')) +
          ' is joined to ' + ch.joined + ' – that is <b>' + ch.bonds + ' bond' + (ch.bonds > 1 ? 's' : '') + '</b>. A carbon always has 4 bonds, so how many H does it need? ' +
          (ch.many ? 'Same branches go in brackets with a small number after them, e.g. (CH<sub>3</sub>)<sub>2</sub>.' : /[(]/.test(ch.text.join('')) ? 'A group on this carbon goes in brackets after it.' : '') +
          (/=$/.test(ch.text.join('')) ? ' Its <b>double bond</b> to the next carbon is written as <b>=</b> straight after it.' : /≡$/.test(ch.text.join('')) ? ' Its <b>triple bond</b> to the next carbon is written as <b>≡</b> straight after it.' : '');
        return { key: 'c' + k, ck: k, final: last, title: 'Carbon ' + (k + 1) + ' of ' + nC + (last ? ' – finish' : ''),
          html: (k ? '' : intro) + body + (k ? ' Write it <b>after what you already have</b>.' : '') + (last ? ' Then check that every C has 4 bonds.' : '') };
      });
    }
    if (q.t === 'condensed') {   // condensed: always written as a real formula (CH3CH2…); step 1 is a hint, only the whole answer is checked
      t.pop();
      t.push('Start writing the formula from one end: each C with its H atoms (CH<sub>3</sub>, CH<sub>2</sub>, CH…), and any branch in brackets.');
      var fgc = w.series.filter(function (x) { return x !== 'alkane' && x !== 'cycloalkane' && x !== 'arene'; });
      if (!fgc.length) return [{ key: 'final', final: true, title: 'Write it as condensed', html: t.join(' ') + ' Check every C has 4 bonds.' }];
      return [{ key: 'start', nocheck: true, title: 'Start from one end', html: t.join(' ') },
        { key: 'fg', final: true, title: 'Add the functional group & finish', html: 'It is ' + listSeries(fgc.map(function (x) { return an(label(x)); })) + '. ' +
          fgc.map(function (x) { return GROUP_TIP[x]; }).join(' ') + ' ' + (function () { var P2 = null; try { P2 = places(q); } catch (e) { P2 = null; } var w2 = P2 ? whereText(q, P2, 'fg') : ''; return w2 ? '<span class="g-where"><b>Where?</b> ' + w2 + '</span> ' : ''; })() +
          'Finish the formula. Check every C has 4 bonds.' }];
    }
    var P = null; try { P = places(q); } catch (e) { P = null; }
    var brTxt = P ? whereText(q, P, 'branch') : '', fgTxt = P ? whereText(q, P, 'fg') : '';
    if (brTxt) { t = t.map(function (x) { return x.replace(/ – the numbers in the name tell you which carbon they hang from/, ''); }); t.splice(t.length - 1, 0, brTxt); }
    steps.push({ key: 'skel', title: 'Carbon skeleton', html: t.join(' ') });
    var fg = w.series.filter(function (x) { return x !== 'alkane' && x !== 'cycloalkane' && x !== 'arene'; });
    if (!fg.length) { var qa = R.get_qmol('C(=O)OC(=O)'), mz = R.get_mol(q.smi); try { if (JSON.parse(mz.get_substruct_match(qa)).atoms) fg.push('anhydride'); } catch (e) { /* none */ } qa.delete(); mz.delete(); }
    if (fg.length) steps.push({ key: 'fg', title: fg.length > 1 ? 'Functional groups' : 'Functional group',
      html: 'It is ' + listSeries(fg.map(function (x) { return an(label(x)); })) + '. ' +
        fg.map(function (x) { return x === 'anhydride' ? 'An acid anhydride has <b>–CO–O–CO–</b>: two C=O groups joined through one O. Here each carbon part gets a C=O on the carbon next to the middle O.' : GROUP_TIP[x]; }).join(' ') + ' ' + (fgTxt ? '<span class="g-where"><b>Where?</b> ' + fgTxt + '</span>' :
        'Add ' + (fg.length > 1 ? 'them' : 'it') + ' to your skeleton' + (q.t === 'name' ? ' – the number in the name tells you which carbon it goes on.' : ' – look at the question to see which carbon it goes on.')) });
    var last = { name: ['Finish & check', 'Check every C has 4 bonds (in a skeletal drawing the H on carbons are not drawn). Then check your whole answer.'],
      toskel: ['Write it as skeletal', 'Now make it <b>skeletal</b>: lines only, every corner and line end is a C. Write only O, N, halogens and the H on O or N.'],
      condensed: ['Write it as condensed', 'Now write it as a <b>condensed</b> formula: each C with its H atoms in order, like CH<sub>3</sub>CH<sub>2</sub>…, with branches in brackets.'],
      toexp: ['Write it as expanded', 'Now draw it <b>expanded</b>: write every C and every H, and draw every bond. Each C has exactly 4 bonds.'] }[q.t];
    if (q.t !== 'name' || !fg.length) steps.push({ key: 'final', title: last[0], html: last[1] });
    steps[steps.length - 1].final = true;
    return steps;
  }
  function radicals(smi) {   // a C with too few bonds (e.g. a formula that stops part-way)
    var m = R.get_mol(smi); if (!m) return true;
    var j = JSON.parse(m.get_json()); m.delete();
    return j.molecules.some(function (mo) { return mo.atoms.some(function (a) { return a.nRad > 0; }); });
  }
  function guideCheck(q, read, step) {   // answers { ok, why:[html] }; the final step uses the normal marking
    var steps = guide(q), sp = steps[step];
    if (/^c\d+$/.test(sp.key || '') && !sp.final) {
      var Wc = condWalk(q), want = Wc.chunks.slice(0, sp.ck + 1).map(function (x) { return x.text.join(''); }).join('');
      var norm = function (x) { return String(x || '').replace(/[\s\-–—·]/g, '').replace(/[₀-₉]/g, function (ch) { return String(ch.charCodeAt(0) - 8320); }).replace(/#/g, '≡'); };
      var got = norm((read && read.structures || []).map(function (x) { return x.text || ''; }).join(''));
      if (!read || !read.readable || !got) return { ok: false, unclear: true, why: ['We could not read any letters. Write the formula in one line, big and clear, like CH<sub>3</sub>CH<sub>2</sub>…'] };
      var sub = function (x) { return x.replace(/(\d+)/g, '<sub>$1</sub>'); };
      if (got === want || got === norm(q.ans)) return { ok: true };
      var before = Wc.chunks.slice(0, sp.ck).map(function (x) { return x.text.join(''); }).join(''), mine2 = Wc.chunks[sp.ck];
      if (/[=≡]$/.test(want) && got === want.slice(0, -1)) return { ok: false, why: ['Nearly! This carbon has a ' + (/=$/.test(want) ? 'double' : 'triple') + ' bond to the next carbon, so write <b>' + want.slice(-1) + '</b> straight after it: <b>' + sub(want) + '</b>…'] };
      if (before && got.indexOf(before) !== 0) return { ok: false, why: ['We read <b>' + sub(got) + '</b>. The part you already had should stay the same: <b>' + sub(before) + '</b>. Keep it and add this carbon after it.'] };
      return { ok: false, why: ['We read <b>' + sub(got) + '</b>. This carbon is joined to ' + mine2.joined + ' – <b>' + mine2.bonds + ' bond' + (mine2.bonds > 1 ? 's' : '') + '</b>, so it needs <b>' + (mine2.h ? mine2.h + ' H' : 'no H') + '</b>.' +
        (got.length < want.length ? ' Write this carbon after <b>' + sub(before || '…') + '</b>.' : '')] };
    }
    var finalMark = function () { var r = mark(q, read); return { ok: r.result === 'right', unclear: r.result === 'unclear', why: r.why || [], tip: r.tip, mine: r.mine }; };
    if (sp.final && sp.key !== 'fg') return finalMark();
    if (!read || !read.readable || !read.structures || !read.structures.length) return { ok: false, unclear: true, why: ['We could not find a drawing. Draw a little bigger and neater.'] };
    var smi = read.structures.map(function (x) { return x.smiles; }).join('.'), d = info(smi), w = info(q.smi);
    var txt = read.structures.map(function (x) { return x.text || ''; }).join(' ').trim();
    if (txt && (!condensedGraph(txt) || !d || d.pieces > 1 || radicals(smi))) return { ok: false, mine: d,   // a condensed formula that stops part-way
      why: ['We read <b>' + txt.replace(/(\d+)/g, '<sub>$1</sub>') + '</b> – your formula is not finished yet. Write the <b>whole formula in one line</b>, from one end of the chain to the other, with every C and its H.'] };
    if (!d) return { ok: false, why: ['Some atoms have too many bonds. Each C can have at most 4 bonds.'] };
    var dc = cstats(smi), wc = cstats(q.smi), why = [];
    if (sp.key === 'skel') {
      if (d.skeleton === w.skeleton) return { ok: true, mine: d };
      if (dc.n !== wc.n) why.push('You have <b>' + dc.n + ' C</b>, it needs <b>' + wc.n + ' C</b>.');
      else if (wc.pieces.length > 1 && dc.pieces.join() !== wc.pieces.join()) why.push('The carbons should be in ' + wc.pieces.length + ' parts: ' + wc.pieces.join(' C and ') + ' C.');
      else if (wc.rings !== dc.rings) why.push(wc.rings ? 'The carbons should make a ring.' : 'There should be no ring.');
      else if (!wc.rings && dc.longest !== wc.longest) why.push('Your longest chain has ' + dc.longest + ' C, it should have <b>' + wc.longest + ' C</b>.');
      else why.push('The number of carbons and the chain length are right, but a branch is on the wrong carbon.');
      return { ok: false, why: why, mine: d };
    }
    // functional group step: the whole structure (any style) must now match
    if (d.pieces > 1) return { ok: false, why: ['Join everything into one molecule now.'], mine: d };
    if (d.smiles === w.smiles) return sp.final ? finalMark() : { ok: true, mine: d };
    var fg = w.series.filter(function (x) { return x !== 'alkane' && x !== 'cycloalkane' && x !== 'arene'; }), mine = d.series.filter(function (x) { return x !== 'alkane' && x !== 'cycloalkane' && x !== 'arene'; });
    if (fg.slice().sort().join() !== mine.slice().sort().join()) {
      why.push(mine.length ? 'Your structure ' + isA(mine) + ', but it needs to be ' + listSeries(fg.map(function (x) { return an(label(x)); })) + '.' : 'Your structure has no functional group yet. It needs to be ' + listSeries(fg.map(function (x) { return an(label(x)); })) + '.');
      fg.forEach(function (x) { if (mine.indexOf(x) < 0) why.push(GROUP_TIP[x]); });
    } else if (d.skeleton !== w.skeleton) why.push('The group is right, but your carbon skeleton changed. Keep the skeleton from step 1.');
    else if (['O', 'N', 'Cl', 'Br', 'F', 'I'].some(function (e) { return (d.count[e] || 0) !== (w.count[e] || 0); })) why.push('The group is right, but the number of O, N or halogen atoms is not. Check the group again.');
    else if (d.formula !== w.formula && sp.final) return finalMark();
    else why.push('The group is right, but it is on the wrong carbon' + (q.t === 'name' ? ' – check the number in the name.' : '.'));
    return { ok: false, why: why, mine: d };
  }


  /* ---------- PROTOTYPE: "Show me this step" demo drawing (skeletal), built from the answer's RDKit 2D coordinates ----------
     phase 'skel': only the C–C bonds (as single lines); 'fg': skeleton shown still, the rest drawn; 'full': everything drawn.
     Returns { svg, n } – elements with class "dm" and style --d (order) are animated by the page. */
  function demo(smi, phase, letters) {   // letters: write every C (no H) – for expanded / condensed questions
    var m = R.get_mol(smi); if (!m) return null;
    var mb = m.get_molblock().split('\n'), j = JSON.parse(m.get_json()), mol = j.molecules[0], dz = j.defaults.atom.z, arom = {};
    var qb = R.get_qmol('c1ccccc1'); try { var mm = JSON.parse(m.get_substruct_matches(qb)); (Array.isArray(mm) ? mm : []).forEach(function (x) { x.atoms.forEach(function (a) { arom[a] = 1; }); }); } catch (e) { /* none */ } qb.delete(); m.delete();
    var na = +mb[3].slice(0, 3), nb = +mb[3].slice(3, 6), A = [], B = [];
    for (var i = 0; i < na; i++) { var L = mb[4 + i]; A.push({ x: +L.slice(0, 10), y: -(+L.slice(10, 20)), el: L.slice(31, 34).trim(), h: (mol.atoms[i] && mol.atoms[i].impHs) || 0 }); }
    for (i = 0; i < nb; i++) { var Lb = mb[4 + na + i]; B.push({ a: +Lb.slice(0, 3) - 1, b: +Lb.slice(3, 6) - 1, o: Math.min(3, +Lb.slice(6, 9) || 1) }); }
    var bl = B.length ? B.reduce(function (s, b) { var p = A[b.a], q = A[b.b]; return s + Math.hypot(p.x - q.x, p.y - q.y); }, 0) / B.length : 1;
    var S = 46 / bl, xs = A.map(function (a) { return a.x * S; }), ys = A.map(function (a) { return a.y * S; });
    var x0 = Math.min.apply(null, xs) - 30, y0 = Math.min.apply(null, ys) - 30, W = Math.max.apply(null, xs) - x0 + 30, H = Math.max.apply(null, ys) - y0 + 30;
    var P = A.map(function (a, k) { return { x: xs[k] - x0, y: ys[k] - y0 }; });
    var isC = function (k) { return A[k].el === 'C'; };
    // drawing order: walk the molecule from a chain end, so it is drawn like a person would
    var nbr = A.map(function () { return []; }); B.forEach(function (b, k) { nbr[b.a].push(k); nbr[b.b].push(k); });
    var start = 0; A.forEach(function (a, k) { if (isC(k) && nbr[k].filter(function (e) { var o = B[e].a === k ? B[e].b : B[e].a; return isC(o); }).length === 1 && !isC(start)) start = k; });
    if (!isC(start)) A.forEach(function (a, k) { if (isC(k) && !isC(start)) start = k; });
    var order = [], seenB = {}, seenA = {}, q = [start]; seenA[start] = 1;
    while (q.length) { var v = q.shift(); nbr[v].forEach(function (e) { if (seenB[e]) return; seenB[e] = 1; order.push(e); var o = B[e].a === v ? B[e].b : B[e].a; if (!seenA[o]) { seenA[o] = 1; q.push(o); } }); }
    B.forEach(function (b, k) { if (!seenB[k]) order.push(k); });
    var label = function (k) { var a = A[k]; if (letters) return a.el; return a.el === 'C' ? '' : a.el + (a.h ? 'H' + (a.h > 1 ? '<tspan dy="4" font-size="12">' + a.h + '</tspan>' : '') : ''); };
    var cut = function (k) { if (letters) return 11 + 4 * (A[k].el.length - 1); return isC(k) ? 0 : 10 + 4 * (A[k].el.length - 1); };   // bonds stop at the atom letter itself (the O of OH)
    var line = function (x1, y1, x2, y2, d, still) { return '<line class="' + (still ? 'dm-still' : 'dm') + '" style="--d:' + d + '" x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" pathLength="1"/>'; };
    var out = [], n = 0, labelled = {};
    // an O or N that joins two carbon parts (ester, ether, anhydride, amide…): in the skeleton step it is shown faint, so the parts make sense
    var bridge = {}; A.forEach(function (a, k) { if (!isC(k) && nbr[k].filter(function (e) { var o = B[e].a === k ? B[e].b : B[e].a; return isC(o); }).length >= 2) bridge[k] = 1; });
    var cx = P.reduce(function (s, p) { return s + p.x; }, 0) / P.length, cy = P.reduce(function (s, p) { return s + p.y; }, 0) / P.length;
    if (letters) atomLabel(start);
    order.forEach(function (k) {
      var b = B[k], p = P[b.a], r = P[b.b], dx = r.x - p.x, dy = r.y - p.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      var x1 = p.x + ux * cut(b.a), y1 = p.y + uy * cut(b.a), x2 = r.x - ux * cut(b.b), y2 = r.y - uy * cut(b.b);
      var cc = isC(b.a) && isC(b.b), ring = arom[b.a] && arom[b.b];
      var toBridge = phase === 'skel' && (bridge[b.a] || bridge[b.b]) && (isC(b.a) || isC(b.b));
      if (phase === 'skel' && !cc && !toBridge) return;
      var stillMain = (phase === 'fg' && cc) || toBridge;
      out.push(line(x1, y1, x2, y2, stillMain ? 0 : n, stillMain)); if (!stillMain) n++;
      if ((phase !== 'skel' || ring) && b.o > 1) {
        var stillX = phase === 'fg' && ring;   // extra lines of a double / triple bond, on the inside (towards the middle)
        var nx = -uy, ny = ux, mx = (p.x + r.x) / 2, my = (p.y + r.y) / 2, ccx = cx, ccy = cy;
        if (ring) { var ra = Object.keys(arom); ccx = ra.reduce(function (s2, a) { return s2 + P[a].x; }, 0) / ra.length; ccy = ra.reduce(function (s2, a) { return s2 + P[a].y; }, 0) / ra.length; }
        if ((ccx - mx) * nx + (ccy - my) * ny < 0) { nx = -nx; ny = -ny; }
        var offs = b.o === 3 ? [6, -6] : [6.5];
        offs.forEach(function (o) { var sh = cc && !letters ? 6 : 0; out.push(line(x1 + nx * o + ux * sh, y1 + ny * o + uy * sh, x2 + nx * o - ux * sh, y2 + ny * o - uy * sh, stillX ? 0 : n, stillX)); if (!stillX) n++; });
      }
      [b.a, b.b].forEach(function (a) { atomLabel(a); });
    });
    function atomLabel(a) {
      if (labelled[a]) return;
      if (isC(a) ? !letters : phase === 'skel' && !bridge[a]) return;
      labelled[a] = 1;
      var still = (letters && isC(a) && phase === 'fg') || (phase === 'skel' && bridge[a]);
      // OH, NH2…: the O / N sits exactly on the atom (where the bond ends); the H go on the side away from the bonds (HO when the bond comes from the right)
      var A0 = A[a], tx = P[a].x, anchor = 'middle', txt = label(a);
      if (!isC(a) && A0.h > 0) {
        var ux = 0; nbr[a].forEach(function (e) { var o = B[e].a === a ? B[e].b : B[e].a; ux += P[o].x - P[a].x; });
        var hw = 5.6 * A0.el.length, hs = 'H' + (A0.h > 1 ? '<tspan dy="4" font-size="12">' + A0.h + '</tspan><tspan dy="-4"></tspan>' : '');
        if (ux > 8) { txt = hs + A0.el; anchor = 'end'; tx = P[a].x + hw; }
        else { txt = A0.el + hs; anchor = 'start'; tx = P[a].x - hw; }
      }
      out.push('<text class="' + (still ? 'dm-still' : 'dm-t') + (isC(a) ? ' c' : '') + '" style="--d:' + (still ? 0 : n) + (anchor !== 'middle' ? ';text-anchor:' + anchor : '') + '" x="' + tx.toFixed(1) + '" y="' + P[a].y.toFixed(1) + '">' + txt + '</text>'); if (!still) n++;
    }
    A.forEach(function (a, k) { atomLabel(k); });
    A.forEach(function (a, k) { if (false) { out.push('<text class="dm-t" style="--d:' + n + '" x="' + P[k].x.toFixed(1) + '" y="' + P[k].y.toFixed(1) + '">' + label(k) + '</text>'); n++; } });
    return { n: n, pos: P, W: W, H: H, svg: '<svg class="demo-svg" viewBox="0 0 ' + W.toFixed(0) + ' ' + H.toFixed(0) + '" width="' + Math.min(320, W * 1.2).toFixed(0) + '">' + out.join('') + '<g class="walk"></g></svg>' };
  }


  /* ---------- PROTOTYPE: read a written condensed formula ourselves (the AI only copies the text) ----------
     e.g. CH3CH2CH2CHO, (CH3)2CHCH2OH, CH3COOCH2CH3, CH3CH=CHCH3, C6H5COCH3. Returns { atoms, bonds } for graphSmiles, or null. */
  var VAL = { C: 4, N: 3, O: 2, F: 1, Cl: 1, Br: 1, I: 1 };
  function condensedGraph(text) {
    var t = String(text || '').replace(/[\s\-–—·]/g, '').replace(/[₀-₉]/g, function (c) { return String(c.charCodeAt(0) - 8320); }).replace(/#/g, '≡');
    if (!t || /[^A-Za-z0-9()=≡]/.test(t)) return null;
    var T = t.match(/C6H5|Cl|Br|[CHONFI]|\d+|[()=≡]/g); if (!T || T.join('') !== t) return null;
    var atoms = [], bonds = [], id = 0, i = 0;
    var depthNow = 0, tokNow = -1;
    function atom(el, h) { atoms.push({ id: ++id, el: el, h: h, d: depthNow, t: tokNow }); return { id: id, el: el, h: h, used: 0 }; }
    var info = {};   // id -> {el, h, used}
    function add(el, h) { var a = atom(el, h); info[a.id] = a; return a; }
    function bond(a, b, o) { if (!a || !b) return; bonds.push({ a: a.id, b: b.id, order: o }); a.used += o; b.used += o; }
    function need(a) { return a.h < 0 ? 0 : VAL[a.el] - a.h - a.used; }   // free valence left (0 when H were not written)
    function phenyl() {   // C6H5: benzene ring; returns the ring carbon that carries the substituent
      var r = []; for (var k = 0; k < 6; k++) r.push(add('C', k ? 1 : 0));
      for (k = 0; k < 6; k++) bond(r[k], r[(k + 1) % 6], k % 2 ? 1 : 2);
      return r[0];
    }
    function num() { if (/^\d+$/.test(T[i] || '')) return +T[i++]; return 1; }
    function hs() { if (T[i] === 'H') { i++; return num(); } return -1; }
    // one group: an atom with its written H, or C6H5, or C2H5; returns {head, tail} (where the next atom joins)
    function group() {
      var tk = T[i]; tokNow = i;
      if (tk === 'C6H5') { i++; var c = phenyl(); return { head: c, tail: c }; }
      if (tk === 'H' && T[i + 1] === 'C') { tokNow = i + 1; i++; var hc = add('C', 0); i++; var h2 = hs(); hc.h = 1 + (h2 > 0 ? h2 : 0); atoms[hc.id - 1].h = hc.h; return { head: hc, tail: hc }; }
      if (!VAL[tk]) return null;
      i++;
      if (tk === 'C' && /^\d+$/.test(T[i] || '') && T[i + 1] === 'H') {   // C2H5 etc: a straight alkyl group
        var n = +T[i]; i++; i++; var hh = num(), prev = null, first = null;
        for (var k = 0; k < n; k++) { var cc = add('C', k === n - 1 ? 3 : 2); if (k === 0) first = cc; if (prev) bond(prev, cc, 1); prev = cc; }
        if (hh !== 2 * n + 1) return null;
        first.h = n === 1 ? 3 : 2; atoms[first.id - 1].h = first.h;
        return { head: first, tail: first, alkylEnd: prev };
      }
      var hw = hs(); if (hw < 0 && tk === 'C') hw = 0;   // in a condensed formula a C written without H has no H (e.g. the C of CO, COOH, CN)
      var a = add(tk, hw);
      return { head: a, tail: a };
    }
    function chain(parent, inBranch) {   // reads until ')' or end; parent: atom the chain hangs from
      var cur = parent, order = 0, lead = [], first = null, saveDepth = depthNow; depthNow = inBranch ? saveDepth + 1 : 0;
      try { return chainBody(); } finally { depthNow = saveDepth; }
      function chainBody() {
      while (i < T.length && T[i] !== ')') {
        var tk = T[i];
        if (tk === '=') { order = 2; i++; continue; }
        if (tk === '≡') { order = 3; i++; continue; }
        if (tk === '(') {   // a branch (or leading branches like (CH3)2 before the first atom)
          i++; var save = i, holder = cur;
          if (!holder) { var startI = i; var depth = 1; while (i < T.length && depth) { if (T[i] === '(') depth++; if (T[i] === ')') depth--; i++; } var cnt = num(); lead.push({ from: startI, n: cnt }); continue; }
          var j0 = i; chain(holder, true); if (T[i] !== ')') return null; i++;
          var reps = num(), j1 = i;
          for (var r = 1; r < reps; r++) { var back = i; i = j0; chain(holder, true); i = back; }
          continue;
        }
        var g = group(); if (!g) return null;
        var a = g.head;
        if (cur) {
          var o = order || 1;
          if (!order && cur.el === 'C' && (a.el === 'O' || a.el === 'N') && a.h < 0) {   // C=O / C≡N written without a bond sign
            var free = need(cur);
            if (a.el === 'O' && free >= 2) { bond(cur, a, 2); order = 0; continue; }   // carbonyl O: stays on this C
            if (a.el === 'N' && free >= 3) { bond(cur, a, 3); order = 0; continue; }   // nitrile N
          }
          bond(cur, a, o);
        }
        if (!first) first = a;
        order = 0;
        // does the chain continue from this atom? (not from OH, NH2, Cl…: they are full)
        var nextOn = a;
        if (a.el !== 'C' && a.h >= 0 && need(a) <= 0) { if (!cur) cur = a; continue; }
        if (VAL[a.el] === 1) { continue; }
        cur = nextOn;
        if (lead.length) {   // leading (CH3)2 groups hang on the first backbone atom
          var keep = i; lead.forEach(function (L) { for (var r2 = 0; r2 < L.n; r2++) { i = L.from; chain(first, true); } }); i = keep; lead = [];
        }
      }
      return first;
      }
    }
    try { chain(null, false); } catch (e) { return null; }
    if (i !== T.length || !atoms.length) return null;
    return { atoms: atoms, bonds: bonds };
  }


  /* ---------- PROTOTYPE: where things go, explained from the question (name number / condensed formula / picture) ---------- */
  var ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];
  function places(q) {
    var m = R.get_mol(q.smi); if (!m) return null;
    var j = JSON.parse(m.get_json()), mol = j.molecules[0], dz = j.defaults.atom.z; m.delete();
    var A = mol.atoms.map(function (a) { return { el: ({ 6: 'C', 7: 'N', 8: 'O', 9: 'F', 17: 'Cl', 35: 'Br', 53: 'I' })[a.z != null ? a.z : dz] || '?', h: a.impHs || 0, nb: [] }; });
    (mol.bonds || []).forEach(function (b) { var o = b.bo || 1; A[b.atoms[0]].nb.push({ j: b.atoms[1], o: o }); A[b.atoms[1]].nb.push({ j: b.atoms[0], o: o }); });
    var isC = function (k) { return A[k].el === 'C'; };
    var C = []; A.forEach(function (a, k) { if (isC(k)) C.push(k); });
    var cn = function (k) { return A[k].nb.filter(function (e) { return isC(e.j); }); };
    // groups and the chain carbon(s) they sit on
    var G = [];
    A.forEach(function (a, k) {
      if (isC(k)) return;
      var cs = a.nb.filter(function (e) { return isC(e.j); });
      if (cs.length !== 1) return;   // O or N between two carbons (ether, ester, amine…): no single place
      var c = cs[0].j, o = cs[0].o, cA = A[c];
      if (a.el === 'O' && o === 2) {
        var oh = cA.nb.some(function (e) { return A[e.j].el === 'O' && e.o === 1 && A[e.j].h === 1; });
        var or = cA.nb.some(function (e) { return A[e.j].el === 'O' && e.o === 1 && A[e.j].h === 0; });
        var nn = cA.nb.some(function (e) { return A[e.j].el === 'N'; }), cl = cA.nb.some(function (e) { return A[e.j].el === 'Cl' && e.o === 1; });
        if (or || nn || cl) return;
        G.push({ c: [c], g: oh ? 'COOH' : cA.h ? 'CHO' : 'CO' });
      } else if (a.el === 'O' && a.h === 1) {
        if (cA.nb.some(function (e) { return A[e.j].el === 'O' && e.o === 2; })) return;
        G.push({ c: [c], g: 'OH' });
      } else if (a.el === 'N' && o === 1 && a.h >= 1 && !cA.nb.some(function (e) { return A[e.j].el === 'O'; })) G.push({ c: [c], g: a.h === 2 ? 'NH2' : 'NH' });
      else if (/^(Cl|Br|F|I)$/.test(a.el) && !cA.nb.some(function (e) { return A[e.j].el === 'O'; })) G.push({ c: [c], g: a.el });
    });
    C.forEach(function (k) { A[k].nb.forEach(function (e) { if (isC(e.j) && e.o > 1 && k < e.j) G.push({ c: [k, e.j], g: e.o === 2 ? 'C=C' : 'C≡C' }); }); });
    // the main chain: the longest carbon chain that holds as many groups as possible (no rings, one piece only)
    var edges = 0; C.forEach(function (k) { edges += cn(k).length; }); edges /= 2;
    var seen = {}, st = [C[0]]; seen[C[0]] = 1; while (st.length) { var v = st.pop(); cn(v).forEach(function (e) { if (!seen[e.j]) { seen[e.j] = 1; st.push(e.j); } }); }
    if (edges !== C.length - 1 || Object.keys(seen).length !== C.length || C.length > 30) return { groups: G, chain: null, A: A };
    var ends = C.filter(function (k) { return cn(k).length <= 1; }), best = null;
    var path = function (a, b) { var prev = {}, q2 = [a]; prev[a] = -1; while (q2.length) { var v2 = q2.shift(); if (v2 === b) break; cn(v2).forEach(function (e) { if (prev[e.j] == null) { prev[e.j] = v2; q2.push(e.j); } }); } var p2 = []; for (var x = b; x !== -1 && x != null; x = prev[x]) p2.unshift(x); return p2; };
    var score = function (p2) { var on = 0; G.forEach(function (g) { if (g.c.every(function (c) { return p2.indexOf(c) >= 0; })) on++; }); return on * 1000 + p2.length; };
    if (C.length === 1) best = [C[0]];
    ends.forEach(function (a) { ends.forEach(function (b) { if (a >= b) return; var p2 = path(a, b); if (!best || score(p2) > score(best)) best = p2; }); });
    // number from the end that gives the groups (then the branches) the lowest numbers
    var locs = function (p2) { var L = []; G.forEach(function (g) { g.c.forEach(function (c) { var i = p2.indexOf(c); if (i >= 0) L.push(i + 1); }); }); return L.sort(function (x, y) { return x - y; }); };
    var brs = function (p2) { var L = []; p2.forEach(function (c, i) { cn(c).forEach(function (e) { if (p2.indexOf(e.j) < 0) L.push(i + 1); }); }); return L.sort(function (x, y) { return x - y; }); };
    var rev = best.slice().reverse(), cmp = function (x, y) { for (var i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
    var c1 = cmp(locs(rev), locs(best)); if (c1 < 0 || (c1 === 0 && cmp(brs(rev), brs(best)) < 0)) best = rev;
    var branches = [];
    best.forEach(function (c, i) { cn(c).forEach(function (e) { if (best.indexOf(e.j) >= 0) return; var n = 0, s2 = [e.j], sn = {}; sn[c] = 1; sn[e.j] = 1; while (s2.length) { var v3 = s2.pop(); n++; cn(v3).forEach(function (f) { if (!sn[f.j]) { sn[f.j] = 1; s2.push(f.j); } }); } branches.push({ at: i + 1, n: n }); }); });
    G.forEach(function (g) { g.at = g.c.map(function (c) { return best.indexOf(c) + 1; }).sort(function (x, y) { return x - y; }); });
    return { groups: G, chain: best, branches: branches, A: A };
  }
  var GNAME = { OH: '–OH', NH2: '–NH<sub>2</sub>', NH: '–NH–', Cl: '–Cl', Br: '–Br', F: '–F', I: '–I', CO: 'C=O', CHO: '–CHO', COOH: '–COOH', 'C=C': 'C=C', 'C≡C': 'C≡C' };
  var BRN = { 1: 'CH<sub>3</sub> (methyl)', 2: 'C<sub>2</sub>H<sub>5</sub> (ethyl)', 3: 'C<sub>3</sub>H<sub>7</sub> (propyl)' };
  function drawHow(g, style, at) {   // how to draw this group in the style the question asks for
    var a = at[0], b = at[1];
    var skel = { OH: 'draw a short line from that corner and write <b>OH</b> at its end', NH2: 'draw a short line from that corner and write <b>NH<sub>2</sub></b> at its end',
      Cl: 'draw a short line from that corner and write <b>Cl</b> at its end', Br: 'draw a short line from that corner and write <b>Br</b> at its end', I: 'draw a short line from that corner and write <b>I</b> at its end', F: 'draw a short line from that corner and write <b>F</b> at its end',
      CO: 'draw a <b>double line</b> from that corner to an <b>O</b>', CHO: 'draw a <b>double line</b> from that chain end to an <b>O</b> (its H is not drawn)',
      COOH: 'from that chain end draw a <b>double line to O</b> and a <b>single line to OH</b>', 'C=C': 'draw a <b>second line</b> beside the bond between corner ' + a + ' and corner ' + b,
      'C≡C': 'draw <b>three lines</b> for the bond between corner ' + a + ' and corner ' + b };
    var exp = { OH: 'bond an <b>O</b> to that C and an <b>H</b> to the O (C–O–H)', NH2: 'bond an <b>N</b> to that C, with <b>2 H</b> on the N', Cl: 'bond a <b>Cl</b> to that C', Br: 'bond a <b>Br</b> to that C', I: 'bond an <b>I</b> to that C', F: 'bond an <b>F</b> to that C',
      CO: 'draw a <b>double bond</b> from that C to an <b>O</b>', CHO: 'give that C a <b>double bond to O</b> and <b>one H</b>', COOH: 'give that C a <b>double bond to O</b> and a single bond to an <b>O–H</b>',
      'C=C': 'make the bond between C' + a + ' and C' + b + ' a <b>double bond</b>', 'C≡C': 'make the bond between C' + a + ' and C' + b + ' a <b>triple bond</b>' };
    var cond = { OH: 'in the formula that carbon is written with <b>(OH)</b> after it, e.g. CH(OH)', NH2: 'in the formula that carbon is written with <b>(NH<sub>2</sub>)</b> or NH<sub>2</sub> after it',
      Cl: 'in the formula that carbon is written with <b>Cl</b> after it, e.g. CHCl', Br: 'in the formula that carbon is written with <b>Br</b> after it, e.g. CHBr', I: 'in the formula that carbon is written with <b>I</b> after it', F: 'in the formula that carbon is written with <b>F</b> after it', CO: 'in the formula that carbon is written as <b>CO</b>',
      CHO: 'in the formula that carbon is written as <b>CHO</b>', COOH: 'in the formula that carbon is written as <b>COOH</b>', 'C=C': 'in the formula put <b>=</b> between those two carbons', 'C≡C': 'in the formula put <b>≡</b> between those two carbons' };
    var t = style === 'skel' ? skel : style === 'exp' ? exp : cond;
    return t[g] ? 'So ' + t[g] + '.' : '';
  }
  function whereText(q, P, kind) {   // kind 'fg' | 'branch'
    if (!P || !P.chain) return '';
    var n = P.chain.length, style = q.t === 'toexp' ? 'exp' : q.t === 'condensed' ? 'cond' : 'skel', out = [];
    var pos = function (at) { return at.length > 1 ? 'between carbon ' + at[0] + ' and carbon ' + at[1] : 'on carbon ' + at[0] + (n > 2 && at[0] === (n + 1) / 2 ? ' (the middle one)' : at[0] === 1 || at[0] === n ? ' (an end carbon)' : ''); };
    // written order of the main-chain carbons in a given condensed formula
    var written = null;
    if (q.t === 'toskel' && q.given) {
      var cg = condensedGraph(q.given);
      if (cg) {
        var gs = graphSmiles(cg.atoms, cg.bonds), mm = R.get_mol(gs), qm = R.get_mol(q.smi);
        if (mm && qm) { try { var mt = JSON.parse(mm.get_substruct_match(qm)); if (mt && mt.atoms) { written = {}; var k0 = 0; cg.atoms.forEach(function (a, i) { if (a.el === 'C' && a.d === 0) written[mt.atoms.indexOf(i)] = ++k0; }); } } catch (e) { written = null; } }
        if (mm) mm.delete(); if (qm) qm.delete();
      }
    }
    if (kind === 'fg') P.groups.forEach(function (g) {
      if (!g.at || g.at.some(function (x) { return !x; })) return;
      var src;
      if (q.t === 'name') {
        var nums = g.at.join(','), hasNum = new RegExp('(^|[^0-9,])' + g.at[0] + '(?![0-9])').test(q.name);
        src = hasNum ? 'In <b>' + q.name + '</b>, the number <b>' + g.at[0] + '</b> tells you where: the ' + GNAME[g.g] + ' is ' + pos(g.at) + '. Number the chain from the end nearest to it.' :
          'There is no number in <b>' + q.name + '</b> because the ' + GNAME[g.g] + ' can only go ' + pos(g.at) + '.';
      } else if (written && written[g.c[0]] && (function () { var w0 = g.c.map(function (c) { return written[c]; }).sort(function (x, y) { return x - y; }); return w0.join() === g.at.join() || w0.map(function (x) { return n + 1 - x; }).sort(function (x, y) { return x - y; }).join() === g.at.join(); })()) {
        var w = g.c.map(function (c) { return written[c]; }).sort(function (x, y) { return x - y; });
        src = 'In <b>' + q.given.replace(/(\d+)/g, '<sub>$1</sub>') + '</b>, the ' + GNAME[g.g] + ' is written ' + (w.length > 1 ? 'between the ' + ORD[w[0]] + ' and ' + ORD[w[1]] + ' C' : 'with the <b>' + ORD[w[0]] + ' C</b>') + ' of the chain, so it is ' + pos(g.at) + '.';
      } else src = (q.t === 'toskel' ? 'In the formula' : 'In the picture') + ', the ' + GNAME[g.g] + ' is ' + pos(g.at) + ' of the ' + n + '-carbon chain.';
      out.push(src + ' ' + drawHow(g.g, style, g.at));
    });
    if (kind === 'branch') {   // same-size branches together: 2,2-dimethyl = two CH3 on carbon 2
      var byN = {}; P.branches.forEach(function (b) { (byN[b.n] = byN[b.n] || []).push(b.at); });
      Object.keys(byN).forEach(function (nk) {
        var ats = byN[nk].sort(function (x, y) { return x - y; }), k = ats.length, nn = +nk, nm = nn === 1 ? 'methyl' : nn === 2 ? 'ethyl' : 'alkyl';
        var pre = ['', '', 'di', 'tri', 'tetra'][k] || '';
        var src = q.t === 'name' ? 'The <b>' + ats.join(',') + '-' + pre + nm + '</b> in the name' : q.t === 'toskel' ? 'In the formula, the bracket' + (k > 1 ? 's' : '') : 'In the picture, the branch' + (k > 1 ? 'es' : '');
        var where = ats.filter(function (x, i) { return ats.indexOf(x) === i; });
        out.push(src + ' mean' + (q.t === 'name' || k === 1 ? 's' : '') + ' ' + (k > 1 ? ['', '', 'two', 'three', 'four'][k] + ' ' : 'a ') + (BRN[nn] || nn + '-carbon') + ' branch' + (k > 1 ? 'es' : '') + ' on <b>carbon ' + ats.join(' and ').replace(/(\d) and \1( and \1)*/, '$1') + '</b>. ' +
          (style === 'skel' ? (nn === 1 ? 'Draw ' + (k > 1 ? k + ' short lines' : 'a short line') : 'Draw ' + (k > 1 ? k + ' branches' : 'a branch') + ' of ' + nn + ' lines (' + nn + ' carbons)') + ' off corner ' + where.join(' and ') + '.' :
            style === 'exp' ? 'Bond ' + (nn === 1 ? 'a C' : 'a chain of ' + nn + ' C') + ' to C' + ats.join(' and C') + '.' : 'In the formula ' + (k > 1 ? 'they go' : 'it goes') + ' in brackets after that carbon, e.g. CH(CH<sub>3</sub>).'));
      });
    }
    return out.join(' ');
  }


  /* PROTOTYPE: condensed walk-through – one piece of the formula per carbon, with the carbon it belongs to and why it has that many H */
  function condWalk(q) {
    var ans = q.ans, T = ans.match(/C6H5|Cl|Br|[CHONFI]|\d+|[()=≡]/g); if (!T) return null;
    var cg = condensedGraph(ans); if (!cg) return null;
    var gm = R.get_mol(graphSmiles(cg.atoms, cg.bonds)), qm = R.get_mol(q.smi); if (!gm || !qm) return null;
    var mt = null; try { mt = JSON.parse(gm.get_substruct_match(qm)).atoms; } catch (e) { mt = null; } gm.delete();
    if (!mt) { qm.delete(); return null; }
    var j = JSON.parse(qm.get_json()), mol = j.molecules[0], dz = j.defaults.atom.z; qm.delete();
    var EL = { 6: 'C', 7: 'N', 8: 'O', 9: 'F', 17: 'Cl', 35: 'Br', 53: 'I' };
    var A = mol.atoms.map(function (a) { return { el: EL[a.z != null ? a.z : dz], h: a.impHs || 0, nb: [] }; });
    (mol.bonds || []).forEach(function (b) { var o = b.bo || 1; A[b.atoms[0]].nb.push({ j: b.atoms[1], o: o }); A[b.atoms[1]].nb.push({ j: b.atoms[0], o: o }); });
    // graph atom (written order) -> picture atom: mt[k] is the graph atom matched to picture atom k
    var toPic = {}; mt.forEach(function (g, k) { toPic[g] = k; });
    var cIdx = []; T.forEach(function (t, i) { if (t === 'C' || t === 'C6H5') cIdx.push(i); });
    var chunks = cIdx.map(function (ci, k) {
      var from = k === 0 ? 0 : ci, to = k + 1 < cIdx.length ? cIdx[k + 1] : T.length;
      var atomsHere = []; cg.atoms.forEach(function (a, gi) { if (a.t === ci && a.el === 'C') atomsHere.push(toPic[gi]); });
      if (T[ci] === 'C6H5') { atomsHere = []; cg.atoms.forEach(function (a, gi) { if (a.t === ci) atomsHere.push(toPic[gi]); }); }
      return { text: T.slice(from, to), atoms: atomsHere.filter(function (x) { return x != null; }) };
    });
    var nbLabel = function (e) {
      var b = A[e.j];
      if (b.el === 'C') return e.o === 2 ? '=C <i>(2 bonds)</i>' : e.o === 3 ? '≡C <i>(3 bonds)</i>' : 'C';
      if (b.el === 'O') return e.o === 2 ? '=O <i>(2 bonds)</i>' : b.h ? 'OH' : 'O';
      if (b.el === 'N') return e.o === 3 ? '≡N <i>(3 bonds)</i>' : b.h === 2 ? 'NH<sub>2</sub>' : b.h ? 'NH' : 'N';
      return b.el;
    };
    for (var ci2 = 0; ci2 + 1 < chunks.length; ci2++) {   // a '(' at the end belongs to the next piece: CH + (CH3)2
      var tx = chunks[ci2].text; while (tx.length > 1 && tx[tx.length - 1] === '(') chunks[ci2 + 1].text.unshift(tx.pop());
    }
    chunks.forEach(function (c) {
      var k = c.atoms[0]; if (k == null) { c.why = ''; return; }
      var a = A[k], bonds = a.nb.reduce(function (s2, e) { return s2 + e.o; }, 0), txt = c.text.join('').replace(/(\d+)/g, '<sub>$1</sub>');
      if (c.text[0] === 'C6H5' || (c.text.join('').indexOf('C6H5') >= 0)) { c.why = 'The benzene ring with one H gone is written <b>C<sub>6</sub>H<sub>5</sub></b>.'; return; }
      var many = c.atoms.length > 1;
      c.many = many; c.joined = a.nb.map(nbLabel).join(', '); c.bonds = bonds; c.h = 4 - bonds;
      c.why = (many ? c.atoms.length + ' carbons like this, each' : 'This C is') + ' joined to ' + a.nb.map(nbLabel).join(', ') + ' – that is <b>' + bonds + ' bond' + (bonds > 1 ? 's' : '') + '</b>, so it needs <b>' +
        (4 - bonds ? (4 - bonds) + ' H' : 'no H') + '</b> (4 bonds in all) → <b>' + txt + '</b>';
    });
    return { chunks: chunks };
  }

  /* PROTOTYPE: read a lines-only whiteboard drawing (a carbon skeleton) without the AI.
     strokes: [{ tool, pts: [[x, y], …] }] in board units (board width = 1). Every corner and line end is a carbon.
     Returns a SMILES of carbons, or null when the drawing has anything else (letters, rings, double bonds, the eraser…),
     so those still go to the AI. It is only used when its reading matches the answer. */
  function strokeSmiles(strokes) {
    if (!strokes || !strokes.length || strokes.some(function (k) { return k.tool && k.tool !== 'pen'; })) return null;
    var d = function (a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    function rdp(P, eps) {   // Ramer–Douglas–Peucker: keep only the corners
      if (P.length < 3) return P.slice();
      var a = P[0], b = P[P.length - 1], L = d(a, b) || 1e-9, best = 0, bi = 0;
      for (var i = 1; i < P.length - 1; i++) {
        var p = P[i], dist = Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / L;
        if (dist > best) { best = dist; bi = i; }
      }
      if (best <= eps) return [a, b];
      var l = rdp(P.slice(0, bi + 1), eps), r = rdp(P.slice(bi), eps);
      return l.slice(0, -1).concat(r);
    }
    var all = [].concat.apply([], strokes.map(function (k) { return k.pts; }));
    if (all.length < 2) return null;
    var xs = all.map(function (p) { return p[0]; }), ys = all.map(function (p) { return p[1]; });
    var size = Math.max(Math.max.apply(null, xs) - Math.min.apply(null, xs), Math.max.apply(null, ys) - Math.min.apply(null, ys));
    if (size < 0.05) return null;   // a dot or a tiny scribble
    var polys = [];
    strokes.forEach(function (k) {
      if (k.pts.length < 2) return;
      var len = 0; for (var i = 1; i < k.pts.length; i++) len += d(k.pts[i - 1], k.pts[i]);
      if (len < 0.02) return;
      var P = rdp(k.pts, Math.max(0.012, len * 0.06));
      var Q = [P[0]];   // drop very short pieces (a wobble at a corner)
      for (var j = 1; j < P.length; j++) { if (d(Q[Q.length - 1], P[j]) >= Math.max(0.025, size * 0.06) || j === P.length - 1) Q.push(P[j]); }
      if (Q.length >= 2 && d(Q[Q.length - 1], Q[Q.length - 2]) < Math.max(0.025, size * 0.06) && Q.length > 2) Q.splice(Q.length - 2, 1);
      polys.push(Q);
    });
    if (!polys.length) return null;
    var segs = [], minSeg = Infinity;
    polys.forEach(function (Q) { for (var i = 1; i < Q.length; i++) { segs.push([Q[i - 1], Q[i]]); minSeg = Math.min(minSeg, d(Q[i - 1], Q[i])); } });
    var snap = Math.max(0.03, Math.min(0.08, minSeg * 0.45)), nodes = [], edges = [];
    function node(p) {
      for (var i = 0; i < nodes.length; i++) if (d(nodes[i], p) < snap) return i;
      nodes.push(p.slice()); return nodes.length - 1;
    }
    var segNodes = segs.map(function (sg) { return [node(sg[0]), node(sg[1])]; });
    // a line end that lands on the middle of another line is a branch point: split that line there
    var changed = true, guard = 0;
    while (changed && guard++ < 20) {
      changed = false;
      for (var ni = 0; ni < nodes.length && !changed; ni++) {
        for (var si = 0; si < segNodes.length && !changed; si++) {
          var e = segNodes[si]; if (e[0] === ni || e[1] === ni) continue;
          var A = nodes[e[0]], B = nodes[e[1]], P = nodes[ni], L2 = Math.pow(d(A, B), 2) || 1e-9;
          var t = ((P[0] - A[0]) * (B[0] - A[0]) + (P[1] - A[1]) * (B[1] - A[1])) / L2;
          if (t <= 0.15 || t >= 0.85) continue;
          var proj = [A[0] + t * (B[0] - A[0]), A[1] + t * (B[1] - A[1])];
          if (d(proj, P) < snap) { segNodes.splice(si, 1, [e[0], ni], [ni, e[1]]); changed = true; }
        }
      }
    }
    var seen = {};
    for (var q = 0; q < segNodes.length; q++) {
      var a = segNodes[q][0], b = segNodes[q][1]; if (a === b) continue;
      var key = Math.min(a, b) + '-' + Math.max(a, b);
      if (seen[key]) return null;   // two lines between the same carbons: a double bond (left to the AI)
      seen[key] = 1; edges.push([a, b]);
    }
    if (!edges.length) return null;
    var nb = nodes.map(function () { return []; });
    edges.forEach(function (e) { nb[e[0]].push(e[1]); nb[e[1]].push(e[0]); });
    var used = nb.map(function (x) { return x.length > 0; }), count = used.filter(Boolean).length;
    if (count !== edges.length + 1) return null;   // not one connected chain without rings
    if (nb.some(function (x) { return x.length > 4; })) return null;
    var start = nb.findIndex(function (x) { return x.length === 1; }); if (start < 0) return null;
    var visited = {};
    function walk(v) {
      visited[v] = 1;
      var kids = nb[v].filter(function (w) { return !visited[w]; });
      var out = 'C';
      kids.forEach(function (w, i) { var sub = walk(w); out += i < kids.length - 1 ? '(' + sub + ')' : sub; });
      return out;
    }
    var smi = walk(start);
    return Object.keys(visited).length === count ? smi : null;
  }

  var api = { strokeSmiles: strokeSmiles, ready: function () { return !!R; }, graphSmiles: graphSmiles, condensedGraph: condensedGraph, svgExpanded: svgExpanded, load: loadRDKit, setRDKit: setRDKit, info: info, canon: canon, mark: mark, isomerKind: isomerKind, svg: svg,
    label: label, an: an, guide: guide, guideCheck: guideCheck, condWalk: condWalk, places: places, whereText: whereText, demo: demo, GUIDE_TYPES: GUIDE_TYPES, KIND_TIP: KIND_TIP, GROUP_TIP: GROUP_TIP, setBank: function (b) { Q = b; PATT = null; } };
  root.OrgoDraw = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
