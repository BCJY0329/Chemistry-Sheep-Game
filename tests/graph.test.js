/* Draw It!: atoms/bonds from Gemini → SMILES → marking. node tests/graph.test.js vendor/rdkit */
const path = require('path'); global.window = globalThis;
require(path.resolve(__dirname, '../js/drawq.js'));
const D = require(path.resolve(__dirname, '../js/draw.js'));
const dist = process.argv[2] || 'vendor/rdkit';
require(path.resolve(dist, 'RDKit_minimal.js'))({ locateFile: () => path.resolve(dist, 'RDKit_minimal.wasm') }).then(R => {
  D.setRDKit(R); D.setBank(window.DRAWQ);
  const Q = window.DRAWQ.qs, find = f => Q.find(f);
  let bad = 0;
  const C = (id, h = -1) => ({ id, el: 'C', h }), b = (a, c, order = 1) => ({ a, b: c, order });
  const cases = [
    ['your 2-methylbutan-2-ol (C–C(CH3)(OH)–C–C)', q => q.t === 'name' && q.name === '2-methylbutan-2-ol',
      [C(1), C(2), C(3, 3), { id: 4, el: 'O', h: 1 }, C(5), C(6)], [b(1, 2), b(2, 3), b(2, 4), b(2, 5), b(5, 6)], 'right'],
    ['pent-1-yne expanded, H counted', q => q.t === 'formula' && q.gf === 'C5H8',
      [C(1, 1), C(2, 0), C(3, 2), C(4, 2), C(5, 3)], [b(1, 2, 3), b(2, 3), b(3, 4), b(4, 5)], 'right'],
    ['pent-1-yne with H listed as atoms', q => q.t === 'formula' && q.gf === 'C5H8',
      [C(1), C(2), C(3), C(4), C(5), { id: 6, el: 'H' }, { id: 7, el: 'H' }, { id: 8, el: 'H' }, { id: 9, el: 'H' }, { id: 10, el: 'H' }, { id: 11, el: 'H' }, { id: 12, el: 'H' }, { id: 13, el: 'H' }],
      [b(1, 2, 3), b(2, 3), b(3, 4), b(4, 5), b(1, 6), b(3, 7), b(3, 8), b(4, 9), b(4, 10), b(5, 11), b(5, 12), b(5, 13)], 'right'],
    ['CH3CH2CH2 (missing H) caught', q => q.t === 'formula' && q.gf === 'C3H7OH',
      [C(1, 3), C(2, 2), C(3, 1), { id: 4, el: 'O', h: 1 }], [b(1, 2), b(2, 3), b(3, 4)], 'wrong'],
    ['methylbenzene ring', q => q.t === 'name' && q.name === 'methylbenzene',
      [C(1), C(2), C(3), C(4), C(5), C(6), C(7, 3)], [b(1, 2, 2), b(2, 3), b(3, 4, 2), b(4, 5), b(5, 6, 2), b(6, 1), b(1, 7)], 'right'],
    ['cyclopentanol', q => q.t === 'name' && q.name === 'cyclopentanol',
      [C(1), C(2), C(3), C(4), C(5), { id: 6, el: 'o', h: 1 }], [b(1, 2), b(2, 3), b(3, 4), b(4, 5), b(5, 1), b(1, 6)], 'right'],
    ['ethyl ethanoate condensed CH3COOCH2CH3', q => q.t === 'name' && q.name === 'ethyl ethanoate',
      [C(1, 3), C(2, -1), { id: 3, el: 'O', h: -1 }, { id: 4, el: 'O', h: -1 }, C(5, 2), C(6, 3)], [b(1, 2), b(2, 3, 2), b(2, 4), b(4, 5), b(5, 6)], 'right'],
  ];
  for (const [name, f, atoms, bonds, want] of cases) {
    const smi = D.graphSmiles(atoms, bonds), r = D.mark(find(f), { readable: true, structures: [{ smiles: smi, style: 'structural' }] });
    const okk = r.result === want; if (!okk) bad++;
    console.log(okk ? 'ok  ' : 'FAIL', name, smi, r.result, r.why && r.why[0] || '');
  }
  console.log(bad ? bad + ' FAILED' : 'ALL GRAPH CASES OK'); process.exit(bad ? 1 : 0);
});
