/* =====================================================================
   CHEMISTRY SHEEP – CONTENT DATA (SK025 Chapter 4)
   ---------------------------------------------------------------------
   Notation:  _{...} = subscript   e.g. C_{n}H_{2n+1}OH  ->  CₙH₂ₙ₊₁OH
              _3     = single-character subscript
   CONTENT SOURCE: the user's SK025 table (17 classes; anhydride and arene added Nov 30, phenol Dec 6). Keep it in sync with that table.
   Each series needs at least 2 examples (used for repeated sets).
   ===================================================================== */
(function (root) {
  'use strict';

  var CARD_TYPES = [
    { id: 'fg',   label: 'Functional group', short: 'FG' },
    { id: 'gf',   label: 'General formula',  short: 'GF' },
    { id: 'ex',   label: 'Example',          short: 'EX' },
    { id: 'name', label: 'Class of compound', short: 'CLASS' }
  ];

  /* Order and content follow the user's SK025 table (Nov 2026). */
  var SERIES = [
    { id: 'alkane',     name: 'Alkane',          fg: 'C–C',          gf: 'C_{n}H_{2n+2}',
      ex: [['CH_3CH_3', 'ethane'], ['CH_3CH_2CH_3', 'propane']] },
    { id: 'alkene',     name: 'Alkene',          fg: 'C=C',          gf: 'C_{n}H_{2n}',
      ex: [['CH_2=CH_2', 'ethene'], ['CH_3CH=CH_2', 'propene']] },
    { id: 'alkyne',     name: 'Alkyne',          fg: 'C≡C',          gf: 'C_{n}H_{2n−2}',
      ex: [['HC≡CH', 'ethyne'], ['CH_3C≡CH', 'propyne']] },
    { id: 'alcohol',    name: 'Alcohol',         fg: '–OH',          gf: 'C_{n}H_{2n+1}OH',
      ex: [['CH_3CH_2OH', 'ethanol'], ['CH_3OH', 'methanol']] },
    { id: 'carboxylic', name: 'Carboxylic acid', fg: '–COOH',        gf: 'C_{n}H_{2n+1}COOH',
      ex: [['CH_3COOH', 'ethanoic acid'], ['HCOOH', 'methanoic acid']] },
    { id: 'ester',      name: 'Ester',           fg: '–C(=O)–O–C',   gf: 'C_{n}H_{2n+1}COOC_{m}H_{2m+1}',
      ex: [['CH_3COOCH_2CH_3', 'ethyl ethanoate'], ['HCOOCH_3', 'methyl methanoate']] },
    { id: 'haloalkane', name: 'Haloalkane',      fg: 'X (halogen)',  gf: 'C_{n}H_{2n+1}X',
      ex: [['CH_3CH_2Cl', 'chloroethane'], ['CH_3CH_2Br', 'bromoethane']] },
    { id: 'aldehyde',   name: 'Aldehyde',        fg: '–C(=O)–H',     gf: 'C_{n}H_{2n+1}COH',
      ex: [['CH_3CHO', 'ethanal'], ['HCHO', 'methanal']] },
    { id: 'ketone',     name: 'Ketone',          fg: 'C=O',          gf: 'C_{n}H_{2n+1}COC_{n}H_{2n+1}',
      ex: [['CH_3COCH_3', 'propanone'], ['CH_3CH_2COCH_2CH_3', 'pentan-3-one']] },
    { id: 'ether',      name: 'Ether',           fg: 'C–O–C',        gf: 'C_{n}H_{2n+2}O',
      ex: [['CH_3OCH_3', 'methoxymethane'], ['CH_3OCH_2CH_3', 'methoxyethane']] },
    { id: 'acylchloride', name: 'Acyl chloride', aka: 'acid chloride', fg: 'C(=O)–Cl', gf: 'C_{n}H_{2n+1}COCl',
      ex: [['CH_3COCl', 'ethanoyl chloride'], ['CH_3CH_2COCl', 'propanoyl chloride']] },
    { id: 'amide',      name: 'Amide',           fg: '–C(=O)–N',     gf: 'C_{n}H_{2n+1}CONH_2',
      ex: [['CH_3CONH_2', 'ethanamide'], ['HCONH_2', 'methanamide']] },
    { id: 'amine',      name: 'Amine',           fg: '–C–N–',        gf: 'C_{n}H_{2n+1}NH_2',
      ex: [['CH_3CH_2NH_2', 'ethylamine'], ['CH_3NH_2', 'methylamine']] },
    { id: 'nitrile',    name: 'Nitrile',         fg: '–C≡N',         gf: 'C_{n}H_{2n+1}CN',
      ex: [['CH_3CN', 'ethanenitrile'], ['CH_3CH_2CN', 'propanenitrile']] },
    { id: 'anhydride',  name: 'Anhydride',       fg: '[anhydride]',    gf: '(C_{n}H_{2n+1}CO)_2O',
      ex: [['(CH_3CO)_2O', 'ethanoic anhydride'], ['(CH_3CH_2CO)_2O', 'propanoic anhydride']] },
    { id: 'arene',      name: 'Arene',           fg: '[ring]',       gf: 'C_{n}H_{2n−6}',
      ex: [['C_6H_6', 'benzene'], ['C_6H_5CH_3', 'methylbenzene']] },
    /* Phenol: no general formula, so its formula card is the molecular formula C6H5OH (user's choice, Dec 6) */
    { id: 'phenol',     name: 'Phenol',          fg: '[phenol]',     gf: 'C_6H_5OH',
      ex: [['CH_3C_6H_4OH', '2-methylphenol'], ['CH_3CH_2C_6H_4OH', '2-ethylphenol']] }
  ];

  /* Convert notation to HTML with <sub>. */
  function fmt(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/_\{([^}]*)\}/g, '<sub>$1</sub>')
      .replace(/_([0-9A-Za-z])/g, '<sub>$1</sub>')
      .replace(/\[ring\]/g, RING).replace(/\[anhydride\]/g, ANHYDRIDE).replace(/\[phenol\]/g, PHENOL);
  }
  /* Anhydride functional group drawn like the SK025 table: O=C above each carbon, –C–O–C– below */
  var ANHYDRIDE = '<svg class="anh" viewBox="0 0 76 40" width="3.4em" height="1.8em" aria-label="anhydride functional group" role="img" style="vertical-align:middle">' +
    '<g font-family="Nunito, sans-serif" font-weight="800" font-size="14" fill="currentColor" text-anchor="middle">' +
    '<text x="22" y="12">O</text><text x="54" y="12">O</text><text x="38" y="37">–C–O–C–</text></g>' +
    '<path d="M19.5 15v9M24.5 15v9M51.5 15v9M56.5 15v9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  /* Benzene ring (Kekulé structure, as in the SK025 table) for the arene functional group */
  var RING = '<svg class="ring" viewBox="0 0 40 44" width="1.9em" height="2.1em" aria-label="benzene ring" role="img" style="vertical-align:middle">' +
    '<path d="M20 3L37 13V31L20 41L3 31V13Z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/>' +
    '<path d="M8 15.5L19 9.2M33 15.5V28.5M19 34.8L8 28.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  /* Phenol functional group: the benzene ring with –OH on it, as circled in the SK025 notes */
  var PHENOL = '<svg class="ring phenol" viewBox="0 0 40 58" width="1.9em" height="2.75em" aria-label="benzene ring with OH (phenol)" role="img" style="vertical-align:middle">' +
    '<text x="20" y="11" font-family="Nunito, sans-serif" font-weight="800" font-size="12" fill="currentColor" text-anchor="middle">OH</text>' +
    '<path d="M20 13.5V17" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>' +
    '<path d="M20 17L37 27V45L20 55L3 45V27Z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/>' +
    '<path d="M8 29.5L19 23.2M33 29.5V42.5M19 48.8L8 42.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  /* Approximate visual length (subscripts count ~0.6). */
  function visualLength(s) {
    var subs = 0, main = 0;
    String(s).replace(/\[ring\]/g, 'XX').replace(/\[phenol\]/g, 'XX').replace(/\[anhydride\]/g, 'XXXX').replace(/_\{([^}]*)\}/g, function (m, g) { subs += g.length; return ''; })
      .replace(/_([0-9A-Za-z])/g, function () { subs += 1; return ''; })
      .split('').forEach(function () { main += 1; });
    return main + subs * 0.62;
  }

  var api = { CARD_TYPES: CARD_TYPES, SERIES: SERIES, fmt: fmt, visualLength: visualLength };
  root.CHEM_DATA = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
