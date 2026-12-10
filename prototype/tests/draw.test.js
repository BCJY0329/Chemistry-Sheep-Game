/* Draw It! marking: JS (RDKit.js) must agree with tools/draw_build.py (RDKit Python).
   Usage: node tests/draw.test.js <path to RDKit dist> <cases.json> */
const path = require('path');
const dist = process.argv[2] || 'vendor/rdkit', cases = require(path.resolve(process.argv[3] || '/tmp/draw_cases.json'));
global.window = globalThis;
require(path.resolve(__dirname, '../js/drawq.js'));
const D = require(path.resolve(__dirname, '../js/draw.js'));
require(path.resolve(dist, 'RDKit_minimal.js'))({ locateFile: () => path.resolve(dist, 'RDKit_minimal.wasm') }).then(R => {
  D.setRDKit(R); D.setBank(window.DRAWQ);
  let bad = 0;
  for (const [i, smi, want] of cases) {
    const q = window.DRAWQ.qs[i];
    const style = q.t === 'toskel' ? 'skeletal' : q.t === 'toexp' ? 'structural' : 'condensed';   // the style each question asks for
    const r = D.mark(q, { readable: true, structures: [{ smiles: smi, style }] });
    const got = r.result === 'right' ? 'right' : 'wrong';
    if (got !== (want === 'right' ? 'right' : 'wrong')) { bad++; console.log('MISMATCH', i, q.t, q.name || q.formula, smi, want, got, r.why); }
    if (got === 'wrong' && !r.why.length) { bad++; console.log('NO EXPLANATION', i, smi); }
  }
  // explanation samples
  const qa = window.DRAWQ.qs.find(q => q.t === 'formula' && q.formula === 'C5H10O' && q.series === 'aldehyde');
  for (const s of ['CCCC(C)=O', 'CCCCO', '[CH3][CH2][CH2][CH2][CH]=O', 'C(C)(C)(C)(C)C', 'CCCCC=O.C', 'CC=CCCO'])
    console.log(s, '→', JSON.stringify(D.mark(qa, { readable: true, structures: [{ smiles: s, style: 'condensed' }] }).why));
  const qc = window.DRAWQ.qs.find(q => q.t === 'condensed');
  console.log('skeletal style →', D.mark(qc, { readable: true, structures: [{ smiles: qc.smi, style: 'skeletal' }] }).result);
  const qi = window.DRAWQ.qs.find(q => q.t === 'isomer' && q.kind === 'positional' && q.name === 'pentan-1-ol');
  for (const s of ['CC(C)CCO', 'OCCCCC', 'CCCC(O)C']) console.log('pos isomer', s, D.mark(qi, { readable: true, structures: [{ smiles: s }] }).result, JSON.stringify(D.mark(qi, { readable: true, structures: [{ smiles: s }] }).why));
  // the new conversion questions reject the wrong kind of drawing
  for (const [t, wrongStyle, okStyle] of [['toskel', 'condensed', 'skeletal'], ['toskel', 'structural', 'mixed'], ['toexp', 'skeletal', 'structural'], ['toexp', 'condensed', 'mixed']]) {
    const q = window.DRAWQ.qs.find(x => x.t === t);
    const w = D.mark(q, { readable: true, structures: [{ smiles: q.smi, style: wrongStyle }] }).result, o = D.mark(q, { readable: true, structures: [{ smiles: q.smi, style: okStyle }] }).result;
    if (w !== 'wrong' || o !== 'right') { bad++; console.log('STYLE CHECK', t, wrongStyle, w, okStyle, o); }
  }
  console.log(bad ? bad + ' FAILED' : 'ALL ' + cases.length + ' CASES AGREE');
  process.exit(bad ? 1 : 0);
});
