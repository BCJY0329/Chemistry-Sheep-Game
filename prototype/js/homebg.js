/* PROTOTYPE: soft lab backgrounds for the home screen. One is picked at random each time the app opens.
   Drawn for a 390 × 844 screen; the picture is centred and cropped to fill other screen sizes. */
(function (root) {
  'use strict';
  var THEMES = {
    cool:    { name: 'Cool Modern Lab',    w1: '#9DB9E4', w2: '#C7D8F2', win: '#E4EEFA', mul: '#F4F8FD', top: '#2E3C52', cab: '#B3C3DA', cab2: '#A2B3CC', fl1: '#9BAECB', fl2: '#C3D0E3', glow: '#9FE7FF', app: '#3A4A63', liq: ['#7FD3F0', '#9FB8F5', '#B9E3F7'], extra: ['strip'] },
    warm:    { name: 'Warm Clean Lab',     w1: '#E5D3BE', w2: '#F4EADC', win: '#FFF8EC', mul: '#FFFDF8', top: '#4A3B30', cab: '#E7D7C3', cab2: '#DAC7B0', fl1: '#CDB9A1', fl2: '#E8DAC8', glow: '#FFE2A8', app: '#5A4A3D', liq: ['#F0B060', '#F5CF7A', '#E89A5A'], extra: ['plant', 'lamp'] },
    dark:    { name: 'Minimal Lab',        w1: '#384562', w2: '#55617F', win: '#6B7896', mul: '#7E8AA6', top: '#1E2537', cab: '#47526E', cab2: '#3E4862', fl1: '#2F3952', fl2: '#4A5573', glow: '#FFE6A6', app: '#C9D3E8', liq: ['#B9C7E6', '#D9E2F5', '#A9B9DD'], extra: ['ceiling'] },
    academy: { name: 'Science Academy Lab', w1: '#C5BBE8', w2: '#E3DCF6', win: '#EFEAFB', mul: '#F8F6FE', top: '#3B3460', cab: '#CCC3E8', cab2: '#BDB2DE', fl1: '#B9AEDB', fl2: '#D8D0F0', glow: '#E9DFFF', app: '#4A4275', liq: ['#E58FB0', '#9E8BEA', '#F3A8C6'], extra: ['mol'] },
    nature:  { name: 'Nature Touch Lab',   w1: '#C9D8C6', w2: '#E6EDDF', win: '#F1F6EC', mul: '#FBFCF6', top: '#4E5F4E', cab: '#DDE5D5', cab2: '#CBD7C2', fl1: '#C3D1BC', fl2: '#E3EADB', glow: '#FFF1CF', app: '#4A5A4B', liq: ['#9FD8B0', '#C8E89A', '#8FB8E0'], extra: ['trees', 'plant', 'lamp', 'mol'] },
    night:   { name: 'Night Lab',          w1: '#414F7E', w2: '#5E6C9C', win: '#1C2852', mul: '#55628F', top: '#1C243C', cab: '#4C5888', cab2: '#434E7C', fl1: '#3A4570', fl2: '#58649A', glow: '#FFF1C2', app: '#C8D0EC', liq: ['#C8D3F5', '#E3E8FA', '#B4C2EE'], extra: ['night'] }
  };
  var KEYS = Object.keys(THEMES);
  var uid = 0;

  function svg(key) {
    var P = THEMES[key] || THEMES.nature, n = ++uid, has = function (x) { return P.extra.indexOf(x) >= 0; };
    var id = function (s) { return s + n; };
    var flask = function (x, y, c) {
      return '<path d="M' + (x - 5) + ' ' + (y - 40) + 'h10M' + (x - 3) + ' ' + (y - 40) + 'v15l-15 21a4 4 0 0 0 3 6h30a4 4 0 0 0 3-6l-15-21v-15" fill="rgba(255,255,255,.55)" stroke="' + P.app + '" stroke-width="2.2"/>' +
        '<path d="M' + (x - 13) + ' ' + (y - 6) + 'h26l2.5 4a3 3 0 0 1-2.5 4.5h-26a3 3 0 0 1-2.5-4.5z" fill="' + c + '"/>';
    };
    var tubes = function (x, y) {
      var s = '<rect x="' + (x - 4) + '" y="' + (y - 6) + '" width="64" height="6" rx="2" fill="' + P.app + '"/>';
      [0, 14, 28, 42].forEach(function (d, i) {
        s += '<rect x="' + (x + d) + '" y="' + (y - 38) + '" width="8" height="34" rx="4" fill="rgba(255,255,255,.6)" stroke="' + P.app + '" stroke-width="1.8"/>' +
          '<rect x="' + (x + d + 1.5) + '" y="' + (y - 20) + '" width="5" height="15" rx="2.5" fill="' + P.liq[i % 3] + '"/>';
      });
      return s;
    };
    var scope = function (x, y) {
      return '<g fill="' + P.app + '"><rect x="' + (x - 18) + '" y="' + (y - 6) + '" width="36" height="6" rx="2"/><path d="M' + (x + 4) + ' ' + (y - 6) + 'v-28h6v28z"/>' +
        '<path d="M' + (x - 10) + ' ' + (y - 50) + 'l10-6 14 24-8 5z"/><rect x="' + (x - 12) + '" y="' + (y - 22) + '" width="22" height="4" rx="2"/></g>';
    };
    var WY = 130, WH = 200, TOP = 352, CAB = 92;   // window top / height, bench top, cabinet height
    var behind = '';   // seen through the window
    if (has('trees')) behind = '<g filter="url(#' + id('b3') + ')"><circle cx="160" cy="' + (WY + 120) + '" r="34" fill="#A9C9A2"/><circle cx="210" cy="' + (WY + 100) + '" r="40" fill="#93BB8D"/><circle cx="270" cy="' + (WY + 125) + '" r="36" fill="#B2D1AA"/><circle cx="318" cy="' + (WY + 108) + '" r="30" fill="#9AC293"/><rect x="110" y="' + (WY + 140) + '" width="230" height="60" fill="#C3DDBA"/></g>';
    if (has('night')) {
      behind = '<circle cx="300" cy="' + (WY + 50) + '" r="17" fill="#F7EBC2"/><circle cx="307" cy="' + (WY + 45) + '" r="14" fill="' + P.win + '"/>' +
        '<g fill="#2C3866" filter="url(#' + id('b2') + ')"><rect x="120" y="' + (WY + 120) + '" width="22" height="80"/><rect x="146" y="' + (WY + 100) + '" width="18" height="100"/><rect x="168" y="' + (WY + 130) + '" width="26" height="70"/><rect x="198" y="' + (WY + 108) + '" width="20" height="92"/><rect x="222" y="' + (WY + 125) + '" width="30" height="75"/><rect x="256" y="' + (WY + 104) + '" width="18" height="96"/><rect x="278" y="' + (WY + 130) + '" width="52" height="70"/></g>';
      [[150, 118], [205, 126], [260, 120], [232, 140], [290, 146]].forEach(function (p) { behind += '<rect x="' + p[0] + '" y="' + (WY + p[1]) + '" width="3" height="3" fill="#F7E6A8"/>'; });
    }
    var win = '<rect x="110" y="' + WY + '" width="220" height="' + WH + '" rx="4" fill="' + P.win + '"/>' + behind +
      '<path d="M110 ' + WY + 'h220v' + WH + 'H110zM220 ' + WY + 'v' + WH + 'M110 ' + (WY + WH / 2) + 'h220" fill="none" stroke="' + P.mul + '" stroke-width="7"/>' +
      '<rect x="102" y="' + (WY + WH - 2) + '" width="236" height="8" rx="2" fill="' + P.mul + '"/>';
    var wall = '';
    if (has('mol')) wall += '<g fill="none" stroke="' + (key === 'academy' ? '#fff' : P.app) + '" stroke-width="2" opacity="' + (key === 'academy' ? '.6' : '.28') + '" stroke-linejoin="round">' +
      '<path d="M38 236l18-10 18 10v21l-18 10-18-10z"/><path d="M74 236l14-8M56 267v16"/><circle cx="92" cy="226" r="4"/><circle cx="56" cy="287" r="4"/></g>';
    if (has('strip')) wall += '<rect x="230" y="' + (TOP - 70) + '" width="96" height="4" rx="2" fill="' + P.glow + '" filter="url(#' + id('gl') + ')"/>';
    if (has('ceiling')) wall += '<rect x="150" y="96" width="150" height="6" rx="3" fill="' + P.glow + '" filter="url(#' + id('gl') + ')"/><path d="M150 102h150l40 130H110z" fill="' + P.glow + '" opacity=".08"/>';
    var lamp = has('lamp') ? '<g><path d="M326 0v34" stroke="' + P.app + '" stroke-width="2"/><path d="M294 66q32-42 64 0z" fill="' + P.top + '"/><ellipse cx="326" cy="66" rx="32" ry="5.5" fill="' + P.top + '"/><ellipse cx="326" cy="70" rx="14" ry="5.5" fill="#FFF3CC"/>' +
      '<path d="M300 72h52l26 40H274z" fill="#FFF3CC" opacity=".14"/></g>' : '';
    var plant = has('plant') ? '<g filter="url(#' + id('b1') + ')" fill="#7FA060"><path d="M-6 420q40-70 14-150" stroke="#6E8B55" stroke-width="5" fill="none"/>' +
      '<ellipse cx="18" cy="300" rx="20" ry="9" transform="rotate(-35 18 300)"/><ellipse cx="2" cy="330" rx="18" ry="8" fill="#8AAE6A" transform="rotate(25 2 330)"/><ellipse cx="24" cy="356" rx="20" ry="9" transform="rotate(-25 24 356)"/>' +
      '<ellipse cx="4" cy="386" rx="18" ry="8" fill="#8AAE6A" transform="rotate(30 4 386)"/><ellipse cx="22" cy="262" rx="16" ry="7" fill="#8AAE6A" transform="rotate(-50 22 262)"/>' +
      '<path d="M396 640q-30-60-10-120" stroke="#6E8B55" stroke-width="5" fill="none"/><ellipse cx="376" cy="540" rx="18" ry="8" transform="rotate(30 376 540)"/><ellipse cx="392" cy="575" rx="16" ry="7" fill="#8AAE6A" transform="rotate(-30 392 575)"/></g>' : '';
    var bokeh = '';
    [[40, 90, 18], [70, 480, 10], [360, 300, 14], [60, 600, 8], [320, 60, 9]].forEach(function (b) { bokeh += '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="' + b[2] + '" fill="#fff" filter="url(#' + id('b3') + ')"/>'; });
    return '<svg class="lobby-svg" viewBox="0 0 390 844" preserveAspectRatio="xMidYMin slice" aria-hidden="true">' +
      '<defs><linearGradient id="' + id('wl') + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + P.w1 + '"/><stop offset="1" stop-color="' + P.w2 + '"/></linearGradient>' +
      '<linearGradient id="' + id('fl') + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + P.fl1 + '"/><stop offset="1" stop-color="' + P.fl2 + '"/></linearGradient>' +
      '<radialGradient id="' + id('lt') + '" cx=".6" cy=".25" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
      '<filter id="' + id('b1') + '"><feGaussianBlur stdDeviation="1.4"/></filter><filter id="' + id('b2') + '"><feGaussianBlur stdDeviation="2.4"/></filter><filter id="' + id('b3') + '"><feGaussianBlur stdDeviation="4"/></filter><filter id="' + id('gl') + '"><feGaussianBlur stdDeviation="3"/></filter></defs>' +
      '<rect width="390" height="844" fill="url(#' + id('wl') + ')"/>' +
      '<g filter="url(#' + id('b2') + ')">' + win + '</g>' + wall + lamp +
      '<g filter="url(#' + id('b1') + ')"><rect x="-10" y="' + TOP + '" width="410" height="12" rx="2" fill="' + P.top + '"/><rect x="-10" y="' + (TOP + 12) + '" width="410" height="' + CAB + '" fill="' + P.cab + '"/>' +
      '<path d="M60 ' + (TOP + 12) + 'v' + CAB + 'M140 ' + (TOP + 12) + 'v' + CAB + 'M250 ' + (TOP + 12) + 'v' + CAB + 'M330 ' + (TOP + 12) + 'v' + CAB + '" stroke="' + P.cab2 + '" stroke-width="3"/>' +
      scope(150, TOP) + tubes(212, TOP) + flask(300, TOP, P.liq[0]) + flask(330, TOP, P.liq[1]) + '</g>' +
      '<rect y="' + (TOP + 12 + CAB) + '" width="390" height="' + (844 - TOP - 12 - CAB) + '" fill="url(#' + id('fl') + ')"/>' +
      '<rect width="390" height="844" fill="url(#' + id('lt') + ')"/>' + plant + '<g opacity=".35">' + bokeh + '</g></svg>';
  }
  /* a different background from last time, picked at random */
  function pick(last) {
    var keys = KEYS.filter(function (k) { return k !== last; });
    return keys[Math.floor(Math.random() * keys.length)];
  }
  root.HomeBG = { THEMES: THEMES, KEYS: KEYS, svg: svg, pick: pick };
})(window);
