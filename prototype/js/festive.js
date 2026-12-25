/* PROTOTYPE: festival decorations for the home lab. They switch on and off by themselves on the right dates.
   Preview any of them by adding ?fest=xmas (or newyear, cny, raya, deepavali, merdeka, valentine) to the address; ?fest=off hides them. */
(function (root) {
  'use strict';
  /* Festivals that move each year (first day). Hari Raya and Deepavali dates are the expected ones and can shift by a day,
     so each festival shows for a few days around its date. Sources: Malaysian public holiday lists for 2027–2030. */
  var MOVING = {
    cny:       ['2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03'],
    raya:      ['2027-03-10', '2028-02-26', '2029-02-15', '2030-02-05'],
    deepavali: ['2027-10-28', '2028-10-17', '2029-11-05', '2030-10-26']
  };
  var SPAN = { cny: [-3, 14], raya: [-3, 7], deepavali: [-3, 3] };   // days before / after the first day
  var GREET = {
    xmas: 'Merry Christmas!', newyear: 'Happy New Year!', cny: 'Gong Xi Fa Cai!', raya: 'Selamat Hari Raya!',
    deepavali: 'Happy Deepavali!', merdeka: 'Selamat Hari Kebangsaan!', malaysia: 'Selamat Hari Malaysia!', valentine: 'Happy Valentine\'s Day!'
  };
  var KEYS = ['xmas', 'newyear', 'cny', 'raya', 'deepavali', 'merdeka', 'valentine'];
  var DAY = 86400000;
  function ymd(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
  function parse(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).getTime(); }

  function active(now) {
    var q = /[?&]fest=([a-z]+)/.exec(location.search);
    if (q) return q[1] === 'off' ? [] : KEYS.indexOf(q[1]) >= 0 ? [q[1]] : [];
    now = now || new Date();
    var t = ymd(now), m = now.getMonth() + 1, d = now.getDate(), out = [];
    if (m === 12 && d >= 18 && d <= 26) out.push('xmas');
    if ((m === 12 && d === 31) || (m === 1 && d <= 2)) out.push('newyear');
    if (m === 2 && d >= 10 && d <= 14) out.push('valentine');
    if ((m === 8 && d >= 24) || (m === 9 && d <= 16)) out.push('merdeka');
    Object.keys(MOVING).forEach(function (k) {
      MOVING[k].forEach(function (s) { var a = parse(s); if (t >= a + SPAN[k][0] * DAY && t <= a + SPAN[k][1] * DAY) { if (out.indexOf(k) < 0) out.push(k); } });
    });
    return out;
  }
  function greeting(keys, now) {
    now = now || new Date();
    return keys.map(function (k) { return k === 'merdeka' && (now.getMonth() === 8) && !/[?&]fest=/.test(location.search) ? GREET.malaysia : GREET[k]; }).join(' ');
  }

  /* ---------- drawings ---------- */
  var rnd = (function () { var s = 7; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; })();
  function fall(cls, n, inner, o) {   // falling (or rising) bits with random place, size, speed
    o = o || {}; var h = '';
    for (var i = 0; i < n; i++) {
      var x = Math.round(rnd() * 100), sz = (o.min || 6) + rnd() * ((o.max || 12) - (o.min || 6)), dur = (o.dur || 7) + rnd() * (o.spread || 5), dl = -rnd() * 12;
      h += '<i class="fx ' + cls + '" style="left:' + x + '%;width:' + sz.toFixed(1) + 'px;height:' + sz.toFixed(1) + 'px;animation-duration:' + dur.toFixed(1) + 's;animation-delay:' + dl.toFixed(1) + 's;--sw:' + Math.round(rnd() * 30 - 15) + 'px">' + (inner ? inner(i) : '') + '</i>';
    }
    return h;
  }
  function garland(bulbs) {   // a drooping wire across the top with little lights
    var p = 'M-10 6 Q 48 34 97 8 Q 146 34 195 8 Q 244 34 293 8 Q 342 34 400 6', h = '<svg class="fz-top" viewBox="0 0 390 40" preserveAspectRatio="none"><path d="' + p + '" fill="none" stroke="#2F5D3A" stroke-width="3"/>';
    var pts = [[24, 19], [60, 23], [97, 8], [122, 19], [158, 23], [195, 8], [220, 19], [256, 23], [293, 8], [318, 19], [354, 23]];
    pts.forEach(function (q, i) { h += '<circle class="fz-bulb" style="animation-delay:' + (i * 0.27).toFixed(2) + 's" cx="' + q[0] + '" cy="' + (q[1] + 5) + '" r="4.5" fill="' + bulbs[i % bulbs.length] + '"/>'; });
    return h + '</svg>';
  }
  function hanging(x, len, art, w, swayDelay) {
    return '<div class="fz-hang" style="left:' + x + '%;--len:' + len + 'px;width:' + w + 'px;animation-delay:' + swayDelay + 's"><span class="fz-str"></span>' + art + '</div>';
  }
  var ART = {
    tree: '<svg viewBox="0 0 60 80"><rect x="26" y="66" width="8" height="10" fill="#7A4E2D"/><path d="M30 8L52 40H40L56 62H4L20 40H8z" fill="#2E7D4F" stroke="#1E4E33" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M30 2l2.4 5 5.5.6-4 3.8 1 5.4L30 14l-4.9 2.8 1-5.4-4-3.8 5.5-.6z" fill="#F2C94C"/><circle cx="22" cy="36" r="3" fill="#E2574C"/><circle cx="36" cy="30" r="3" fill="#5BA8E0"/><circle cx="40" cy="52" r="3" fill="#F2C94C"/><circle cx="18" cy="55" r="3" fill="#E9E4F7"/><circle cx="29" cy="46" r="3" fill="#E2574C"/></svg>',
    gift: function (c, r) { return '<svg viewBox="0 0 30 26"><rect x="2" y="9" width="26" height="16" rx="2" fill="' + c + '"/><rect x="0" y="6" width="30" height="6" rx="2" fill="' + c + '" stroke="rgba(0,0,0,.12)"/><rect x="13" y="6" width="4" height="19" fill="' + r + '"/><path d="M15 6c-3-6-9-5-7-1s7 1 7 1zm0 0c3-6 9-5 7-1s-7 1-7 1z" fill="' + r + '"/></svg>'; },
    lantern: '<svg viewBox="0 0 40 60"><rect x="14" y="0" width="12" height="6" rx="2" fill="#D4A62A"/><ellipse cx="20" cy="26" rx="18" ry="20" fill="#D93A2B"/><path d="M8 12v28M14 7v38M20 6v40M26 7v38M32 12v28" stroke="#B02A1E" stroke-width="1.4" opacity=".7"/>' +
      '<rect x="12" y="44" width="16" height="6" rx="2" fill="#D4A62A"/><path d="M20 50v8M16 50v6M24 50v6" stroke="#E7B93A" stroke-width="2" stroke-linecap="round"/><ellipse cx="14" cy="20" rx="3" ry="7" fill="#fff" opacity=".2"/></svg>',
    ketupat: '<svg viewBox="0 0 44 52"><g transform="rotate(45 22 22)"><rect x="8" y="8" width="28" height="28" rx="2" fill="#8DBE4A" stroke="#4D7A22" stroke-width="2"/>' +
      '<path d="M8 15h28M8 22h28M8 29h28M15 8v28M22 8v28M29 8v28" stroke="#5E8F2C" stroke-width="2.6"/><path d="M8 15h28M8 29h28" stroke="#E5C85A" stroke-width="1.4"/></g><path d="M22 44c-4 2-6 5-5 8M22 44c4 2 6 5 5 8" stroke="#4D7A22" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    crescent: '<svg viewBox="0 0 50 50"><path d="M30 6a20 20 0 1 0 14 34A16 16 0 1 1 30 6z" fill="#F2D36B"/><path d="M38 14l1.6 3.6 3.9.4-2.9 2.6.8 3.8-3.4-2-3.4 2 .8-3.8-2.9-2.6 3.9-.4z" fill="#F2D36B"/></svg>',
    pelita: '<svg viewBox="0 0 20 60"><rect x="7" y="18" width="6" height="42" rx="2" fill="#A97C45"/><path d="M7 30h6M7 44h6" stroke="#7C5A2E" stroke-width="2"/><rect x="5.5" y="14" width="9" height="6" rx="2" fill="#7C5A2E"/>' +
      '<path class="fz-flame" d="M10 1c4 5 5 8 3 11a3.4 3.4 0 0 1-6 0c-2-3 0-6 3-11z" fill="#F6A623"/><path d="M10 6c2 3 2 5 1 6.5a1.6 1.6 0 0 1-2.4 0c-.8-1.5 0-3.5 1.4-6.5z" fill="#FFE08A"/></svg>',
    diya: '<svg viewBox="0 0 40 30"><path class="fz-flame" d="M20 1c4 5 5 8 3 11a3.4 3.4 0 0 1-6 0c-2-3 0-6 3-11z" fill="#F6A623"/><path d="M20 6c2 3 2 5 1 6.5a1.6 1.6 0 0 1-2.4 0c-.8-1.5 0-3.5 1.4-6.5z" fill="#FFE08A"/>' +
      '<path d="M2 14h36c-2 9-9 14-18 14S4 23 2 14z" fill="#C4632B" stroke="#8A3E17" stroke-width="2" stroke-linejoin="round"/><path d="M8 19h24" stroke="#F2C94C" stroke-width="2" stroke-dasharray="2 3"/></svg>',
    kolam: function () {
      var c = ['#E2574C', '#F2C94C', '#5BA8E0', '#8E6ACB', '#5BB870'], h = '<svg viewBox="0 0 120 50"><g transform="translate(60 25) scale(1 .42)">';
      for (var i = 0; i < 8; i++) h += '<ellipse rx="14" ry="44" transform="rotate(' + i * 22.5 + ')" fill="' + c[i % 5] + '" opacity=".85"/>';
      return h + '<circle r="20" fill="#FBF2DA"/><circle r="12" fill="#E2574C"/><circle r="6" fill="#F2C94C"/></g></svg>';
    },
    marigold: function () {
      var h = '<svg class="fz-top" viewBox="0 0 390 40" preserveAspectRatio="none">';
      for (var x = 0; x <= 390; x += 13) { var y = 8 + 14 * Math.sin((x / 97.5) * Math.PI) * Math.sin((x / 97.5) * Math.PI); h += '<circle cx="' + x + '" cy="' + y.toFixed(1) + '" r="7" fill="' + (x % 26 ? '#F29D1E' : '#F6CB2E') + '"/>'; }
      return h + '</svg>';
    },
    flag: function (w) {   // Jalur Gemilang: 14 red and white stripes, blue canton with a yellow crescent and 14-point star
      var h = '<svg viewBox="0 0 56 28" width="' + w + '">', st = 2;
      for (var i = 0; i < 14; i++) h += '<rect y="' + i * st + '" width="56" height="' + st + '" fill="' + (i % 2 ? '#FFFFFF' : '#CC0001') + '"/>';
      h += '<rect width="28" height="16" fill="#010066"/><path d="M11.5 3.2a4.9 4.9 0 1 0 0 9.6 4 4 0 1 1 0-9.6z" fill="#FFCC00"/>';
      var p = ''; for (var k = 0; k < 28; k++) { var r = k % 2 ? 1.5 : 3.6, a = Math.PI * k / 14 - Math.PI / 2; p += (k ? 'L' : 'M') + (18.5 + r * Math.cos(a)).toFixed(2) + ' ' + (8 + r * Math.sin(a)).toFixed(2); }
      return h + '<path d="' + p + 'Z" fill="#FFCC00"/></svg>';
    },
    heart: '<svg viewBox="0 0 24 22"><path d="M12 21C5 15 1 11 1 6.5A5.5 5.5 0 0 1 12 4a5.5 5.5 0 0 1 11 2.5C23 11 19 15 12 21z" fill="currentColor"/></svg>',
    petal: '<svg viewBox="0 0 10 10"><path d="M5 0C8 2 9 6 5 10 1 6 2 2 5 0z" fill="currentColor"/></svg>',
    burst: function (c) { var h = '<svg viewBox="-30 -30 60 60">'; for (var i = 0; i < 12; i++) { var a = i * 30; h += '<path d="M0 -8V-26" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round" transform="rotate(' + a + ')"/><circle cy="-28" r="1.8" fill="' + c + '" transform="rotate(' + (a + 15) + ')"/>'; } return h + '</svg>'; }
  };

  function html(keys) {
    if (!keys || !keys.length) return '';
    var h = '';
    keys.forEach(function (k) {
      if (k === 'xmas') h += '<div class="fz fz-xmas">' + garland(['#E2574C', '#F2C94C', '#5BA8E0', '#5BB870']) + fall('fx-snow', 34, null, { min: 4, max: 9, dur: 7, spread: 6 }) +
        '<div class="fz-floor" style="left:6px;width:56px">' + ART.tree + '</div><div class="fz-floor" style="left:52px;width:24px">' + ART.gift('#E2574C', '#F2C94C') + '</div><div class="fz-floor" style="left:4px;width:20px;z-index:2">' + ART.gift('#5BA8E0', '#FBF7EC') + '</div></div>';
      if (k === 'newyear') { var bs = ''; [[22, 18, '#F2C94C', 0], [70, 12, '#ED93B1', 1.1], [48, 30, '#7FD3F0', 2.2], [86, 34, '#F2C94C', 3.0], [12, 40, '#B9A6F0', 1.6]].forEach(function (b) {
          bs += '<div class="fz-burst" style="left:' + b[0] + '%;top:' + b[1] + '%;animation-delay:' + b[3] + 's">' + ART.burst(b[2]) + '</div>'; });
        h += '<div class="fz fz-ny">' + bs + fall('fx-conf', 22, null, { min: 4, max: 7, dur: 6, spread: 4 }) + '</div>'; }
      if (k === 'cny') h += '<div class="fz fz-cny">' + hanging(6, 10, ART.lantern, 34, 0) + hanging(28, 28, ART.lantern, 28, .6) + hanging(64, 18, ART.lantern, 30, 1.1) +
        fall('fx-petal', 22, function () { return ART.petal; }, { min: 7, max: 11, dur: 9, spread: 5 }) + '</div>';
      if (k === 'raya') h += '<div class="fz fz-raya">' + hanging(5, 8, ART.ketupat, 34, 0) + hanging(25, 26, ART.ketupat, 28, .7) + hanging(62, 14, ART.ketupat, 30, 1.3) +
        '<div class="fz-moon">' + ART.crescent + '</div>' + fall('fx-star', 20, null, { min: 3, max: 6, dur: 3, spread: 3 }) +
        '<div class="fz-floor" style="left:8px;width:14px">' + ART.pelita + '</div><div class="fz-floor" style="left:28px;width:12px;transform:scale(.85)">' + ART.pelita + '</div></div>';
      if (k === 'deepavali') h += '<div class="fz fz-deep">' + ART.marigold() + fall('fx-spark', 22, null, { min: 3, max: 6, dur: 4, spread: 3 }) +
        '<div class="fz-floor kolam" style="left:50%;width:130px;margin-left:-65px">' + ART.kolam() + '</div>' +
        '<div class="fz-floor" style="left:8px;width:30px">' + ART.diya + '</div><div class="fz-floor" style="left:40px;width:26px">' + ART.diya + '</div></div>';
      if (k === 'merdeka') { var fl = '<div class="fz-bunting"><svg class="fz-line" viewBox="0 0 390 20" preserveAspectRatio="none"><path d="M-10 2Q195 26 400 2" fill="none" stroke="#5B5B5B" stroke-width="1.5"/></svg>';
          [6, 20, 34, 48, 62, 76].forEach(function (x, i) { fl += '<span class="fz-fl" style="left:' + x + '%;top:' + (4 + 10 * Math.sin(Math.PI * x / 100)).toFixed(1) + 'px;animation-delay:' + (i * .3) + 's">' + ART.flag(30) + '</span>'; });
          h += '<div class="fz fz-mdk">' + fl + '</div><div class="fz-pole"><span class="pole"></span><span class="fz-wave">' + ART.flag(46) + '</span></div>' +
            fall('fx-conf', 22, null, { min: 4, max: 7, dur: 6, spread: 4 }) + '</div>'; }
      if (k === 'valentine') h += '<div class="fz fz-val">' + fall('fx-heart', 22, function () { return ART.heart; }, { min: 10, max: 18, dur: 8, spread: 5 }) +
        hanging(10, 12, '<span class="fz-h" style="width:22px">' + ART.heart + '</span>', 22, 0) + hanging(40, 22, '<span class="fz-h" style="width:18px">' + ART.heart + '</span>', 18, .5) + '</div>';
    });
    return h + '<div class="fz-greet">' + greeting(keys) + '</div>';
  }
  root.Festive = { active: active, html: html, KEYS: KEYS, MOVING: MOVING };
})(window);
