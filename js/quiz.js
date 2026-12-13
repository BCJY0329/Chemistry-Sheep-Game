/* =====================================================================
   ORGO-GO! – QUESTIONS ("?" blocks) and BOSS molecules
   Multiple-choice questions for SK025 Chapter 4 are made from the checked
   compound list in js/chem.js plus a few fixed concept questions.
   Exposes window.ChemQuiz.
   ===================================================================== */
(function (root) {
  'use strict';
  var D = root.CHEM_DATA, X = root.CHEM_EXTRA;
  var SERIES = {}; D.SERIES.forEach(function (s) { SERIES[s.id] = s; });
  var C = X.compounds;
  // series that students often mix up – used as tempting wrong answers
  var LOOKALIKE = { aldehyde: ['ketone', 'carboxylic'], ketone: ['aldehyde', 'ester'], alcohol: ['ether', 'carboxylic'], ether: ['alcohol', 'ester'],
    carboxylic: ['ester', 'aldehyde'], ester: ['carboxylic', 'ether'], amine: ['amide', 'nitrile'], amide: ['amine', 'acylchloride'],
    alkene: ['alkyne', 'alkane'], alkyne: ['alkene', 'nitrile'], alkane: ['alkene', 'haloalkane'], haloalkane: ['acylchloride', 'alkane'],
    acylchloride: ['haloalkane', 'carboxylic'], nitrile: ['amine', 'alkyne'] };
  // ? block questions cover the original 14 series (anhydride and arene are not in the question bank)
  var QIDS = Object.keys(LOOKALIKE);
  var SUFFIX = { alcohol: '-ol', aldehyde: '-al', ketone: '-one', carboxylic: '-oic acid', nitrile: '-nitrile', amide: '-amide',
    acylchloride: '-oyl chloride', alkene: '-ene', alkyne: '-yne', alkane: '-ane' };

  /* ---------- Explanations ("Why?") ---------- */
  var STEM = { meth: 1, eth: 2, prop: 3, but: 4, pent: 5, hex: 6 };
  var NUMW = { di: 'two', tri: 'three', tetra: 'four' };
  var SUB = { methyl: '–CH_3 branch', ethyl: '–CH_2CH_3 branch', chloro: '–Cl', bromo: '–Br', methoxy: 'CH_3O– (methoxy) group' };
  var SUFFIX_WHY = {
    alkane: '-ane = only C–C single bonds (alkane)', alkene: '-ene = a C=C double bond', alkyne: '-yne = a C≡C triple bond',
    alcohol: '-ol = an –OH group', aldehyde: '-al = a –CHO group at the end of the chain (carbon 1)', ketone: '-one = a C=O inside the chain',
    carboxylic: '-oic acid = a –COOH group (its carbon is carbon 1)', nitrile: '-nitrile = a –C≡N group (its carbon counts in the chain)',
    amide: '-amide = a –CONH_2 group', acylchloride: '-oyl chloride = a –COCl group', haloalkane: '-ane = an alkane chain, with the halogen named as a prefix (chloro-, bromo-)' };
  function chainWord(stem) { var n = STEM[stem]; return 'main chain of ' + n + ' carbon' + (n > 1 ? 's' : '') + ' (' + stem + '-)'; }
  function subsWhy(prefix) {
    var out = [], re = /(\d+(?:,\d+)*)-(di|tri|tetra)?(methyl|ethyl|chloro|bromo|methoxy)/g, m;
    while ((m = re.exec(prefix))) {
      var pos = m[1].split(','), uniq = pos.filter(function (x, i) { return pos.indexOf(x) === i; });
      out.push(m[0] + ' = ' + (m[2] ? NUMW[m[2]] + ' ' : 'a ') + SUB[m[3]].replace('branch', m[2] ? 'branches' : 'branch') +
        (/chloro|bromo/.test(m[3]) && m[2] ? ' groups' : '') + ' on carbon ' + uniq.join(' and '));
    }
    if (!out.length && /^(methyl|methoxy)/.test(prefix)) out.push(prefix.replace(/(methyl|methoxy).*/, '$1') + ' = a ' + SUB[prefix.match(/methyl|methoxy/)[0]]);
    return out;
  }
  function describe(c) {
    var n = c.name, s = c.series, parts = [], m;
    if (s === 'ester') {
      m = n.match(/^(\w+?)yl (\w+?)anoate$/);
      return n + ': "' + m[1] + 'yl" = the alkyl group on the single-bonded O (' + STEM[m[1]] + ' C), "' + m[2] + 'anoate" = the acid part with ' + STEM[m[2]] + ' C, including the C=O carbon.';
    }
    if (s === 'amine') {
      var groups = n.replace('amine', '').match(/(di|tri)?(meth|eth|prop)yl/g) || [];
      return n + ': ' + groups.map(function (g) { var mm = g.match(/(di|tri)?(meth|eth|prop)yl/); return (mm[1] ? NUMW[mm[1]] + ' ' + mm[2] + 'yl groups' : (mm[2] === 'eth' ? 'an ' : 'a ') + mm[2] + 'yl group'); }).join(' and ') + ' on the nitrogen.';
    }
    if (s === 'acylchloride') { m = n.match(/^(\w+?)anoyl chloride$/); return n + ': ' + chainWord(m[1]) + ', ' + SUFFIX_WHY.acylchloride + '.'; }
    if (s === 'amide' && /^N-/.test(n)) { m = n.match(/^N-(\w+)yl(\w+?)anamide$/); return n + ': "N-' + m[1] + 'yl" = a ' + m[1] + 'yl group on the nitrogen, ' + chainWord(m[2]) + ', -amide = the amide group (here –CONH–).'; }
    if (s === 'ether') {
      m = n.match(/^(?:(\d)-)?(meth|eth)oxy(\w+?)ane$/);
      return n + ': "' + m[2] + 'oxy" = ' + (m[2] === 'meth' ? 'CH_3O–' : 'CH_3CH_2O–') + ' group' + (m[1] ? ' on carbon ' + m[1] + ' of' : ' on') + ' the longer chain, ' + chainWord(m[3]) + '.';
    }
    // everything else: [substituents] stem + suffix (with optional locant)
    m = n.match(/^((?:[\d,]+-(?:di|tri|tetra)?(?:methyl|ethyl|chloro|bromo|methoxy)-?)*)(meth|eth|prop|but|pent|hex)(.*)$/);
    if (!m) return n + '.';
    parts = parts.concat(subsWhy(m[1]));
    parts.push(chainWord(m[2]));
    var loc = (m[3].match(/-(\d)-/) || [])[1];
    var sw = SUFFIX_WHY[s];
    if (loc && (s === 'alkene' || s === 'alkyne')) sw += ' starting at carbon ' + loc;
    else if (loc) sw += ' on carbon ' + loc;
    else if (s === 'ketone') sw += ' (carbon 2 – the only place it can be)';
    else if ((s === 'alkene' || s === 'alkyne') && !loc) sw += ' (no number needed: there is only one possible position)';
    parts.push(sw);
    return n + ': ' + parts.join(', ') + '.';
  }
  function seriesHas(id) {
    if (id === 'alkane') return 'alkanes have only C–C single bonds and no other functional group';
    return SERIES[id].name.toLowerCase() + 's contain the ' + SERIES[id].fg + ' group';
  }
  var BY_NAME = {}, BY_COND = {}; C.forEach(function (c) { BY_NAME[c.name] = c; BY_COND[c.cond] = c; });
  var GF_SERIES = {}, FG_SERIES = {}, SUF_SERIES = {};
  Object.keys(SERIES).forEach(function (k) { GF_SERIES[SERIES[k].gf] = k; FG_SERIES[SERIES[k].fg] = k; });
  Object.keys(SUFFIX).forEach(function (k) { SUF_SERIES[SUFFIX[k]] = k; });

  function rnd(rng, n) { return Math.floor(rng() * n); }
  function shuffle(a, rng) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(rng, i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function carbons(c) { var m = c.formula.match(/^C(\d*)/); return m ? (m[1] ? +m[1] : 1) : 0; }
  function uniq(list) { var o = []; list.forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); return o; }

  /* Build a question with its options shuffled. options[0] passed in is the right answer. */
  function make(q, right, wrong, rng, extra) {
    var opts = uniq([right].concat(wrong.filter(function (w) { return w !== right; }))).slice(0, 4);
    var sh = shuffle(opts, rng);
    var out = { q: q, options: sh, answer: sh.indexOf(right) };
    Object.keys(extra || {}).forEach(function (k) { out[k] = extra[k]; });
    return out;
  }
  function whyName(c) {
    return function (opt) {
      var o = BY_NAME[opt];
      return { right: describe(c), wrong: o ? opt + ' is ' + o.cond + ' – a different compound.' : '' };
    };
  }
  function otherNames(c, rng) {
    // same series first, then same number of carbons
    var same = shuffle(C.filter(function (o) { return o !== c && o.series === c.series; }), rng);
    var near = shuffle(C.filter(function (o) { return o !== c && o.series !== c.series && Math.abs(carbons(o) - carbons(c)) <= 1; }), rng);
    return same.concat(near).map(function (o) { return o.name; });
  }
  function otherSeries(sid, rng) {
    var la = LOOKALIKE[sid] || [], rest = shuffle(QIDS.filter(function (k) { return k !== sid && la.indexOf(k) < 0; }), rng);
    return la.concat(rest).map(function (k) { return SERIES[k].name; });
  }

  var TEMPLATES = [
    // IUPAC name from condensed formula
    function (rng) { var c = C[rnd(rng, C.length)]; return make('What is the IUPAC name of this compound?', c.name, otherNames(c, rng), rng, { cond: c.cond, why: whyName(c) }); },
    // IUPAC name from skeletal structure
    function (rng) { var c = C[rnd(rng, C.length)]; return make('Name this compound from its skeletal structure.', c.name, otherNames(c, rng), rng, { mol: c.mol, molNote: 'Skeletal structure', why: whyName(c) }); },
    // IUPAC name from expanded structure (small molecules)
    function (rng) {
      var list = C.filter(function (c) { return c.exp; }), c = list[rnd(rng, list.length)];
      return make('Name this compound from its expanded structure.', c.name, otherNames(c, rng), rng, { mol: c.exp, expanded: true, molNote: 'Expanded structure', why: whyName(c) });
    },
    // class of compound from skeletal or condensed structure
    function (rng) {
      var c = C[rnd(rng, C.length)], skel = rng() < 0.6;
      var w = { why: function (opt) {
        var k = Object.keys(SERIES).filter(function (x) { return SERIES[x].name === opt; })[0];
        return { right: 'This is ' + c.name + ' (' + c.cond + '). ' + (c.series === 'alkane' ? 'It has only C–C single bonds and no functional group, so it is an alkane.' : 'It contains ' + SERIES[c.series].fg + ', the functional group of ' + SERIES[c.series].name.toLowerCase() + 's.'),
                 wrong: k ? 'To be ' + (/^[AEIOU]/.test(opt) ? 'an ' : 'a ') + opt.toLowerCase() + ', it would need this: ' + seriesHas(k) + '.' : '' }; } };
      if (skel) { w.mol = c.mol; w.molNote = 'Skeletal structure'; } else w.cond = c.cond;
      return make('Which class of compound does this compound belong to?', SERIES[c.series].name, otherSeries(c.series, rng), rng, w);
    },
    // condensed formula from name
    function (rng) {
      var c = C[rnd(rng, C.length)];
      var wrong = shuffle(C.filter(function (o) { return o !== c && (o.series === c.series || o.formula === c.formula); }), rng).map(function (o) { return o.cond; });
      return make('Which is the condensed structural formula of ' + c.name + '?', c.cond, wrong, rng, { fmtOptions: true, why: function (opt) {
        var o = BY_COND[opt];
        return { right: c.cond + ' is ' + describe(c), wrong: o ? opt + ' is ' + o.name + ', a different compound.' : '' }; } });
    },
    // isomers
    function (rng) {
      var withIso = C.filter(function (c) { return C.some(function (o) { return o !== c && o.formula === c.formula; }); });
      var c = withIso[rnd(rng, withIso.length)];
      var iso = shuffle(C.filter(function (o) { return o !== c && o.formula === c.formula; }), rng)[0];
      var wrong = shuffle(C.filter(function (o) { return o.formula !== c.formula && Math.abs(carbons(o) - carbons(c)) <= 1; }), rng).map(function (o) { return o.name; });
      return make('Which compound is an isomer of ' + c.name + ' (same molecular formula, different structure)?', iso.name, wrong, rng, { why: function (opt) {
        var o = BY_NAME[opt], f = function (x) { return x.replace(/(\d+)/g, '_{$1}'); };
        return { right: iso.name + ' (' + iso.cond + ') and ' + c.name + ' (' + c.cond + ') both have the molecular formula ' + f(c.formula) + ' but their atoms are joined differently, so they are isomers.',
                 wrong: o ? opt + ' is ' + f(o.formula) + ', not ' + f(c.formula) + ' – a different molecular formula, so it is not an isomer.' : '' }; } });
    },
    // primary / secondary / tertiary alcohols and amines
    function (rng) {
      var list = C.filter(function (c) { return c.cls; }), c = list[rnd(rng, list.length)];
      var kind = c.series === 'alcohol' ? 'alcohol' : 'amine';
      var rule = kind === 'alcohol' ? 'the carbon carrying the –OH is bonded to' : 'the nitrogen is bonded to';
      return make('Is ' + c.name + ' a primary, secondary or tertiary ' + kind + '?', c.cls.charAt(0).toUpperCase() + c.cls.slice(1),
        ['Primary', 'Secondary', 'Tertiary'], rng, { cond: c.cond, keepOrder: true, why: function (opt) {
          var n = { Primary: 1, Secondary: 2, Tertiary: 3 }[opt];
          return { right: 'In ' + c.name + ' (' + c.cond + '), ' + rule + ' ' + c.nC + ' carbon' + (c.nC > 1 ? 's' : '') + ', so it is ' + c.cls + '.',
                   wrong: opt + ' means ' + rule + ' ' + n + ' carbon' + (n > 1 ? 's' : '') + '.' }; } });
    },
    // general formula
    function (rng) {
      var ids = QIDS, sid = ids[rnd(rng, ids.length)];
      // alcohols and ethers share CnH2n+2O, so never offer one as a wrong answer for the other
      var clash = { alcohol: 'ether', ether: 'alcohol' };
      var wrong = shuffle(ids.filter(function (k) { return k !== sid && k !== clash[sid] && SERIES[k].gf !== SERIES[sid].gf; }), rng).map(function (k) { return SERIES[k].gf; });
      return make('Which is the general formula of ' + SERIES[sid].name.toLowerCase() + 's?', SERIES[sid].gf, wrong, rng, { fmtOptions: true, why: function (opt) {
        return { right: 'The general formula of ' + SERIES[sid].name.toLowerCase() + 's is ' + SERIES[sid].gf + '.',
                 wrong: GF_SERIES[opt] ? opt + ' is the general formula of ' + SERIES[GF_SERIES[opt]].name.toLowerCase() + 's.' : '' }; } });
    },
    // functional group
    function (rng) {
      var ids = QIDS.filter(function (k) { return k !== 'alkane'; }), sid = ids[rnd(rng, ids.length)];
      var wrong = (LOOKALIKE[sid] || []).concat(shuffle(ids, rng)).filter(function (k) { return k !== sid && k !== 'alkane'; }).map(function (k) { return SERIES[k].fg; });
      return make('Which functional group is found in ' + SERIES[sid].name.toLowerCase() + 's?', SERIES[sid].fg, wrong, rng, { fmtOptions: true, why: function (opt) {
        return { right: SERIES[sid].name + 's contain ' + SERIES[sid].fg + '.',
                 wrong: FG_SERIES[opt] ? opt + ' is the functional group of ' + SERIES[FG_SERIES[opt]].name.toLowerCase() + 's.' : '' }; } });
    },
    // name suffix
    function (rng) {
      var ids = Object.keys(SUFFIX), sid = ids[rnd(rng, ids.length)];
      var wrong = shuffle(ids.filter(function (k) { return k !== sid; }), rng).map(function (k) { return SUFFIX[k]; });
      return make('Which ending is used in the IUPAC names of ' + SERIES[sid].name.toLowerCase() + 's?', SUFFIX[sid], wrong, rng, { why: function (opt) {
        return { right: SERIES[sid].name + ' names end in ' + SUFFIX[sid] + ': ' + SUFFIX_WHY[sid] + '.',
                 wrong: SUF_SERIES[opt] ? opt + ' is used for ' + SERIES[SUF_SERIES[opt]].name.toLowerCase() + 's.' : '' }; } });
    },
    // which compound belongs to a series
    function (rng) {
      var ids = QIDS, sid = ids[rnd(rng, ids.length)];
      var right = shuffle(C.filter(function (c) { return c.series === sid; }), rng)[0];
      var wrong = shuffle(C.filter(function (c) { return (LOOKALIKE[sid] || []).indexOf(c.series) >= 0; }), rng)
        .concat(shuffle(C.filter(function (c) { return c.series !== sid; }), rng)).map(function (c) { return c.cond; });
      return make('Which of these is ' + (/^[aeiou]/i.test(SERIES[sid].name) ? 'an ' : 'a ') + SERIES[sid].name.toLowerCase() + '?', right.cond, wrong, rng, { fmtOptions: true, why: function (opt) {
        var o = BY_COND[opt];
        return { right: right.cond + ' is ' + right.name + ': ' + seriesHas(sid) + '.',
                 wrong: o ? opt + ' is ' + o.name + ', ' + (/^[aeiou]/i.test(SERIES[o.series].name) ? 'an ' : 'a ') + SERIES[o.series].name.toLowerCase() + '.' : '' }; } });
    }
  ];
  var FACT_WHY = [
    'Each member has one more CH_2 unit than the one before, e.g. CH_4, C_2H_6, C_3H_8.',
    'A homologous series shares one general formula and one functional group; the molecular formula, boiling point and molar mass change from member to member.',
    'Longer chains have stronger intermolecular forces (more electrons and surface area), so more energy is needed to boil them.',
    'They share the same functional group, and the functional group decides how a compound reacts.',
    '–OH is the hydroxyl group. Carbonyl is C=O, carboxyl is –COOH and amino is –NH_2.',
    'C=O is the carbonyl group. –COOH is carboxyl, –OH is hydroxyl.',
    '–COOH is the carboxyl group (C=O and –OH on the same carbon). Carbonyl is only C=O.',
    '–NH_2 is the amino group. The amide group is –CONH_2.',
    'Skeletal structures leave carbon atoms (and the H on them) unwritten: each corner and line end is a carbon.',
    'The expanded (full) structural formula draws every atom and every bond. Condensed formulas group atoms, skeletal structures hide C and H.',
    'A molecular formula only counts atoms, e.g. C_4H_{10}; it does not show how they are joined.',
    'Isomers have the same molecular formula but different structures. Homologues differ by CH_2.',
    'Saturated means only single C–C bonds; it cannot add more H atoms. C=C bonds make a compound unsaturated.',
    'Alkenes contain a C=C double bond, so they are unsaturated. Alkanes, alcohols and haloalkanes here have only single bonds.'
  ];
  var FACTS = [
    ['Members of the same homologous series differ from the next member by:', 'CH_2', ['CH_3', 'CH', 'C_2H_4']],
    ['Members of the same homologous series have the same:', 'general formula and functional group', ['molecular formula', 'boiling point', 'molar mass']],
    ['Going up a homologous series (longer carbon chain), the boiling point generally:', 'increases', ['decreases', 'stays the same', 'drops to zero']],
    ['Members of the same homologous series have similar:', 'chemical properties', ['boiling points', 'molar masses', 'molecular formulae']],
    ['The –OH group is called the:', 'hydroxyl group', ['carbonyl group', 'carboxyl group', 'amino group']],
    ['The C=O group in aldehydes and ketones is called the:', 'carbonyl group', ['carboxyl group', 'hydroxyl group', 'ester group']],
    ['The –COOH group is called the:', 'carboxyl group', ['carbonyl group', 'hydroxyl group', 'ester group']],
    ['The –NH_2 group in amines is called the:', 'amino group', ['amide group', 'nitrile group', 'hydroxyl group']],
    ['In a skeletal structure, every corner and line end stands for:', 'a carbon atom', ['a hydrogen atom', 'an oxygen atom', 'a double bond']],
    ['Which type of formula shows every atom and every bond?', 'Expanded structural formula', ['Condensed structural formula', 'Skeletal structure', 'Molecular formula']],
    ['Which type of formula only shows the number of each atom, e.g. C_4H_{10}?', 'Molecular formula', ['Skeletal structure', 'Expanded structural formula', 'Condensed structural formula']],
    ['Compounds with the same molecular formula but different structures are called:', 'isomers', ['homologues', 'isotopes', 'allotropes']],
    ['Alkanes are described as saturated because they:', 'have only C–C single bonds', ['contain a C=C bond', 'dissolve fully in water', 'contain oxygen']],
    ['Which homologous series is unsaturated?', 'Alkene', ['Alkane', 'Alcohol', 'Haloalkane']]
  ];
  /* why each wrong option of a fact question is wrong (same order as FACTS) */
  var FACT_WRONG = [
    { 'CH_3': 'CH_3 is a methyl group, not the repeating unit. Each member adds one CH_2 (1 C and 2 H).',
      'CH': 'The next member always has 1 more C and 2 more H, which is CH_2, not CH.',
      'C_2H_4': 'C_2H_4 is two CH_2 units: that is the difference between members two steps apart, not the next one.' },
    { 'molecular formula': 'Each member has a different molecular formula, because each one has one more CH_2 than the one before.',
      'boiling point': 'Boiling points are not the same: they rise as the carbon chain gets longer.',
      'molar mass': 'Molar mass goes up by 14 g mol⁻¹ (one CH_2) from one member to the next.' },
    { 'decreases': 'Longer chains have stronger intermolecular forces, so the boiling point goes up, not down.',
      'stays the same': 'Each extra CH_2 makes the intermolecular forces stronger, so the boiling point changes – it rises.',
      'drops to zero': 'The boiling point does not drop – it rises as the chain gets longer.' },
    { 'boiling points': 'Boiling points change steadily along the series (they rise with chain length). It is the chemical properties that stay similar.',
      'molar masses': 'Molar mass goes up by 14 g mol⁻¹ at each step, so the masses are different.',
      'molecular formulae': 'Each member has a different molecular formula (one more CH_2 each time).' },
    { 'carbonyl group': 'The carbonyl group is C=O, found in aldehydes and ketones.',
      'carboxyl group': 'The carboxyl group is –COOH, found in carboxylic acids.',
      'amino group': 'The amino group is –NH_2, found in amines.' },
    { 'carboxyl group': 'Carboxyl is –COOH (C=O and –OH on the same carbon), found in carboxylic acids.',
      'hydroxyl group': 'Hydroxyl is –OH, found in alcohols. It has no C=O.',
      'ester group': 'The ester group is –COO– (a C=O joined to another O), found in esters.' },
    { 'carbonyl group': 'Carbonyl is only the C=O part. –COOH also has an –OH on the same carbon, so it is carboxyl.',
      'hydroxyl group': 'Hydroxyl is only the –OH part. With a C=O on the same carbon, the whole –COOH is carboxyl.',
      'ester group': 'The ester group is –COO– with a carbon on the second O, not an H.' },
    { 'amide group': 'The amide group is –CONH_2: its N is joined to a C=O. In amines the N has no C=O next to it.',
      'nitrile group': 'The nitrile group is –C≡N, with no H on the N.',
      'hydroxyl group': 'Hydroxyl is –OH: it has oxygen, not nitrogen.' },
    { 'a hydrogen atom': 'H atoms on carbon are not drawn at all in skeletal structures – they are understood to be there.',
      'an oxygen atom': 'O, N and halogen atoms are always written as letters in a skeletal structure.',
      'a double bond': 'A double bond is drawn as two parallel lines, not as a corner.' },
    { 'Condensed structural formula': 'A condensed formula groups atoms, e.g. CH_3CH_2OH, so most bonds are not drawn.',
      'Skeletal structure': 'A skeletal structure hides the C atoms and the H atoms on them.',
      'Molecular formula': 'A molecular formula only counts atoms, e.g. C_2H_6O. It shows no bonds.' },
    { 'Skeletal structure': 'A skeletal structure uses lines to show how the carbons are joined.',
      'Expanded structural formula': 'An expanded formula draws every atom and every bond, not just the counts.',
      'Condensed structural formula': 'A condensed formula shows the atoms in order along the chain, e.g. CH_3CH_2CH_2CH_3.' },
    { 'homologues': 'Homologues are members of the same series. They differ by CH_2, so their molecular formulae are different.',
      'isotopes': 'Isotopes are atoms of the same element with different numbers of neutrons – not compounds.',
      'allotropes': 'Allotropes are different forms of the same element, e.g. diamond and graphite.' },
    { 'contain a C=C bond': 'A C=C bond makes a compound unsaturated. Alkanes have no C=C bond.',
      'dissolve fully in water': 'Saturated is about the bonds, not solubility. Alkanes do not dissolve in water.',
      'contain oxygen': 'Alkanes contain only C and H. Saturated means only C–C single bonds.' },
    { 'Alkane': 'Alkanes have only C–C single bonds, so they are saturated.',
      'Alcohol': 'Alcohols such as ethanol have only single bonds, so they are saturated.',
      'Haloalkane': 'Haloalkanes such as chloroethane have only single bonds (C–C and C–X), so they are saturated.' }
  ];
  function factQuestion(rng) {
    var i = rnd(rng, FACTS.length), f = FACTS[i];
    return make(f[0], f[1], f[2], rng, { fmtOptions: true, why: function (opt) { return { right: FACT_WHY[i], wrong: (FACT_WRONG[i] || {})[opt] || '' }; } });
  }

  /* A random question. `avoid` = list of recent question texts to skip. */
  function question(rng, avoid) {
    avoid = avoid || [];
    for (var tries = 0; tries < 12; tries++) {
      var q = rng() < 0.18 ? factQuestion(rng) : TEMPLATES[rnd(rng, TEMPLATES.length)](rng);
      if (q.keepOrder) { var right = q.options[q.answer]; q.options = ['Primary', 'Secondary', 'Tertiary']; q.answer = q.options.indexOf(right); }
      var key = q.q + '|' + q.options[q.answer];
      if (q.options.length >= 3 && avoid.indexOf(key) < 0) { q.key = key; return q; }
    }
    q.key = q.q + '|' + q.options[q.answer];
    return q;
  }

  /* ---------- Boss ---------- */
  var BOSS_GROUPS = ['alkene', 'alkyne', 'alcohol', 'ether', 'aldehyde', 'ketone', 'carboxylic', 'ester', 'acylchloride', 'haloalkane', 'amine', 'amide', 'nitrile'];
  function boss(tier, rng, recent) {
    recent = recent || [];
    var pool = X.boss.filter(function (b) { return b.tier === tier; });
    var fresh = pool.filter(function (b) { return recent.indexOf(b.name) < 0; });
    var list = fresh.length ? fresh : pool;
    return list[rnd(rng, list.length)];
  }

  root.ChemQuiz = { question: question, boss: boss, BOSS_GROUPS: BOSS_GROUPS, SERIES: SERIES, describe: describe };
})(window);
