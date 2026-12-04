/* No-scroll boards: with fitRows the board must fit the given height (same tile size) and stay solvable. */
global.window = global;
require('../js/data.js'); const E = require('../js/engine.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 20) console.log('FAIL', m); } };
const modes = ['beginner', 'easy', 'medium', 'hard', 'extreme', 'battle'];
const worst = {};
for (const mode of modes) for (const cols of [5, 6, 8]) for (const fit of [4.6, 5.2, 6, 7, 9]) for (let seed = 1; seed <= 25; seed++) for (const shape of Object.keys(E.SHAPES)) {
  const g = E.newGame({ mode, cols, fitRows: fit, seed: seed * 7919 + cols, shape });
  const tag = `${mode} c${cols} fit${fit} s${seed} ${shape}`;
  const rows = g.gridH / E.TH;
  worst[mode + '/' + fit] = Math.max(worst[mode + '/' + fit] || 0, rows);
  ok(g.gridW <= cols * 2, 'width ' + tag);
  // every lower tile keeps its top strip (height = step) uncovered
  const sl = g.tiles.map(t => t.slot);
  if (!g.pattern) for (const a of sl) for (const b of sl) if (b.layer > a.layer) ok(!E.overlapsTopStrip(b, a, g.step), 'strip ' + tag);
  if (mode === 'extreme' || mode === 'hard') { ok(g.style && (mode === 'hard' ? g.style === 'mirror' : ['mirror', 'rings'].includes(g.style)), 'tidy style ' + tag + ' ' + g.style); ok(rows <= Math.round(fit * 1.3) + 1e-9, 'short scroll only ' + tag + ' ' + rows); }
  // replay the planned solution: every pick legal, board ends cleared or held only by ? blocks
  for (const id of g.solutionOrder) {
    if (g.tiles[id].card.type === 'q') { E.answerQuestion(g, id, true); continue; }
    const r = E.pickTile(g, id); ok(r.ok, 'pick ' + tag); if (!r.ok) break;
  }
  ok(g.status === 'won', 'solvable ' + tag + ' ' + g.status);
}
console.log('tallest board (tile rows) per mode/fitRows:', JSON.stringify(worst));
// compact boards fit whenever 10 layers at step 1 can fit
for (const k of Object.keys(worst)) { const fit = +k.split('/')[1]; if (fit >= 6 && !/^(hard|extreme)/.test(k)) ok(worst[k] <= fit + 1e-9, 'fits ' + k + ' ' + worst[k]); }
console.log(`${pass}/${pass + fail} checks passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
