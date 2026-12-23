const path = require('path'); global.window = globalThis;
const D = require(path.resolve(__dirname, '../js/draw.js'));
function line(pts, n) { const out = []; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; for (let k = 0; k < n; k++) { const t = k / n; out.push([a[0] + (b[0] - a[0]) * t + (Math.random() - .5) * .006, a[1] + (b[1] - a[1]) * t + (Math.random() - .5) * .006]); } } out.push(pts[pts.length - 1]); return out; }
const S = (...ps) => ps.map(p => ({ tool: 'pen', pts: line(p, 12) }));
const cases = [
  ['straight line', S([[.2, .5], [.7, .2]]), 'CC'],
  ['zigzag 4C', S([[.1, .5], [.3, .35], [.5, .5], [.7, .35]]), 'CCCC'],
  ['zigzag 5C', S([[.1, .5], [.28, .38], [.46, .5], [.64, .38], [.82, .5]]), 'CCCCC'],
  ['branch (2 strokes)', S([[.1, .5], [.3, .35], [.5, .5], [.7, .35]], [[.3, .355], [.3, .12]]), 'branched'],
  ['Y in 2 strokes', S([[.2, .6], [.4, .45], [.6, .6]], [[.4, .45], [.4, .2]]), 'CC(C)C'],
  ['double line (two parallel)', S([[.2, .5], [.6, .5]], [[.2, .54], [.6, .54]]), null],
  ['triangle ring', S([[.2, .6], [.5, .2], [.8, .6], [.2, .6]]), null],
  ['eraser used', [{ tool: 'erase', pts: [[0, 0], [.1, .1]] }].concat(S([[.2, .5], [.7, .2]])), null],
];
let bad = 0;
for (const [name, st, want] of cases) {
  let got = null; const runs = 20, outs = {};
  for (let r = 0; r < runs; r++) { const g = D.strokeSmiles(want === null || name.startsWith('eraser') ? st : S(...st.map(k => [k.pts[0], k.pts[k.pts.length - 1]]).slice(0,0)).concat(st)); }
  got = D.strokeSmiles(st);
  const ok = want === 'branched' ? (got && /\(/.test(got) && (got.match(/C/g) || []).length === 5) : got === want;
  if (!ok) bad++;
  console.log((ok ? 'ok  ' : 'BAD ') + name + ' -> ' + got);
}
console.log(bad ? bad + ' FAILED' : 'ALL STROKE CASES OK');
