/* =====================================================================
   ORGO-GO! – PLUSHIE SHELF
   17 animal plushies, one per class of compound, each trapped in a
   frosted glass jar. The jar cracks a little more as the player clears
   sets of that series, until the glass shatters and the plushie is free.
   Exposes window.Plush = { ANIMALS, STAGES, stage(count), jar(id, stage, size), plush(id) }.
   ===================================================================== */
(function (root) {
  'use strict';

  /* sets of a series cleared → glass stage (4 = "Familiar": glass gone) */
  var STAGES = [
    { min: 0,  name: 'Sealed' },
    { min: 1,  name: 'Cracked' },
    { min: 3,  name: 'Fractured' },
    { min: 6,  name: 'Shattering' },
    { min: 10, name: 'Familiar' }
  ];
  function stage(count) { var s = 0; STAGES.forEach(function (st, i) { if (count >= st.min) s = i; }); return s; }

  /* ---------- drawing helpers (viewBox 0 0 100 100, plush sits on y≈97) ---------- */
  function E(cx, cy, rx, ry, fill, extra) { return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"' + (extra || '') + '/>'; }
  function C(cx, cy, r, fill, extra) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '"' + (extra || '') + '/>'; }
  function P(d, fill, extra) { return '<path d="' + d + '" fill="' + fill + '"' + (extra || '') + '/>'; }
  function line(d, col, w) { return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + (w || 1.6) + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function ol(col) { return ' stroke="' + col + '" stroke-width="1.6"'; }
  function eyes(y, dx, r) {
    y = y || 46; dx = dx || 9; r = r || 3.4;
    return C(50 - dx, y, r, '#2b2622') + C(50 + dx, y, r, '#2b2622') + C(50 - dx + 1.1, y - 1.2, r * 0.36, '#fff') + C(50 + dx + 1.1, y - 1.2, r * 0.36, '#fff');
  }
  function blush(y, dx) { y = y || 52; dx = dx || 15; return E(50 - dx, y, 4.2, 2.4, '#ff8fa0', ' opacity=".55"') + E(50 + dx, y, 4.2, 2.4, '#ff8fa0', ' opacity=".55"'); }
  function smile(y) { y = y || 53; return line('M46.5 ' + y + 'q1.75 2 3.5 0q1.75 2 3.5 0', '#3a2f2a', 1.3); }
  function stitch(d, col) { return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="1.1" stroke-dasharray="2.2 2" stroke-linecap="round" opacity=".7"/>'; }
  /* the usual sitting plush: body, little feet and arms, round head */
  function base(c, o) {
    o = o || {};
    var s = '';
    s += E(37, 93, 9, 5.5, c.feet || c.main, ol(c.line)) + E(63, 93, 9, 5.5, c.feet || c.main, ol(c.line));
    s += E(50, 76, 24, 19, c.main, ol(c.line));
    if (c.belly) s += E(50, 79, 14, 12, c.belly);
    s += stitch('M50 64v26', c.line);
    s += '<ellipse cx="27" cy="74" rx="6" ry="9" transform="rotate(25 27 74)" fill="' + (c.arm || c.main) + '"' + ol(c.line) + '/>';
    s += '<ellipse cx="73" cy="74" rx="6" ry="9" transform="rotate(-25 73 74)" fill="' + (c.arm || c.main) + '"' + ol(c.line) + '/>';
    if (!o.noHead) s += C(50, 46, o.headR || 23, c.head || c.main, ol(c.line));
    return s;
  }

  /* ---------- the 17 plushies ---------- */
  var DRAW = {
    /* phenol ("f-enol") – a frog holding a little benzene-ring cushion with an OH on top */
    frog: function () {
      var c = { main: '#7cc4a0', line: '#3e7a5c', belly: '#e6f4c8', feet: '#69b38f', head: '#7cc4a0' };
      var s = base(c, { headR: 22 });
      s += C(37, 28, 8.5, c.main, ol(c.line)) + C(63, 28, 8.5, c.main, ol(c.line));
      s += C(37, 28, 5, '#fff') + C(63, 28, 5, '#fff') + C(37.6, 28.6, 3, '#2b2622') + C(63.6, 28.6, 3, '#2b2622') + C(38.6, 27.4, 1, '#fff') + C(64.6, 27.4, 1, '#fff');
      s += line('M40 52q10 7 20 0', '#2f5e47', 1.6);
      s += E(34, 51, 4, 2.3, '#ff8fa0', ' opacity=".55"') + E(66, 51, 4, 2.3, '#ff8fa0', ' opacity=".55"');
      s += P('M50 70l9 5v10l-9 5l-9-5V75z', '#f5edcf', ol('#a68836')) + line('M45 74.5l4.5-2.6M55.5 77.5v5M49.5 87.5l-4.5-2.6', '#a68836', 1.3);
      s += line('M50 70v-4', '#a68836', 1.3) + '<text x="50" y="65" font-family="Nunito, sans-serif" font-weight="800" font-size="6" fill="#d6271c" text-anchor="middle">OH</text>';
      return s;
    },
    turtle: function () {
      var c = { main: '#9ccf6a', line: '#4f7a33', belly: '#f3e6b3', feet: '#86bd55' };
      var s = E(50, 74, 32, 23, '#6f9a3e', ol('#4a6b28'));
      s += line('M24 66l9 7l-3 12M76 66l-9 7l3 12M50 52v8M38 57l5 9M62 57l-5 9', '#4a6b28', 1.4);
      s += base(c);
      s += line('M42 72h16M42 80h16M44 88h12', '#d6c48a', 1.2);
      return s + eyes() + blush() + smile();
    },
    bunny: function () {
      var c = { main: '#fbf6f1', line: '#b9a59a', belly: '#fff', feet: '#f3e9e2' };
      var s = '<ellipse cx="39" cy="16" rx="7.5" ry="19" transform="rotate(-10 39 16)" fill="#fbf6f1"' + ol(c.line) + '/>' +
              '<ellipse cx="61" cy="16" rx="7.5" ry="19" transform="rotate(10 61 16)" fill="#fbf6f1"' + ol(c.line) + '/>' +
              '<ellipse cx="39" cy="17" rx="3.6" ry="13" transform="rotate(-10 39 17)" fill="#ffc6d0"/>' +
              '<ellipse cx="61" cy="17" rx="3.6" ry="13" transform="rotate(10 61 17)" fill="#ffc6d0"/>';
      s += base(c) + E(50, 81, 5, 4, '#ffffff', ol('#e2d6cd'));
      return s + eyes() + blush() + P('M48.3 50.5h3.4l-1.7 2z', '#f08aa0') + smile(54);
    },
    cat: function () {
      var c = { main: '#f6b26b', line: '#b9733a', belly: '#fde3c2' };
      var s = P('M30 38L31 17L46 28z', '#f6b26b', ol(c.line)) + P('M70 38L69 17L54 28z', '#f6b26b', ol(c.line));
      s += P('M33 33L33.5 22L42 28z', '#ffc6c6') + P('M67 33L66.5 22L58 28z', '#ffc6c6');
      s += base(c);
      s += line('M44 27l1 5M50 25v6M56 27l-1 5', '#d98a45', 2);
      s += eyes() + blush() + P('M48.4 50.5h3.2l-1.6 1.9z', '#c95f5f') + smile(53.5);
      s += line('M36 51h-10M36 54l-10 2M36 48l-10-2M64 51h10M64 54l10 2M64 48l10-2', '#8a5a33', 1);
      return s;
    },
    bee: function () {
      var c = { main: '#ffd54a', line: '#b78b12' };
      var s = '<ellipse cx="30" cy="58" rx="13" ry="9" transform="rotate(-30 30 58)" fill="#e6f6ff" opacity=".9"' + ol('#9cc3d6') + '/>' +
              '<ellipse cx="70" cy="58" rx="13" ry="9" transform="rotate(30 70 58)" fill="#e6f6ff" opacity=".9"' + ol('#9cc3d6') + '/>';
      s += line('M42 26q-4-10-9-12M58 26q4-10 9-12', '#3a3128', 1.6) + C(33, 14, 3, '#3a3128') + C(67, 14, 3, '#3a3128');
      s += base(c);
      s += P('M27 72q23 6 46 0v6q-23 6-46 0z', '#3a3128') + P('M30 84q20 6 40 0l-2 5q-18 5-36 0z', '#3a3128');
      return s + eyes() + blush() + smile();
    },
    otter: function () {
      var c = { main: '#a9774f', line: '#6e4a2c', belly: '#e9cfae' };
      var s = C(31, 30, 5.5, '#a9774f', ol(c.line)) + C(69, 30, 5.5, '#a9774f', ol(c.line)) + C(31, 30, 2.6, '#7d5434') + C(69, 30, 2.6, '#7d5434');
      s += base(c) + E(50, 53, 11, 7.5, '#efd9bd');
      s += eyes(44) + E(50, 49.5, 3.4, 2.4, '#3a2a20') + blush(51, 16) + smile(54);
      s += line('M42 52h-8M42 54.5l-7 2M58 52h8M58 54.5l7 2', '#6e4a2c', 0.9);
      return s;
    },
    ant: function () {
      var c = { main: '#d9584a', line: '#8f2f25', belly: '#f08a7c' };
      var s = E(50, 92, 19, 7, '#c64a3d', ol(c.line));
      s += line('M42 27q-6-12-14-10M58 27q6-12 14-10', '#5a2a22', 1.6) + C(27, 17, 3.2, '#5a2a22') + C(73, 17, 3.2, '#5a2a22');
      s += base(c);
      s += line('M27 66l-8-4M27 80l-8 3M73 66l8-4M73 80l8 3', '#8f2f25', 2);
      return s + eyes() + blush(52, 14) + smile();
    },
    butterfly: function () {
      var c = { main: '#b9a4e6', line: '#7462aa', belly: '#d9ccf5' };
      var s = '<path d="M50 62C30 30 6 36 12 56C16 70 34 70 50 66z" fill="#ffb3cf"' + ol('#d76f98') + '/>' +
              '<path d="M50 62C70 30 94 36 88 56C84 70 66 70 50 66z" fill="#ffb3cf"' + ol('#d76f98') + '/>' +
              '<path d="M50 70C34 74 20 86 30 94C38 98 46 86 50 76z" fill="#ffd98a"' + ol('#d4a443') + '/>' +
              '<path d="M50 70C66 74 80 86 70 94C62 98 54 86 50 76z" fill="#ffd98a"' + ol('#d4a443') + '/>';
      s += C(24, 52, 4, '#fff', ' opacity=".8"') + C(76, 52, 4, '#fff', ' opacity=".8"');
      s += line('M44 26q-4-12-11-14M56 26q4-12 11-14', '#4d3f7a', 1.5) + C(33, 12, 2.6, '#4d3f7a') + C(67, 12, 2.6, '#4d3f7a');
      s += E(50, 76, 13, 18, c.main, ol(c.line)) + stitch('M50 62v28', c.line) + C(50, 46, 21, c.main, ol(c.line));
      return s + eyes(46, 8) + blush(52, 13) + smile();
    },
    penguin: function () {
      var c = { main: '#3c4a6b', line: '#232c42', belly: '#fbfbf7', feet: '#f4a23c' };
      var s = base(c, { noHead: true });
      s += C(50, 46, 23, '#3c4a6b', ol(c.line));
      s += P('M50 33C45 26 33 28 32 40C31 52 40 62 50 63C60 62 69 52 68 40C67 28 55 26 50 33z', '#fbfbf7');
      s += eyes(45, 8) + P('M45.5 50h9l-4.5 5z', '#f4a23c', ol('#c97a1e')) + blush(52, 13);
      return s;
    },
    duck: function () {
      var c = { main: '#ffe066', line: '#c7a124', belly: '#fff2a8', feet: '#ff9f43' };
      var s = base(c);
      s += line('M48 23q2-7 6-8M51 23q4-5 8-4', '#c7a124', 2);
      s += eyes(44) + E(50, 53, 10, 5, '#ff9f43', ol('#d2761d')) + line('M41 53h18', '#d2761d', 1) + blush(50, 17);
      return s;
    },
    koala: function () {
      var c = { main: '#a7adb8', line: '#666c78', belly: '#e9ebef' };
      var s = C(27, 32, 12, '#a7adb8', ol(c.line)) + C(73, 32, 12, '#a7adb8', ol(c.line)) + C(27, 32, 7, '#eceef2') + C(73, 32, 7, '#eceef2');
      s += base(c);
      s += eyes(44, 10) + E(50, 51, 5.5, 7, '#3c3f47') + E(48.5, 48.5, 1.5, 2, '#7b7f8a') + blush(53, 16);
      return s;
    },
    owl: function () {
      var c = { main: '#b4835a', line: '#73502f', belly: '#f2dcbc' };
      var s = P('M29 32L30 18L40 27z', '#b4835a', ol(c.line)) + P('M71 32L70 18L60 27z', '#b4835a', ol(c.line));
      s += base(c);
      s += line('M43 74l3 3l3-3M51 74l3 3l3-3M47 82l3 3l3-3', '#c49a6c', 1.3);
      s += C(41, 45, 8.5, '#fff6e3', ol('#d9b98d')) + C(59, 45, 8.5, '#fff6e3', ol('#d9b98d'));
      s += eyes(45, 9, 4) + P('M47 51h6l-3 5z', '#f0a43a') + blush(56, 15);
      return s;
    },
    hedgehog: function () {
      var c = { main: '#ead1ae', line: '#9b7a52', belly: '#f6e7cf', arm: '#d9bb92', feet: '#d9bb92' };
      var pts = [], n = 14;
      for (var k = 0; k <= n; k++) {
        var ang = Math.PI + (k / n) * Math.PI, r = k % 2 ? 26 : 35;
        pts.push((50 + Math.cos(ang) * r).toFixed(1) + ' ' + (52 + Math.sin(ang) * r * 1.05).toFixed(1));
      }
      var s = '<path d="M' + pts.join('L') + 'L85 70L15 70z" fill="#7b5a3c"' + ol('#55391f') + '/>';
      s += base(c, { headR: 21 });
      s += eyes(47, 8) + C(50, 53, 2.8, '#3a2a20') + blush(54, 13) + smile(56.5);
      return s;
    },
    panda: function () {
      var c = { main: '#fbfbf9', line: '#9a9a96', arm: '#2e2e33', feet: '#2e2e33' };
      var s = C(31, 28, 8, '#2e2e33') + C(69, 28, 8, '#2e2e33');
      s += base(c);
      s += '<ellipse cx="41" cy="46" rx="6" ry="7.5" transform="rotate(25 41 46)" fill="#2e2e33"/><ellipse cx="59" cy="46" rx="6" ry="7.5" transform="rotate(-25 59 46)" fill="#2e2e33"/>';
      s += C(41.5, 46, 2.4, '#fff') + C(58.5, 46, 2.4, '#fff') + C(41.5, 46, 1.3, '#2e2e33') + C(58.5, 46, 1.3, '#2e2e33');
      s += E(50, 53, 3, 2, '#2e2e33') + blush(55, 16) + smile(56);
      return s;
    },
    fish: function () {
      var s = P('M78 62L96 46L94 80z', '#6cc3e8', ol('#3a8bb0'));
      s += E(48, 64, 32, 26, '#7fd0f0', ol('#3a8bb0'));
      s += P('M44 40q8-12 18-4l-4 8z', '#5bb5dd', ol('#3a8bb0')) + P('M46 80q6 10 14 6l-4-8z', '#5bb5dd', ol('#3a8bb0'));
      s += line('M64 50q4 14 0 28', '#3a8bb0', 1.3) + stitch('M24 64h30', '#3a8bb0');
      s += C(34, 58, 4, '#2b2622') + C(35.3, 56.8, 1.4, '#fff') + E(28, 66, 3.6, 2, '#ff8fa0', ' opacity=".55"') + line('M22 67q2 2 4 0', '#2b5a70', 1.3);
      s += C(16, 40, 3, 'none', ol('#7fc7e6')) + C(10, 30, 2, 'none', ol('#7fc7e6'));
      return s;
    },
    fox: function () {
      var c = { main: '#f08a3c', line: '#b05a1d', belly: '#fff4e6' };
      var s = '<path d="M70 92C92 92 96 70 84 62C80 76 74 82 66 84z" fill="#f08a3c"' + ol(c.line) + '/><path d="M86 66C90 74 88 84 80 88C84 80 84 72 86 66z" fill="#fff"/>';
      s += P('M30 40L28 14L46 28z', '#f08a3c', ol(c.line)) + P('M70 40L72 14L54 28z', '#f08a3c', ol(c.line));
      s += P('M29.5 22L28.5 14L35 19z', '#4a2a18') + P('M70.5 22L71.5 14L65 19z', '#4a2a18');
      s += base(c);
      s += P('M27 48Q36 64 50 60Q64 64 73 48Q62 54 50 52Q38 54 27 48z', '#fff4e6');
      s += eyes(44) + E(50, 54, 3, 2.2, '#3a2a20') + blush(52, 16) + line('M47 57q1.5 1.6 3 0q1.5 1.6 3 0', '#3a2f2a', 1.2);
      return s;
    },
    elephant: function () {
      var c = { main: '#9fb6d4', line: '#5f7697', belly: '#c8d7ea' };
      var s = '<ellipse cx="25" cy="44" rx="15" ry="18" transform="rotate(-12 25 44)" fill="#9fb6d4"' + ol(c.line) + '/>' +
              '<ellipse cx="75" cy="44" rx="15" ry="18" transform="rotate(12 75 44)" fill="#9fb6d4"' + ol(c.line) + '/>' +
              '<ellipse cx="25" cy="44" rx="9" ry="12" transform="rotate(-12 25 44)" fill="#f4c4d2"/>' +
              '<ellipse cx="75" cy="44" rx="9" ry="12" transform="rotate(12 75 44)" fill="#f4c4d2"/>';
      s += base(c);
      s += '<path d="M45 50C44 60 44 68 50 70C55 71 58 67 55 64" fill="none" stroke="#5f7697" stroke-width="8.5" stroke-linecap="round"/>' +
           '<path d="M45 50C44 60 44 68 50 70C55 71 58 67 55 64" fill="none" stroke="#9fb6d4" stroke-width="5.5" stroke-linecap="round"/>';
      s += eyes(43, 10) + blush(51, 17);
      return s;
    }
  };

  /* series → animal (each pairing has a little link to the chemistry) */
  var ANIMALS = {
    alkane:       { key: 'turtle',    name: 'Turtle' },
    alkene:       { key: 'bunny',     name: 'Bunny' },
    alkyne:       { key: 'cat',       name: 'Cat' },
    arene:        { key: 'bee',       name: 'Bee' },
    alcohol:      { key: 'otter',     name: 'Otter' },
    carboxylic:   { key: 'ant',       name: 'Ant' },
    ester:        { key: 'butterfly', name: 'Butterfly' },
    haloalkane:   { key: 'penguin',   name: 'Penguin' },
    aldehyde:     { key: 'duck',      name: 'Duck' },
    ketone:       { key: 'koala',     name: 'Koala' },
    ether:        { key: 'owl',       name: 'Owl' },
    acylchloride: { key: 'hedgehog',  name: 'Hedgehog' },
    amide:        { key: 'panda',     name: 'Panda' },
    amine:        { key: 'fish',      name: 'Fish' },
    nitrile:      { key: 'fox',       name: 'Fox' },
    anhydride:    { key: 'elephant',  name: 'Elephant' },
    phenol:       { key: 'frog',      name: 'Frog' }
  };

  function plush(id) { var a = ANIMALS[id]; return a ? DRAW[a.key]() : ''; }

  /* ---------- the glass jar ----------
     stage 0: frosted glass, only a dark blurry silhouette
     stage 1-3: cracks spread, frost thins, the plushie gets clearer
     stage 4: the jar is gone – shards on the floor, plushie free */
  var CRACKS = [
    [],
    ['M30 40l7 6l-3 7l6 6', 'M72 92l-6-7l3-6'],
    ['M30 40l7 6l-3 7l6 6l-2 8', 'M72 92l-6-7l3-6l-7-5', 'M66 28l-5 8l5 5l-4 9', 'M24 78l8 2l3 7'],
    ['M30 40l7 6l-3 7l6 6l-2 8l7 6', 'M72 92l-6-7l3-6l-7-5l2-8', 'M66 28l-5 8l5 5l-4 9l6 6', 'M24 78l8 2l3 7l8-2', 'M44 24l3 7l-5 6', 'M76 60l-7 3l2 7l-6 4', 'M37 46l-8 4', 'M61 41l9-3']
  ];
  var uid = 0;
  function jar(id, st, size, opts) {
    opts = opts || {};
    var n = ++uid, W = size || 72, H = Math.round(W * 1.22);
    var inner = '<g transform="translate(11 21) scale(.78)">' + plush(id) + '</g>';
    var s = '<svg class="jar' + (st >= 4 ? ' free' : '') + '" viewBox="0 0 100 122" width="' + W + '" height="' + H + '" role="img" aria-label="' + (opts.label || '') + '">';
    s += '<defs><filter id="pf' + n + '" x="-20%" y="-20%" width="140%" height="140%">' + silhouette(st) + '</filter>' +
         '<clipPath id="pc' + n + '"><rect x="9" y="16" width="82" height="96" rx="14"/></clipPath></defs>';
    if (st >= 4) {
      s += E(50, 114, 34, 4, '#000', ' opacity=".12"');
      s += P('M14 114l6-7l5 6z', '#cfe6ea', ' opacity=".8"') + P('M78 113l8-6l2 7z', '#cfe6ea', ' opacity=".8"') + P('M30 116l4-5l6 4z', '#dff0f2', ' opacity=".8"') + P('M64 116l5-4l3 5z', '#dff0f2', ' opacity=".8"');
      s += '<g class="plush-free">' + inner + '</g>';
      s += '<path class="spark" d="M86 20l2 5l5 2l-5 2l-2 5l-2-5l-5-2l5-2z" fill="#ffd54a"/><path class="spark s2" d="M14 34l1.5 3.5l3.5 1.5l-3.5 1.5l-1.5 3.5l-1.5-3.5l-3.5-1.5l3.5-1.5z" fill="#ffd54a"/>';
      return s + '</svg>';
    }
    s += E(50, 114, 36, 4, '#000', ' opacity=".12"');
    s += '<rect x="9" y="16" width="82" height="96" rx="14" fill="#eaf4f5"/>';
    s += '<g clip-path="url(#pc' + n + ')"><g filter="url(#pf' + n + ')">' + inner + '</g></g>';
    var frost = [0.72, 0.55, 0.38, 0.2][st];
    s += '<rect x="9" y="16" width="82" height="96" rx="14" fill="#f4fbfc" opacity="' + frost + '"/>';
    (CRACKS[st] || []).forEach(function (d) { s += '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="' + d + '" fill="none" stroke="#6f9ea4" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'; });
    s += '<rect x="9" y="16" width="82" height="96" rx="14" fill="none" stroke="#8fb9bd" stroke-width="2.4"/>';
    s += '<path d="M18 30v42" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/><path d="M18 80v8" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>';
    s += '<rect x="20" y="6" width="60" height="12" rx="4" fill="#c98f52" stroke="#8d5d2c" stroke-width="1.6"/><path d="M26 10h48" stroke="#e7b37a" stroke-width="2" stroke-linecap="round"/>';
    return s + '</svg>';
  }
  /* SVG filter for each stage: from a dark blurry shape to clear colours */
  function silhouette(st) {
    var m = [
      '0 0 0 0 .22  0 0 0 0 .28  0 0 0 0 .3  0 0 0 .8 0',
      '.15 .15 .15 0 .1  .15 .15 .15 0 .12  .15 .15 .15 0 .14  0 0 0 .85 0',
      '.42 .32 .16 0 .08  .2 .5 .2 0 .08  .16 .24 .5 0 .1  0 0 0 .95 0',
      '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0'
    ][st];
    var blur = [2.6, 1.8, 1, 0.35][st];
    return '<feColorMatrix type="matrix" values="' + m + '"/><feGaussianBlur stdDeviation="' + blur + '"/>';
  }

  root.Plush = { ANIMALS: ANIMALS, STAGES: STAGES, stage: stage, jar: jar, plush: plush };
})(window);
