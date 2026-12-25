/* =====================================================================
   ORGO-GO! – MY LAB
   The player's own lab: it starts dusty and broken. Coins (5% of each
   round's score) pay to renovate it, then to buy apparatus, decorations
   and upgrades. Everything is drawn here as one SVG (viewBox 400 x 250).
   Exposes window.Lab = { RENO, DECO, UP, POWER, svg(state, sky), ... }.
   ===================================================================== */
(function (root) {
  'use strict';

  /* ---------- what can be bought ---------- */
  var RENO = [   // basic renovation (all 10 before the shop opens)
    { id: 'trash',   name: 'Sweep up the trash',            icon: 'broom',  cost: 60,  at: [22, 86] },
    { id: 'boxes',   name: 'Clear out the old boxes',       icon: 'broom',  cost: 60,  at: [89, 85] },
    { id: 'bulb',    name: 'Replace the flickering bulb',   icon: 'wrench', cost: 80,  at: [47, 16] },
    { id: 'benches', name: 'Scrub the lab benches',         icon: 'broom',  cost: 100, at: [32, 60] },
    { id: 'stools',  name: 'Repair the stools',             icon: 'hammer', cost: 100, at: [62, 84] },
    { id: 'cabinet', name: 'Fix the wooden cabinet',        icon: 'hammer', cost: 120, at: [10, 40] },
    { id: 'rack',    name: 'Fix the metal rack',            icon: 'hammer', cost: 120, at: [89, 41] },
    { id: 'taps',    name: 'Repair the sinks and taps',     icon: 'wrench', cost: 140, at: [76, 57] },
    { id: 'window',  name: 'Unboard and clean the window',  icon: 'hammer', cost: 150, at: [59, 41] },
    { id: 'walls',   name: 'Patch and paint the walls',     icon: 'paint',  cost: 180, at: [28, 24] }
  ];
  var DECO = [   // apparatus and decorations (after renovation)
    { id: 'plant',      name: 'Potted plant',                 kind: 'Decoration', cost: 90 },
    { id: 'safety',     name: '"Goggles on!" safety poster',  kind: 'Decoration', cost: 100 },
    { id: 'clock',      name: 'Wall clock',                   kind: 'Decoration', cost: 120 },
    { id: 'poster',     name: 'Periodic table poster',        kind: 'Decoration', cost: 150 },
    { id: 'beakers',    name: 'Beaker set',                   kind: 'Apparatus',  cost: 160 },
    { id: 'model',      name: 'Molecule model kit',           kind: 'Apparatus',  cost: 180 },
    { id: 'burner',     name: 'Bunsen burner',                kind: 'Apparatus',  cost: 200 },
    { id: 'microscope', name: 'Microscope',                   kind: 'Apparatus',  cost: 260 },
    { id: 'distill',    name: 'Distillation kit',             kind: 'Apparatus',  cost: 300 },
    { id: 'chalkboard', name: 'Chalkboard',                   kind: 'Apparatus',  cost: 200 },
    { id: 'magnifier',  name: 'Magnifying glass',             kind: 'Apparatus',  cost: 220 },
    { id: 'mirror',     name: 'Mirror',                       kind: 'Apparatus',  cost: 240 }
  ];
  var UP = [     // upgrades: each has two levels
    { id: 'bench', name: 'Bench tops', levels: [{ name: 'Black epoxy bench tops', cost: 250 }, { name: 'Teal premium bench tops', cost: 400 }] },
    { id: 'light', name: 'Lighting',   levels: [{ name: 'LED ceiling panels', cost: 200 }, { name: 'Warm pendant lights', cost: 350 }] },
    { id: 'floor', name: 'Floor',      levels: [{ name: 'Checkered vinyl floor', cost: 250 }, { name: 'Polished teal tiles', cost: 400 }] }
  ];
  var POWER = [  // coin-only power-ups, cheapest first
    { id: 'scanner',  name: '50/50 Scanner',  short: '50/50',    icon: 'scanner',  cost: 60,  desc: 'Sends the 2 tray cards least likely to make a set of 4 back to the board.' },
    { id: 'shield',   name: 'Safety Shield',  short: 'Shield',   icon: 'shield',   cost: 100, desc: 'Arm it, and when the tray fills up the last card goes back to the board instead of game over.' },
    { id: 'freeze',   name: 'Time Freeze',    short: 'Freeze',   icon: 'freeze',   cost: 140, desc: 'Stops the clock for 20 seconds.' },
    { id: 'peeker',   name: 'The Peeker',     short: 'Peek',     icon: 'peeker',   cost: 220, desc: 'Opens the study notes for this board for 15 seconds.' },
    { id: 'catalyst', name: 'Catalyst Boost', short: 'Catalyst', icon: 'catalyst', cost: 240, desc: 'Double points (and so double coins) for every set you match in the next minute.' }
  ];
  var OLD_POWER_PRICE = { scanner: 30, shield: 50, freeze: 70, peeker: 110, catalyst: 120 };
  function legacyPowerSpent(st) { var b = st.buys || {}, t = 0; Object.keys(OLD_POWER_PRICE).forEach(function (k) { t += (b[k] || 0) * OLD_POWER_PRICE[k]; }); return t; }
  var COIN_RATE = 0.05;   // Beginner rounds earn no coins

  /* ---------- drawing helpers ---------- */
  function R(x, y, w, h, f, ex) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + f + '"' + (ex || '') + '/>'; }
  function P(d, f, ex) { return '<path d="' + d + '" fill="' + f + '"' + (ex || '') + '/>'; }
  function L(d, c, w, ex) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + (w || 1.5) + '" stroke-linecap="round" stroke-linejoin="round"' + (ex || '') + '/>'; }
  function C(x, y, r, f, ex) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"' + (ex || '') + '/>'; }
  function S(c, w) { return ' stroke="' + c + '" stroke-width="' + (w || 1.4) + '"'; }

  /* a bought item the player can tap (and, for DECO items, move): pos = { id: [dx, dy] } in viewBox units */
  function item(id, inner, pos) {
    var p = (pos || {})[id] || [0, 0];
    return '<g class="li' + (pos ? ' mov' : '') + '" data-li="' + id + '"' + (p[0] || p[1] ? ' transform="translate(' + p[0] + ' ' + p[1] + ')"' : '') + '><g class="li-in">' + inner + '</g></g>';
  }
  var uid = 0;
  /* st = { fix: {id:1}, deco: {id:1}, up: {bench:0..2, light:0..2, floor:0..2} }, skySvg = function(w,h) */
  function svg(st, skySvg, opts) {
    st = st || {}; opts = opts || {};
    var f = st.fix || {}, d = st.deco || {}, u = st.up || {}, pos = st.pos || {}, n = ++uid, s = '';
    var wallsOk = f.walls, lit = f.bulb;
    /* --- wall --- */
    s += '<defs><linearGradient id="lw' + n + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + (wallsOk ? '#e9f3ef' : '#cfc7b4') + '"/><stop offset="1" stop-color="' + (wallsOk ? '#d8e9e3' : '#b9b09a') + '"/></linearGradient>' +
         '<radialGradient id="lg' + n + '" cx=".5" cy=".1" r=".75"><stop offset="0" stop-color="#fff6cf" stop-opacity="' + (lit ? (u.light >= 2 ? '.55' : '.4') : '.12') + '"/><stop offset="1" stop-color="#fff6cf" stop-opacity="0"/></radialGradient>' +
         '<pattern id="lt' + n + '" width="40" height="20" patternUnits="userSpaceOnUse"><path d="M0 10h40M0 0v10M20 10v10" stroke="' + (wallsOk ? '#c9dcd5' : '#a89f88') + '" stroke-width="1" fill="none"/></pattern></defs>';
    s += R(0, 0, 400, 172, 'url(#lw' + n + ')');
    if (wallsOk) s += R(0, 120, 400, 52, 'url(#lt' + n + ')') + R(0, 118, 400, 3, '#9cc9bd');
    else {
      s += P('M30 20q20 10 10 30t25 20q-18 14-35 6z', '#ddd6c4') + P('M300 14q30 4 24 26t30 26q-30 4-46-14z', '#ddd6c4') + P('M120 104q22-6 30 10t-12 18q-16-2-18-28z', '#ddd6c4');
      s += L('M70 30l8 10l-4 8l7 9M248 18l-6 12l6 6M352 92l-8 8l3 10', '#8d846d', 1.2) + P('M0 150h400v22H0z', '#a59c84', ' opacity=".35"');
      s += P('M90 40h44v38l-8-6-6 8-8-10-8 6-6-4-8 6z', '#d9cfae', S('#9b9174', 1.2)) + L('M96 48h30M96 54h22M96 60h26', '#b3a785', 1.5);   // torn old poster
    }
    /* --- ceiling + lights --- */
    s += R(0, 0, 400, 10, wallsOk ? '#cfe0da' : '#8f8771');
    var lights = '';
    if (u.light >= 1) {
      lights += R(110, 10, 60, 6, '#f4f8fb', S('#b7c6cc', 1)) + R(230, 10, 60, 6, '#f4f8fb', S('#b7c6cc', 1));
      if (u.light >= 2) [68, 200, 344].forEach(function (x) { lights += L('M' + x + ' 10v8', '#6d6d6d', 1.2) + P('M' + (x - 9) + ' 27q9-11 18 0z', '#e3a548', S('#a36e22', 1)) + C(x, 27.5, 2.6, '#fff3c2'); });
    } else {
      lights += L('M200 0v20', '#55524a', 1.3) + C(200, 25, 6, lit ? '#fff1b0' : '#b8b39f', S(lit ? '#e0b74a' : '#8b8676', 1.2) + (lit ? '' : ' class="lab-flicker"')) + R(197, 17, 6, 4, '#6d695c');
    }
    s += lit ? item('light', R(60, 0, 280, 32, 'transparent') + lights) : lights;
    s += R(0, 0, 400, 250, 'url(#lg' + n + ')', ' pointer-events="none"');
    /* --- window --- */
    s += R(164, 30, 72, 64, '#fff', S(wallsOk ? '#9fbab3' : '#7b735e', 2));
    if (f.window && skySvg) s += '<g transform="translate(168 34)">' + skySvg(64, 56) + '</g>';
    else s += R(168, 34, 64, 56, f.window ? '#bfe3f2' : '#9d9a85');
    s += f.window ? item('window', R(164, 30, 72, 64, 'transparent') + '<g class="li-sash">' + R(168, 62, 64, 28, '#dff1f7', ' opacity=".55"') + L('M168 62h64M200 62v28', '#fff', 3) + '</g>' + L('M200 34v28', '#fff', 3)) : L('M200 34v56M168 62h64', '#fff', 3);
    if (!f.window) {
      s += R(164, 30, 72, 64, '#6f6a55', ' opacity=".35"');
      [[160, 42, -8], [160, 60, 6], [160, 78, -4]].forEach(function (b) { s += '<rect x="' + b[0] + '" y="' + b[1] + '" width="80" height="11" rx="2" fill="#a17a4c" stroke="#6e5230" stroke-width="1.2" transform="rotate(' + b[2] + ' 200 ' + (b[1] + 5) + ')"/>'; });
      s += C(166, 47, 1.3, '#4b3a22') + C(234, 41, 1.3, '#4b3a22') + C(166, 66, 1.3, '#4b3a22');
    }
    s += R(160, 94, 80, 5, '#fff', S(wallsOk ? '#9fbab3' : '#7b735e', 1.2));
    /* --- wall decorations --- */
    if (d.poster) {
      var pt = R(88, 32, 60, 44, '#fffdf6', S('#3d5f63', 1.4));
      var cols = ['#7fc6e8', '#ffd76b', '#f29b8a', '#a6dd8f', '#c8b4ec'];
      for (var r = 0; r < 5; r++) for (var c = 0; c < 9; c++) if (!(r === 0 && c > 0 && c < 8) && !(r < 3 && c > 1 && c < 7 && r > 0) ) pt += R(91 + c * 6.1, 40 + r * 6.6, 5, 5.4, cols[(c + r) % 5]);
      s += item('poster', pt + R(104, 35, 34, 3, '#3d5f63'), pos);
    }
    if (d.clock) s += item('clock', C(272, 52, 13, '#fff', S('#3d5f63', 2)) + '<g class="li-hands">' + C(272, 52, 9, 'transparent') + L('M272 52v-8M272 52l6 4', '#2b3a3c', 1.6) + '</g>' + C(272, 52, 1.5, '#e0533b'), pos);
    if (d.safety) s += item('safety', R(298, 34, 30, 40, '#ffe27a', S('#a8851e', 1.2)) + C(313, 50, 8, 'none', S('#2b3a3c', 2)) + L('M305 50h16', '#2b3a3c', 2) + R(302, 63, 22, 3, '#2b3a3c') + R(305, 68, 16, 2.5, '#2b3a3c'), pos);
    /* --- floor --- */
    var fl = u.floor || 0;
    s += R(0, 172, 400, 78, fl === 2 ? '#7cc0b4' : fl === 1 ? '#efe9dc' : '#8f8d86');
    if (fl === 1) for (var fx = 0; fx < 400; fx += 20) for (var fy = 172; fy < 250; fy += 13) if (((fx / 20) + Math.round((fy - 172) / 13)) % 2) s += R(fx, fy, 20, 13, '#3d4b55');
    if (fl === 2) { for (var tx = 0; tx <= 400; tx += 25) s += L('M' + tx + ' 172v78', '#a9dcd2', 1); for (var ty = 185; ty < 250; ty += 16) s += L('M0 ' + ty + 'h400', '#a9dcd2', 1); s += P('M40 250L120 172h40L90 250z', '#fff', ' opacity=".18"'); }
    if (!fl) s += P('M40 200q30-8 60 2q-20 12-60-2z', '#77746b', ' opacity=".5"') + P('M250 232q40-10 70 4q-30 10-70-4z', '#77746b', ' opacity=".45"');
    s += R(0, 170, 400, 3, '#6c6a62', ' opacity=".5"');
    /* --- cabinet (left) --- */
    if (f.cabinet) {
      s += R(8, 58, 62, 118, '#c58f55', S('#7d5328', 1.6)) + R(13, 64, 25, 64, '#d9eef2', S('#7d5328', 1.2)) + R(40, 64, 25, 64, '#d9eef2', S('#7d5328', 1.2));
      s += L('M13 96h52', '#7d5328', 1.4) + P('M18 92l3-10h4l3 10z', '#9fd4e6', S('#3d5f63', 1)) + R(46, 82, 5, 10, '#f6c67a', S('#3d5f63', 1)) + P('M20 124l4-9h3l4 9z', '#b9e3a8', S('#3d5f63', 1)) + C(53, 120, 5, '#f8b5c4', S('#3d5f63', 1));
      s += R(13, 134, 52, 36, '#b47e45', S('#7d5328', 1.2)) + C(36, 152, 2, '#7d5328') + C(42, 152, 2, '#7d5328');
    } else {
      s += '<g transform="rotate(-4 40 176)">' + R(8, 60, 62, 116, '#8c6a46', S('#4f3a22', 1.6)) + R(13, 66, 25, 62, '#5e4a33') + R(40, 66, 25, 62, '#5e4a33') + L('M13 98h52', '#4f3a22', 1.4) +
        P('M18 94l3-9h4l3 9z', '#c9c2ae', S('#4f3a22', 1)) + L('M20 124l12-6', '#c9c2ae', 2) + R(13, 134, 52, 36, '#7a5c3c', S('#4f3a22', 1.2)) + L('M24 70l8 12l-6 10', '#3b2c1b', 1.2) + '</g>';
      s += '<g transform="rotate(28 66 66)">' + R(66, 66, 24, 60, '#7a5c3c', S('#4f3a22', 1.3)) + '</g>';   // hanging door
    }
    if (d.model) s += item('model', L('M24 46l12-6l12 6M36 40v-8', '#3d5f63', 2) + C(24, 47, 5, '#2b2b2b') + C(48, 47, 5, '#e0533b') + C(36, 40, 6, '#2b2b2b') + C(36, 30, 4, '#f4f4f4', S('#9aa', 1)) + C(17, 52, 3.5, '#f4f4f4', S('#9aa', 1)) + C(55, 52, 3.5, '#f4f4f4', S('#9aa', 1)), pos);
    /* --- rack (right) --- */
    if (f.rack) {
      s += R(338, 50, 4, 128, '#7d8b92') + R(388, 50, 4, 128, '#7d8b92');
      [56, 88, 120, 152].forEach(function (y) { s += R(336, y, 58, 5, '#a9b6bc', S('#6d7a80', 1)); });
      s += R(346, 74, 9, 14, '#8fc9e0', S('#3d5f63', 1)) + R(358, 70, 9, 18, '#f6c67a', S('#3d5f63', 1)) + R(370, 76, 12, 12, '#c8b4ec', S('#3d5f63', 1)) + R(346, 106, 34, 14, '#d8ecf0', S('#3d5f63', 1)) + R(350, 138, 10, 14, '#b9e3a8', S('#3d5f63', 1));
    } else {
      s += R(338, 52, 4, 126, '#8a5a3a') + R(388, 50, 4, 128, '#8a5a3a');
      s += R(336, 56, 58, 5, '#9b6a45') + '<g transform="rotate(14 340 92)">' + R(336, 88, 58, 5, '#9b6a45') + '</g>' + R(336, 150, 58, 5, '#9b6a45');
      s += L('M348 64v6M362 60v9M380 150l6 6', '#6e3f24', 1.2) + P('M350 148l8-10l6 10z', '#c9c2ae', S('#6e5a3a', 1));
    }
    if (st.green) s += '<g class="green-plant">' + R(160, 94, 80, 4, '#c9d6d2', S('#9fbab3', 1)) + plant(greenStage(st.green), 222, 94) + '</g>';   // PROTOTYPE: grows with green points from Orgo-Snap!
    if (d.plant) s += item('plant', P('M352 34l4 16h14l4-16z', '#d07a4a', S('#8c4a25', 1.2)) + '<g class="li-leaves">' + P('M363 34q-14-14-6-26q8 10 6 26zM363 34q12-16 2-28M363 34q16-4 18-18q-14 2-18 18z', '#5fae6a', S('#3d7a46', 1)) + '</g>', pos);
    /* --- benches --- */
    var top = ['#f2f4f3', '#2f3438', '#0f7a7a'][u.bench || 0], topEdge = ['#c9cfcd', '#1b1f22', '#0a5757'][u.bench || 0];
    function bench(x, w, tapX) {
      var b = R(x, 146, w, 10, f.benches ? top : '#b9b4a4', S(f.benches ? topEdge : '#7f7966', 1.4)) + R(x + 4, 156, w - 8, 58, f.benches ? '#dfe5e4' : '#a7a290', S(f.benches ? '#a3adab' : '#6f6a58', 1.4));
      for (var i = 0; i < 3; i++) {
        var dx = x + 8 + i * ((w - 16) / 3), dw = (w - 16) / 3 - 4;
        if (!f.benches && i === 1) b += R(dx, 162, dw, 46, '#57534a') + '<g transform="skewY(-12) translate(0 ' + (dx * 0.21) + ')">' + R(dx - dw * 0.75, 162, dw * 0.75, 46, '#c8c2b0', S('#6f6a58', 1.2)) + '</g>';
        else b += R(dx, 162, dw, 46, f.benches ? '#eef2f1' : '#b5b09e', S(f.benches ? '#a3adab' : '#6f6a58', 1.1)) + R(dx + dw / 2 - 6, 168, 12, 3, f.benches ? '#7d8b92' : '#6f6a58');
      }
      b += R(tapX - 14, 147, 28, 6, f.taps ? '#9fb3b8' : '#6d6957', ' rx="2"');
      b += f.taps ? item('taps', R(tapX - 1, 118, 24, 30, 'transparent') + L('M' + tapX + ' 147v-14q0-6 6-6h4v6', '#8fa3a8', 3) + '<path class="li-water" d="M' + (tapX + 10) + ' 134v12" stroke="#7fc6e8" stroke-width="2.4" stroke-linecap="round"/>') : L('M' + tapX + ' 147v-10l9 4', '#7a5a3a', 3) + C(tapX + 10, 146, 1.6, '#6fb6d8');
      if (!f.benches) b += P('M' + (x + 18) + ' 148q10-4 20 0q-10 4-20 0z', '#6d6957', ' opacity=".6"') + R(x + w - 46, 138, 22, 9, '#d8c79a', S('#8e7c4a', 1) + ' transform="rotate(-8 ' + (x + w - 35) + ' 142)"') + L('M' + (x + 60) + ' 146l6-5l4 4', '#c9c2ae', 1.4);
      return b;
    }
    s += bench(28, 160, 64) + bench(212, 160, 332);
    /* --- apparatus on the benches --- */
    if (d.beakers) s += item('beakers', P('M96 146v-16h12v16z', '#cfeef7', S('#3d5f63', 1.2)) + R(96, 138, 12, 8, '#7fc6e8') + P('M112 146v-22h10v22z', '#e8f7fb', S('#3d5f63', 1.2)) + R(112, 134, 10, 12, '#f29b8a') + P('M126 146l5-16h4l5 16z', '#e8f7fb', S('#3d5f63', 1.2)) + P('M127 146l3-8h6l3 8z', '#a6dd8f') + '<g class="li-bubbles">' + C(102, 134, 1.6, '#fff') + C(117, 130, 1.4, '#fff') + C(131, 134, 1.3, '#fff') + '</g>', pos);
    if (d.microscope) s += item('microscope', R(150, 141, 24, 5, '#3d4b55') + L('M168 141v-10q0-6-6-10', '#3d4b55', 4) + '<g transform="rotate(-30 158 118)">' + R(154, 104, 8, 20, '#e8eef0', S('#3d4b55', 1.2)) + '</g>' + R(156, 128, 14, 3, '#3d4b55'), pos);
    if (d.burner) s += item('burner', R(236, 140, 18, 6, '#3d4b55') + R(242, 122, 6, 18, '#9aa6ab', S('#3d4b55', 1)) + '<g class="li-flame"><path class="lab-flame" d="M245 121q-6-8 0-16q6 8 0 16z" fill="#6fa8ff" opacity=".9"/><path class="lab-flame" d="M245 120q-3-5 0-9q3 4 0 9z" fill="#ffd36b"/></g>' + L('M256 143q16 2 18 14', '#e0a62e', 2), pos);
    if (d.distill) s += item('distill', C(292, 132, 9, '#e8f7fb', S('#3d5f63', 1.2)) + R(289, 116, 6, 8, '#e8f7fb', S('#3d5f63', 1)) + P('M287 134h10a5 5 0 0 1-10 0z', '#c8b4ec') + L('M295 118l26 14', '#3d5f63', 2.5) + L('M300 121l16 9', '#8fc9e0', 4) + P('M318 146v-12h10v12z', '#e8f7fb', S('#3d5f63', 1.2)) + R(318, 140, 10, 6, '#c8b4ec') + R(284, 141, 16, 5, '#3d4b55'), pos);
    /* --- Dec 2026 items: chalkboard (easel on the floor), magnifying glass (right bench), mirror (wall) --- */
    if (d.chalkboard) s += item('chalkboard', L('M326 236l8-56M366 236l-8-56M346 180v-6', '#8a5a3a', 3) + R(318, 168, 56, 40, '#2f4a3a', S('#8a5a3a', 3) + ' rx="2"') +
      L('M326 182h14M326 190l6 6l6-6M346 182q6 10 0 18M354 186h12M356 194h8', '#e9f1e4', 1.4) + R(320, 208, 52, 3, '#8a5a3a'), pos);
    if (d.magnifier) s += item('magnifier', L('M359 142l11 4', '#6e4a2a', 3.2) + C(352, 139, 6, '#dff1f7', S('#3d4b55', 2)) + L('M349 136q2-2 5-2', '#fff', 1.2), pos);
    if (d.mirror) s += item('mirror', '<ellipse cx="248" cy="52" rx="8.5" ry="13" fill="#cfe6ee" stroke="#a68836" stroke-width="2.4"/>' + L('M244 45q2-4 6-4M243 53q2-6 4-8', '#fff', 1.3), pos);
    /* --- stools --- */
    function stool(x, y, ok) {
      if (ok) return P('M' + (x - 13) + ' ' + y + 'h26l-4 4h-18z', '#3d5f63') + C(x, y - 2, 13, '#4f7c80', S('#2f5357', 1.2) + ' transform="scale(1 .35) translate(0 ' + ((y - 2) / 0.35 - (y - 2)) + ')"') + L('M' + (x - 9) + ' ' + (y + 3) + 'l-4 30M' + (x + 9) + ' ' + (y + 3) + 'l4 30M' + x + ' ' + (y + 3) + 'v30M' + (x - 11) + ' ' + (y + 20) + 'h22', '#55636a', 2.2);
      return L('M' + (x - 9) + ' ' + (y + 3) + 'l-4 30M' + (x + 9) + ' ' + (y + 3) + 'l4 30M' + (x - 11) + ' ' + (y + 20) + 'h22', '#6e6a5c', 2.2) + P('M' + (x - 12) + ' ' + y + 'h24', '#5a564a', S('#5a564a', 2));
    }
    if (f.stools) s += item('stool1', stool(120, 206, true), pos) + item('stool2', stool(200, 200, true), pos) + item('stool3', stool(286, 208, true), pos);   // movable in Arrange mode
    else {
      s += stool(120, 206, false) + stool(200, 200, false);
      s += '<g transform="rotate(78 286 226)">' + stool(286, 208, true) + '</g>';
    }
    /* --- boxes --- */
    if (!f.boxes) {
      s += R(330, 210, 40, 30, '#c79a5f', S('#8a6331', 1.3)) + L('M330 218h40M350 210v8', '#8a6331', 1.2);
      s += '<g transform="rotate(-10 380 222)">' + R(362, 200, 34, 26, '#d4a96f', S('#8a6331', 1.3)) + L('M362 208h34', '#8a6331', 1.2) + '</g>';
      s += R(346, 190, 30, 20, '#c79a5f', S('#8a6331', 1.2)) + P('M346 190l-8-8h20l8 8z', '#d9b47e', S('#8a6331', 1)) + R(8, 214, 30, 24, '#c79a5f', S('#8a6331', 1.3));
    }
    /* --- trash --- */
    if (!f.trash) {
      [[62, 232, 10], [150, 238, -14], [238, 224, 20], [312, 244, 6], [96, 246, -4]].forEach(function (p) { s += '<rect x="' + p[0] + '" y="' + p[1] + '" width="16" height="11" fill="#f3efe2" stroke="#9b9580" stroke-width="1" transform="rotate(' + p[2] + ' ' + p[0] + ' ' + p[1] + ')"/>'; });
      s += C(180, 236, 6, '#e8e2cf', S('#9b9580', 1)) + C(270, 240, 5, '#e8e2cf', S('#9b9580', 1)) + P('M210 244l6-5l3 6zM222 246l4-6l5 5z', '#cfe6ea', S('#7f9aa0', 0.8)) + P('M40 228q10-4 18 2q-8 4-18-2z', '#6b5b45', ' opacity=".6"');
    }
    /* flood: the tap was left running too long (labplay.js) */
    if (flooded(st)) s += '<g class="lab-flood"><path d="M0 172q25-5 50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0V250H0z" fill="#5fb6e0" opacity=".55"/>' +
      '<path class="flood-wave" d="M-50 178q25-5 50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0" fill="none" stroke="#e6f6ff" stroke-width="2" opacity=".8"/>' +
      [[60, 205], [170, 228], [250, 198], [340, 232]].map(function (p) { return '<ellipse class="flood-ripple" cx="' + p[0] + '" cy="' + p[1] + '" rx="16" ry="4" fill="none" stroke="#e6f6ff" stroke-width="1.4"/>'; }).join('') + '</g>';
    if (opts.extra) s += opts.extra;   // e.g. the freed plushies walking around (drawn by labplay.js)
    /* sparkles when everything is renovated */
    if (opts.sparkle) s += '<path class="lab-spark" d="M60 30l2 5l5 2l-5 2l-2 5l-2-5l-5-2l5-2z" fill="#ffd54a"/><path class="lab-spark s2" d="M330 20l2 5l5 2l-5 2l-2 5l-2-5l-5-2l5-2z" fill="#ffd54a"/>';
    return '<svg class="lab-svg" viewBox="0 0 400 250" preserveAspectRatio="' + (opts.slice ? 'xMidYMid slice' : 'xMidYMid meet') + '" role="img" aria-label="' + (opts.label || 'Your lab') + '">' + s + '</svg>';
  }

  /* PROTOTYPE: green points (picking the greener product in Orgo-Snap!) grow a plant on the windowsill */
  var GREEN_STAGES = [1, 3, 6, 10, 15];   // points needed for stage 1..5
  var GREEN_NAMES = ['', 'Seedling', 'Sprout', 'Young plant', 'Bushy plant', 'In flower'];
  function greenStage(n) { var k = 0; GREEN_STAGES.forEach(function (t, i) { if (n >= t) k = i + 1; }); return k; }
  function plant(stage, x, y) {   // pot base at (x, y); grows upwards
    var s = P('M' + (x - 9) + ' ' + (y - 12) + 'h18l-3 12h-12z', '#d07a4a', S('#8c4a25', 1.1)) + R(x - 10, y - 14, 20, 3, '#b8653a');
    var g = '#5fae6a', gs = S('#3d7a46', 0.9);
    if (stage >= 1) s += L('M' + x + ' ' + (y - 14) + 'v-5', '#3d7a46', 1.6) + P('M' + x + ' ' + (y - 18) + 'q-6-1-7-6q6 0 7 6z', g, gs) + P('M' + x + ' ' + (y - 18) + 'q6-1 7-6q-6 0-7 6z', g, gs);
    if (stage >= 2) s += L('M' + x + ' ' + (y - 18) + 'v-9', '#3d7a46', 1.6) + P('M' + x + ' ' + (y - 26) + 'q-8-1-10-8q8 0 10 8z', g, gs) + P('M' + x + ' ' + (y - 24) + 'q8-2 10-9q-8 1-10 9z', g, gs);
    if (stage >= 3) s += L('M' + x + ' ' + (y - 27) + 'v-10', '#3d7a46', 1.6) + P('M' + x + ' ' + (y - 35) + 'q-10 0-13-8q10-1 13 8z', g, gs) + P('M' + x + ' ' + (y - 33) + 'q10-2 13-10q-10 0-13 10z', g, gs);
    if (stage >= 4) s += P('M' + x + ' ' + (y - 37) + 'q-4-10 0-16q4 6 0 16z', '#6fbf78', gs) + P('M' + (x - 3) + ' ' + (y - 22) + 'q-12 2-15-4q10-4 15 4z', g, gs) + P('M' + (x + 3) + ' ' + (y - 30) + 'q12 1 15-5q-10-3-15 5z', g, gs);
    if (stage >= 5) [[-9, -44], [8, -42], [0, -52], [-14, -30], [14, -36]].forEach(function (f) { s += C(x + f[0], y + f[1], 3.2, '#f2a7c3', S('#c2577f', 0.8)) + C(x + f[0], y + f[1], 1.2, '#ffd54a'); });
    return s;
  }
  function plantSvg(stage) { return '<svg viewBox="196 34 52 64" width="78" height="96" aria-hidden="true">' + plant(stage, 222, 94) + '</svg>'; }
  function fixedCount(st) { return RENO.filter(function (r) { return (st.fix || {})[r.id]; }).length; }
  function renovated(st) { return fixedCount(st) === RENO.length; }
  /* coins = earned − everything bought (works with max-merging across devices) */
  var FLOOD_CLEAN = 50;
  function flooded(st) { return (st.floods || 0) > (st.cleans || 0); }
  function priceOf(st) {
    var spent = 0, f = st.fix || {}, d = st.deco || {}, u = st.up || {}, b = st.buys || {};
    RENO.forEach(function (r) { if (f[r.id]) spent += r.cost; });
    DECO.forEach(function (r) { if (d[r.id]) spent += r.cost; });
    UP.forEach(function (r) { for (var i = 0; i < (u[r.id] || 0); i++) spent += r.levels[i].cost; });
    // power-ups: what was actually paid (prices changed once, so older purchases keep their old price)
    if (st.powerSpent != null) spent += st.powerSpent;
    else POWER.forEach(function (p) { spent += (b[p.id] || 0) * (OLD_POWER_PRICE[p.id] || p.cost); });
    spent += (st.cleans || 0) * FLOOD_CLEAN;   // cleaning up after leaving the tap running (labplay.js)
    return spent;
  }
  function giftSum(st) { var g = st.gifts || {}, n = 0; Object.keys(g).forEach(function (k) { n += +g[k] || 0; }); return n; }   // coins given by the admin (bank.gifts)
  function coins(st) { return Math.max(0, Math.floor(st.earned || 0) + giftSum(st) - priceOf(st)); }
  function owned(st, id) { return Math.max(0, ((st.buys || {})[id] || 0) - ((st.used || {})[id] || 0)); }

  root.Lab = { greenStage: greenStage, plantSvg: plantSvg, GREEN_STAGES: GREEN_STAGES, GREEN_NAMES: GREEN_NAMES, FLOOD_CLEAN: FLOOD_CLEAN, flooded: flooded, legacyPowerSpent: legacyPowerSpent, RENO: RENO, DECO: DECO, UP: UP, POWER: POWER, COIN_RATE: COIN_RATE, svg: svg, fixedCount: fixedCount, renovated: renovated, coins: coins, owned: owned, priceOf: priceOf };
})(window);
