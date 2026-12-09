/* Interactive lab: the JS "build a molecule" checker must agree with RDKit (tools/lab_build.py) on every chain. */
global.window = global; global.document = { currentScript: null };
require('../js/data.js'); require('../js/plush.js'); require('../js/molview.js'); require('../js/labdata.js'); require('../js/labplay.js');
window.LabPlay.needData(); var LP = window.LabPlay, exp = require('./lab_expected.json'), bad = 0, n = 0;
exp.forEach(function (e) {
  n++;
  if (!LP.chainOk(e[0])) { bad++; if (bad < 10) console.log('chain rejected', e[0].join(' ')); return; }
  var c = LP.classify(e[0]);
  if (c.cls !== e[1] || c.n !== e[2]) { bad++; if (bad < 10) console.log('MISMATCH', e[0].join(' '), c.cls, c.n, 'rdkit:', e[1], e[2]); }
  // the palette must allow building it piece by piece
  for (var i = 0; i < e[0].length; i++) if (!LP.canAdd(e[0].slice(0, i), e[0][i])) { bad++; if (bad < 10) console.log('palette blocks', e[0].join(' '), 'at', i); break; }
});
// every target must be buildable
window.LABDATA.build.targets.forEach(function (t) { if (!exp.some(function (e) { return e[1] === t[0] && e[2] === t[1]; })) { bad++; console.log('target not buildable', t); } });
// the palette must never offer a piece that leads to a dead end (a chain that cannot be finished)
var B = window.LABDATA.build.blocks, dead = 0;
function finishable(seq, depth) {
  if (seq.length && B.filter(function (b) { return b.id === seq[seq.length - 1]; })[0].r === 0) return LP.chainOk(seq);
  if (depth === 0) return false;
  return B.some(function (b) { return LP.canAdd(seq, b.id) && finishable(seq.concat([b.id]), depth - 1); });
}
(function walk(seq, d) {
  if (d === 0) return;
  B.forEach(function (b) { if (LP.canAdd(seq, b.id)) { var s2 = seq.concat([b.id]); if (!finishable(s2, 3)) { dead++; if (dead < 5) console.log('dead end', s2.join(' ')); } else walk(s2, d - 1); } });
})([], 3);
bad += dead;
// new experiments: every structure draws, naming tips exist, chiral/carbon answers point at real carbons
var L = window.LABDATA;
L.naming.forEach(function (n) { if (!LP.nameTip(n.name)) { bad++; console.log('no naming tip', n.name); } if (!/<svg/.test(n.exp)) { bad++; console.log('no expanded', n.name); } window.MolView.svg(n.mol, {}); });
if (LP.nameTip('phenol').indexOf('phenol') < 0) { bad++; console.log('phenol tip wrong'); }
L.mirror.chiral.forEach(function (c) { if (c.at >= 0 && c.mol.a[c.at][2] !== 'C') { bad++; console.log('chiral atom not C', c.name); } if (window.MolView.svg(c.mol, { hot: true }).indexOf('data-atom') < 0) { bad++; console.log('no hot spots', c.name); } });
L.carbon.groups.forEach(function (g) { if (!g.mol.a[g.at]) { bad++; console.log('bad atom', g.name); } });
console.log(bad ? bad + ' PROBLEMS in ' + n + ' chains' : 'ALL ' + n + ' LAB CHAINS AGREE WITH RDKIT');
process.exit(bad ? 1 : 0);
