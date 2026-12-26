/* =====================================================================
   ORGO-GO! – USER INTERFACE
   Screens: home, game, notes, tutorial, records (+ tab bar, settings, overlay, toast)
   Progress saved on this device: wins, best times, XP/rank, daily streak,
   Today's Experiment, specimen shelf (series collected), weather setting.
   ===================================================================== */
(function () {
  'use strict';
  var D = window.CHEM_DATA, E = window.ChemEngine, S = window.ChemScene, Q = window.ChemQuiz, MV = window.MolView;
  var TYPE_LABEL = {}; D.CARD_TYPES.forEach(function (t) { TYPE_LABEL[t.id] = t.label; });
  var SHORT_LABEL = { fg: 'Group', gf: 'Formula', ex: 'Example', name: 'Class', q: 'Question' };   // small game tiles only
  var FULL_LABEL = { fg: 'Functional group', gf: 'General formula', ex: 'Example', name: 'Class of compound', q: 'Question' };   // PROTOTYPE: full names wherever there is room
  var MODE_ORDER = ['beginner', 'easy', 'medium', 'hard', 'extreme'];
  var BOSS_MODES = { medium: 'medium', hard: 'hard', extreme: 'hard' };      // modes that end with a boss, and its tier
  var BOSS_BASE = { medium: 200, hard: 350, extreme: 500 };
  var BOSS_FULL_S = { medium: 20, hard: 30, extreme: 20 }, BOSS_LOW_S = { medium: 90, hard: 120, extreme: 80 };
  var SERIES_BY_ID = {}; D.SERIES.forEach(function (s) { SERIES_BY_ID[s.id] = s; });
  var SYMBOL = { alkane: 'Ak', alkene: 'Ae', alkyne: 'Ay', alcohol: 'Ol', carboxylic: 'Ca', ester: 'Es', haloalkane: 'Hx', aldehyde: 'Al',
                 ketone: 'Ke', ether: 'Et', acylchloride: 'Ac', amide: 'Am', amine: 'An', nitrile: 'Ni', anhydride: 'Ah', arene: 'Ar', phenol: 'Ph' };
  var RANKS = [[0, 'Lab Visitor'], [100, 'Lab Assistant'], [250, 'Lab Technician'], [450, 'Senior Technician'], [700, 'Research Assistant'],
               [1000, 'Chemist'], [1400, 'Senior Chemist'], [1900, 'Lab Manager'], [2500, 'Professor of Chemistry']];
  var WIN_XP = { beginner: 20, easy: 30, medium: 50, hard: 80, extreme: 120, practice: 10 };
  /* Today's Experiment rotates through these, one per day. L = the player's level (easy/medium/hard). */
  var CLOCK_MS = { easy: 150000, medium: 270000, hard: 420000 };
  var DAILY_TYPES = [
    { name: 'Carbonyl Day', desc: 'Only the six classes with a C=O group', opts: function () { return { mode: 'medium', seriesIds: ['aldehyde', 'ketone', 'carboxylic', 'ester', 'acylchloride', 'amide'] }; } },
    { name: 'Tight Tray', desc: 'Only 6 tray slots instead of 7', opts: function (L) { return { mode: L, traySize: 6 }; } },
    { name: 'Name-it Day', desc: 'Example cards show IUPAC names instead of formulas', opts: function (L) { return { mode: L, nameIt: true }; } },
    { name: 'Quiz Gauntlet', desc: '5 ? question blocks on the board, then a boss', boss: true, opts: function (L) { return { mode: L === 'easy' ? 'easy' : 'medium', questions: 5 }; } },
    { name: 'Look-alike Day', desc: 'Ten classes that are easy to mix up', opts: function () { return { mode: 'medium', seriesIds: ['aldehyde', 'ketone', 'alcohol', 'ether', 'carboxylic', 'ester', 'amine', 'amide', 'alkene', 'alkyne'] }; } },
    { name: 'No Safety Net', desc: 'No undo, no hints, no shuffle', opts: function (L) { return { mode: L, noHelp: true }; } },
    { name: 'Double Trouble', desc: 'Every class appears twice, with different examples', opts: function () { return { mode: 'easy', repeats: 5 }; } },
    { name: 'Beat the Clock', desc: 'Clear the board before the countdown runs out', clock: true, opts: function (L) { return { mode: L, timeLimitMs: CLOCK_MS[L] }; } },
    { name: 'Nitrogen Day', desc: 'Amines, amides, nitriles and the acids they come from', opts: function () { return { mode: 'easy', seriesIds: ['amine', 'amide', 'nitrile', 'carboxylic', 'acylchloride'] }; } },
    { name: 'Hydrocarbons & Halogens', desc: 'Alkanes, alkenes, alkynes and haloalkanes – with a 6-slot tray', opts: function () { return { mode: 'easy', seriesIds: ['alkane', 'alkene', 'alkyne', 'haloalkane'], traySize: 6 }; } }
  ];
  var DAILY_BONUS = 50;

  /* Line icons (stroke follows the text colour) */
  function svgI(d, sw) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 2.2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var ICON = {
    back: svgI('<path d="M15 5l-7 7 7 7"/>'), pause: svgI('<path d="M9 5v14M15 5v14"/>'),
    arrow: svgI('<path d="M5 12h14M13 6l6 6-6 6"/>'), target: svgI('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6"/>'),
    chart: svgI('<path d="M4 20V4M4 20h16"/><path d="M8 16v-5M12 16V8M16 16v-3"/>'), download: svgI('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
    undo: svgI('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
    hint: svgI('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>'),
    shuffle: svgI('<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>'),
    lock: svgI('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    check: svgI('<path d="M5 12l5 5 9-10"/>', 3), play: svgI('<path d="M7 4l13 8-13 8z" fill="currentColor"/>'),
    flask: svgI('<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/>'),
    notes: svgI('<path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7"/>'),
    close: svgI('<path d="M6 6l12 12M18 6L6 18"/>', 2.6),
    cards: svgI('<rect x="7" y="3" width="13" height="16" rx="2"/><path d="M4 7v12a2 2 0 0 0 2 2h10"/><path d="M11 9h5M11 13h3"/>'),
    trophy: svgI('<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4c0 3 1 5 4 5M16 6h4c0 3-1 5-4 5M12 14v4M8 21h8"/>'),
    learn: svgI('<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5"/>'),
    gear: svgI('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>', 1.8),
    clock: svgI('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>'),
    star: svgI('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
    tubes: svgI('<path d="M7 3v13a3 3 0 0 0 6 0V3M5 3h10M17 8v8a3 3 0 0 0 4 2.8"/>'),
    tray: svgI('<path d="M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z"/>'),
    swords: svgI('<path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M9.5 6.5L13 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2"/>'),
    sun: svgI('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    sound: svgI('<path d="M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>'),
    phone: svgI('<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>'),
    camera: svgI('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
    upload: svgI('<path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/>'),
    pencil: svgI('<path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"/>'),
    pin: svgI('<path d="M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>'),
    coin: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#f5c542" stroke="#b8860b" stroke-width="1.6"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="#d9a21b" stroke-width="1.3"/><path d="M12 8.6v6.8M10 10h3.2a1.4 1.4 0 0 1 0 2.8H10.8a1.4 1.4 0 0 0 0 2.8H14" stroke="#9a6d06" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>',
    broom: svgI('<path d="M19 3l-7 9M9 12l6 4-3 5c-3 0-6-2-8-5z"/><path d="M7 17l-2 2M10 18.5l-1.5 2"/>'),
    hammer: svgI('<path d="M14 7l-9.5 9.5a2 2 0 0 0 3 3L17 10"/><path d="M12 5l3-3 6 6-3 3z"/>'),
    wrench: svgI('<path d="M14.7 6.3a4 4 0 0 0 5 5L21 13l-8 8-3-3 8-8M14.7 6.3L10 2l-3 3 4.3 4.7"/><path d="M3 21l6-6"/>'),
    paint: svgI('<path d="M4 4h13v5H4zM17 6.5h3V12h-8v3"/><path d="M11 15h2v6h-2z"/>'),
    scanner: svgI('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/>'),
    shield: svgI('<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>'),
    freeze: svgI('<path d="M12 2v20M4 7l16 10M20 7L4 17M9 4l3 2 3-2M9 20l3-2 3 2M3.5 10.5l3.2-.4M17.3 13.9l3.2-.4M3.5 13.5l3.2.4M17.3 10.1l3.2.4"/>', 1.9),
    catalyst: svgI('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
    peeker: svgI('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    home: svgI('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>'),
    shop: svgI('<path d="M4 7h16l-1 13H5zM8 7a4 4 0 0 1 8 0"/>'),
    drop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c3 4.2 6.5 8 6.5 11.7a6.5 6.5 0 0 1-13 0C5.5 10.5 9 6.7 12 2.5z" fill="#5FB6E0" stroke="currentColor" stroke-width="1.6"/><path d="M9 14.5a3 3 0 0 0 3 3" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>',
    flame: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="flame" d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z" fill="#F2A23B"/></svg>'
  };
  function ico(name) { return '<i class="ico">' + ICON[name] + '</i>'; }
  var GOOGLE_G = '<svg class="g-logo" viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
  function fillIcons(root) { (root || document).querySelectorAll('i.ico[data-ico]').forEach(function (n) { n.innerHTML = ICON[n.getAttribute('data-ico')] || ''; }); }

  function $(s, r) { return (r || document).querySelector(s); }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function fmtTime(ms) {
    var t = Math.max(0, Math.floor(ms / 100)), d = t % 10, s = Math.floor(t / 10) % 60, m = Math.floor(t / 600);
    return m + ':' + (s < 10 ? '0' : '') + s + '.' + d;
  }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function yesterdayKey() { var d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); }

  /* ---------------- Storage (this device only) ---------------- */
  var KEY = 'chemsheep.v1', store = null;
  var POWER_MAX = 5;   // most of each power-up a player can hold at once
  function load() {
    if (store) return store;
    try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { store = {}; }
    store.wins = store.wins || { easy: 0, medium: 0, hard: 0 };
    if (store.wins.extreme == null) store.wins.extreme = 0;
    if (store.wins.beginner == null) store.wins.beginner = 0;
    store.recentBoss = store.recentBoss || [];
    store.best = store.best || {};
    store.history = store.history || [];
    if (store.muted == null) store.muted = false;
    store.xp = store.xp || 0;
    store.streak = store.streak || { days: 0, last: null };
    store.daily = store.daily || { done: null };
    store.mastery = store.mastery || {};
    store.weather = store.weather || { on: false };
    store.lastMode = store.lastMode || 'beginner';
    /* coins & lab: earned only goes up; purchases are recorded, so coins = earned − cost of everything bought */
    var bk = store.bank = store.bank || {};
    bk.earned = bk.earned || 0; if (bk.powerSpent == null) bk.powerSpent = Lab.legacyPowerSpent(bk); bk.fix = bk.fix || {}; bk.deco = bk.deco || {}; bk.up = bk.up || {}; bk.buys = bk.buys || {}; bk.used = bk.used || {};
    if (capPowers(bk)) { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* storage unavailable */ } }   // keep the cut-back on this device
    return store;
  }
  /* Most of each power-up a player can hold is 5. Saves from before the cap (Dec 2026) that hold more are cut back to 5:
     "used" goes up so that bought − used = 5. Cloud saves merge by taking the larger number, so the cut stays. */
  function capPowers(bk) {
    if (!bk || !bk.buys) return false; bk.used = bk.used || {};
    var changed = false;
    Object.keys(bk.buys).forEach(function (id) { var extra = (bk.buys[id] || 0) - (bk.used[id] || 0) - POWER_MAX; if (extra > 0) { bk.used[id] = (bk.used[id] || 0) + extra; changed = true; } });
    return changed;   // true when something was cut back
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* storage unavailable */ }
    schedulePush();
  }

  /* ---------------- Account & cloud save ----------------
     Only progress is synced (never sound, weather location or other device settings).
     Merging keeps the best of both copies, so playing offline on two devices loses nothing important. */
  var PL = window.Plush, C = window.OrgoCloud, SYNC_KEYS = ['wins', 'best', 'history', 'xp', 'streak', 'daily', 'mastery', 'snap', 'battle', 'bank', 'study', 'me'], ME = window.OrgoMe;
  var studyReady = false, STUDY = window.OrgoStudy;   // check-ups and answer records for the "is the app useful?" report (js/study.js)
  function studyRec(src, sid, ok) { try { if (STUDY) STUDY.record(src, sid, ok); } catch (e) { /* never break the game */ } }
  function progressOf(s) { var o = {}; SYNC_KEYS.forEach(function (k) { o[k] = s[k]; }); return JSON.parse(JSON.stringify(o)); }
  function mergeProgress(a, b) {
    if (!b) return a; if (!a) return b;
    var m = {};
    m.wins = {}; Object.keys(Object.assign({}, a.wins, b.wins)).forEach(function (k) { m.wins[k] = Math.max((a.wins || {})[k] || 0, (b.wins || {})[k] || 0); });
    m.best = {}; Object.keys(Object.assign({}, a.best, b.best)).forEach(function (k) {
      var x = (a.best || {})[k] || {}, y = (b.best || {})[k] || {}, r = {};
      var ts = [x.time, y.time].filter(function (v) { return v != null; }), sc = [x.score, y.score].filter(function (v) { return v != null; });
      if (ts.length) r.time = Math.min.apply(null, ts); if (sc.length) r.score = Math.max.apply(null, sc);
      m.best[k] = r;
    });
    var seen = {}; m.history = (a.history || []).concat(b.history || []).filter(function (h) { var key = h.date + '|' + h.mode + '|' + h.score; if (seen[key]) return false; seen[key] = 1; return true; })
      .sort(function (p, q) { return p.date - q.date; }).slice(-50);
    m.xp = Math.max(a.xp || 0, b.xp || 0);
    var sa = a.streak || { days: 0, last: null }, sb = b.streak || { days: 0, last: null };
    m.streak = (sa.last || '') > (sb.last || '') ? sa : (sb.last || '') > (sa.last || '') ? sb : { days: Math.max(sa.days, sb.days), last: sa.last };
    var da = (a.daily || {}).done || '', db = (b.daily || {}).done || ''; m.daily = { done: (da > db ? da : db) || null };
    var ba = a.battle || {}, bb = b.battle || {};
    m.battle = { wins: Math.max(ba.wins || 0, bb.wins || 0), losses: Math.max(ba.losses || 0, bb.losses || 0), points: Math.max(ba.points || 0, bb.points || 0) };
    var na = a.snap || {}, nb = b.snap || {};
    m.snap = { done: Math.max(na.done || 0, nb.done || 0), points: Math.max(na.points || 0, nb.points || 0), recent: na.recent || nb.recent || [],
      bankHints: Math.max(na.bankHints || 0, nb.bankHints || 0), bankShuffles: Math.max(na.bankShuffles || 0, nb.bankShuffles || 0), tutorial: !!(na.tutorial || nb.tutorial) };
    var ka = a.bank || {}, kb = b.bank || {};
    function maxMap(x, y) { var r = {}; Object.keys(Object.assign({}, x, y)).forEach(function (k) { r[k] = Math.max((x || {})[k] || 0, (y || {})[k] || 0); }); return r; }
    m.bank = { powerSpent: Math.max(ka.powerSpent != null ? ka.powerSpent : Lab.legacyPowerSpent(ka), kb.powerSpent != null ? kb.powerSpent : Lab.legacyPowerSpent(kb)), earned: Math.max(ka.earned || 0, kb.earned || 0), fix: maxMap(ka.fix, kb.fix), deco: maxMap(ka.deco, kb.deco), up: maxMap(ka.up, kb.up), buys: maxMap(ka.buys, kb.buys), used: maxMap(ka.used, kb.used), cap2000: !!(ka.cap2000 || kb.cap2000), gifts: maxMap(ka.gifts, kb.gifts), pos: ka.pos || kb.pos || {}, tapAt: ka.tapAt || 0, floods: Math.max(ka.floods || 0, kb.floods || 0), cleans: Math.max(ka.cleans || 0, kb.cleans || 0), green: Math.max(ka.green || 0, kb.green || 0) };
    capPowers(m.bank);
    if (STUDY && (a.study || b.study)) m.study = STUDY.merge(a.study, b.study);
    if (ME && (a.me || b.me)) m.me = ME.mergeMe(a.me, b.me);
    m.mastery = {}; Object.keys(Object.assign({}, a.mastery, b.mastery)).forEach(function (k) { m.mastery[k] = Math.max((a.mastery || {})[k] || 0, (b.mastery || {})[k] || 0); });
    return m;
  }
  var pushTimer = null, syncing = false;
  function schedulePush() {
    if (!C || !C.user() || syncing) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { C.push(progressOf(store), store.profile).catch(function (e) { cloudError = C.explain(e); }); }, 1500);
  }
  var cloudError = '';
  function syncNow(first) {
    if (!C.user()) return Promise.resolve();
    syncing = true;
    return C.pull().then(function (remote) {
      var merged = mergeProgress(progressOf(load()), remote && remote.p);
      SYNC_KEYS.forEach(function (k) { store[k] = merged[k]; });
      if (remote && remote.username) store.profile = { username: remote.username, className: remote.className };
      syncing = false; save();
      return C.push(merged, store.profile);
    }).then(function () {
      cloudError = '';
      if (!store.profile || !store.profile.username) { askProfile(); return; }   // new student: username + class are required
      if (first) toast('Signed in as ' + store.profile.username + ' – progress saved to your account', 2400);
      if (current === 'home') renderHome();
    }).catch(function (e) { syncing = false; cloudError = C.explain(e); if (first) toast(cloudError, 3600); });
  }
  function openWelcome() {
    if (location.protocol === 'file:') { askProfile(true); return; }   // opened from a folder: Google sign-in can't work, so go straight to the guest form
    openModal(bigIcon('flask') + '<h2>Welcome to Orgo-Go!</h2><p>Sign in with your Google (Gmail) account to save your progress and continue on any phone or computer.</p>', [
      { label: GOOGLE_G + ' Sign in with Google', onClick: function () { var s = load(); s.welcomed = true; save(); doSignIn(); } },
      { label: 'Play as guest', cls: 'alt', onClick: function () { askProfile(true); } }
    ], { noBack: true });
  }
  /* Only the classes that take chemistry. "h1", "H1" and "H01" all become "H01"; anything else gives null. */
  var CLASS_MAX = { H: 39, F: 19, T: 15, X: 8, Z: 5, Y: 8 };
  function validClass(v) {
    var m = /^([A-Z])\s*0*(\d{1,2})$/.exec(String(v || '').trim().toUpperCase());
    if (!m || !CLASS_MAX[m[1]]) return null;
    var n = +m[2]; if (n < 1 || n > CLASS_MAX[m[1]]) return null;
    return m[1] + (n < 10 ? '0' : '') + n;
  }
  /* Username + class: required for everyone (for record purposes). Guests keep them on this device only. */
  function askProfile(guest) {
    var m = openModal(bigIcon('learn') + '<h2>' + (guest ? 'Play as guest' : 'Finish signing up') + '</h2><p>Enter your username and class. Both are required.</p>' +
      (guest ? '<div class="disclaimer"><b>Guest disclaimer:</b> your progress is saved on this device only. If you change to another device, your progress will be lost. Sign in with Google to keep it on every device.</div>' : '') +
      '<form id="profile-form" class="profile-form" novalidate>' +
      '<label for="pf-user">Username</label><input id="pf-user" type="text" maxlength="20" autocomplete="nickname" placeholder="e.g. bryan_c" required>' +
      '<label for="pf-class">Class</label><input id="pf-class" type="text" maxlength="4" autocomplete="off" placeholder="e.g. H16" required>' +
      '<p class="pf-err" id="pf-err" role="alert"></p></form>', [
      { label: guest ? 'Start playing' : 'Continue', keepOpen: true, onClick: submit },
      guest ? (location.protocol === 'file:' ? null : { label: 'Back', cls: 'alt', onClick: openWelcome }) : { label: 'Cancel and sign out', cls: 'alt', onClick: doSignOut }
    ], { noBack: true });
    var u = $('#pf-user', m), c = $('#pf-class', m), err = $('#pf-err', m);
    u.focus();
    c.addEventListener('input', function () { var p = c.selectionStart; c.value = c.value.toUpperCase(); c.setSelectionRange(p, p); });
    $('#profile-form', m).addEventListener('submit', function (e) { e.preventDefault(); submit(); });
    function submit() {
      var un = u.value.trim(), cl = c.value.trim().toUpperCase();
      if (!/^[A-Za-z0-9 _.\-]{2,20}$/.test(un)) { err.textContent = 'Username: 2–20 letters, numbers, spaces, _ . or -'; u.focus(); return; }
      cl = validClass(cl);
      if (!cl) { err.textContent = 'Class: enter a chemistry class – H01–H39, F01–F19, T01–T15, X01–X08, Z01–Z05 or Y01–Y08'; c.focus(); return; }
      store.profile = { username: un, className: cl }; store.welcomed = true; save();
      if (guest) { closeModal(); toast('Welcome, ' + un + ' (' + cl + ')! Playing as a guest on this device', 2600); renderHome(); setTimeout(firstRun, 2700); return; }
      C.push(progressOf(store), store.profile).then(function () {
        closeModal(); toast('Welcome, ' + un + ' (' + cl + ')! Your progress is saved to your account', 2600);
        setTimeout(firstRun, 2700);
        if (current === 'home') renderHome();
      }).catch(function (e2) { err.textContent = C.explain(e2); });
    }
  }
  function firstName() { var u = C && C.user(); return u ? (u.displayName || u.email || 'you').split(' ')[0] : ''; }
  function doSignIn() {
    var s = load(); s.cloud = true; save();          // so a full-page (redirect) sign-in is picked up after the reload
    toast('Opening Google sign-in…', 2500);
    return C.signIn().catch(function (e) {
      if (!C.user()) { load().cloud = false; save(); }
      var noProfile = !(load().profile && load().profile.username);
      if (!(e && (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request'))) toast(C.explain(e), 4200);
      if (noProfile && !C.user()) setTimeout(openWelcome, 300);   // still needs a username + class: back to the welcome screen
    });
  }
  function doSignOut() {
    C.signOut().then(function () {
      // clear this device's progress so the next person who signs in here starts fresh; it is safe in the account
      clearTimeout(pushTimer);
      var keepWeather = store.weather, keepMuted = store.muted;
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      store = null; var s = load(); s.weather = keepWeather; s.muted = keepMuted; s.cloud = false;
      try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
      toast('Signed out. Your progress stays in your Google account.', 2600);
      show('home'); setTimeout(openWelcome, 700);
    });
  }
  if (C) C.onChange(function (u) {
    checkUnlimited(u);
    if (u) setTimeout(function () { recoverFastRounds(u); seedRanks(u); flushRanks(); }, 1500);
    RK.cache = {};
    var s = load();
    if (u) { s.cloud = true; s.welcomed = true; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignore */ } syncNow(!s.cloudSeen || s.cloudSeen !== u.uid); s.cloudSeen = u.uid; }
    if (current === 'home') renderHome();
  });
  function isUnlocked(mode) {
    if (tester) return true;   // testing account: every mode open
    var s = load();
    // players who already won Easy (or beyond) before Beginner existed keep Easy open
    if (mode === 'easy') return s.wins.beginner >= E.UNLOCK_WINS || (s.wins.easy || 0) + (s.wins.medium || 0) + (s.wins.hard || 0) + (s.wins.extreme || 0) > 0;
    if (mode === 'medium') return s.wins.easy >= E.UNLOCK_WINS;
    if (mode === 'hard') return s.wins.medium >= E.UNLOCK_WINS;
    if (mode === 'extreme') return s.wins.hard >= E.UNLOCK_WINS;
    return true;
  }
  function rankInfo(xp) {
    var i = 0; while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++;
    var next = RANKS[i + 1];
    return { level: i + 1, name: RANKS[i][1], from: RANKS[i][0], next: next ? next[0] : null, nextName: next ? next[1] : null };
  }
  function streakNow() {
    var st = load().streak;
    return st.last === dayKey() || st.last === yesterdayKey() ? st.days : 0;
  }
  function bumpStreak() {
    var st = load().streak, today = dayKey();
    if (st.last === today) return;
    st.days = st.last === yesterdayKey() ? st.days + 1 : 1; st.last = today;
  }
  /* Which twist runs on a given day. The ? block day (Quiz Gauntlet) comes on 2 days of every 9 – every 4 or 5 days in turn;
     the other twists take the remaining days one after another, so each still comes round. */
  var QB_TYPE = DAILY_TYPES.filter(function (t) { return t.name === 'Quiz Gauntlet'; })[0];
  var OTHER_TYPES = DAILY_TYPES.filter(function (t) { return t !== QB_TYPE; });
  function dailyTypeFor(dayNo) {
    var cyc = Math.floor(dayNo / 9), pos = dayNo - cyc * 9;   // pos 0..8
    if (pos === 0 || pos === 4) return QB_TYPE;
    var nth = cyc * 7 + (pos < 4 ? pos - 1 : pos - 2);       // how many 'other' days came before this one
    return OTHER_TYPES[nth % OTHER_TYPES.length];
  }
  function dailyInfo() {
    var k = dayKey(), seed = +k.replace(/-/g, ''), d = new Date();
    var dayNo = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
    var L = isUnlocked('hard') ? 'hard' : isUnlocked('medium') ? 'medium' : 'easy';
    var type = dailyTypeFor(dayNo), opts = type.opts(L);
    opts.seed = seed; opts.daily = true; opts.dailyType = type;
    return { seed: seed, type: type, opts: opts, done: load().daily.done === k };
  }
  function level(count) { return count >= 3 ? 3 : count >= 2 ? 2 : count >= 1 ? 1 : 0; }

  /* ---------------- Sound ---------------- */
  var actx = null;
  function tone(freq, dur, type, vol, when) {
    if (load().muted) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var t = actx.currentTime + (when || 0), o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol || 0.07, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* audio unavailable */ }
  }
  /* a short 'bloop': a sine that slides quickly upwards, plus a tiny higher pop – sounds like a bubble */
  var lastBubble = 0;
  function bubble() {
    if (load().muted || Date.now() - lastBubble < 80) return;
    lastBubble = Date.now();
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      var t = actx.currentTime;
      [[320, 980, 0.075, 0.16, 0], [900, 1500, 0.045, 0.06, 0.05]].forEach(function (x) {
        var o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(x[0], t + x[4]); o.frequency.exponentialRampToValueAtTime(x[1], t + x[4] + x[2]);
        g.gain.setValueAtTime(0.0001, t + x[4]); g.gain.exponentialRampToValueAtTime(x[3], t + x[4] + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + x[4] + x[2] + 0.05);
        o.connect(g); g.connect(actx.destination); o.start(t + x[4]); o.stop(t + x[4] + x[2] + 0.07);
      });
    } catch (e) { /* audio unavailable */ }
  }
  /* every button makes the bubble sound when pressed (buttons whose own code also plays it still only make one) */
  var TAPPABLE = 'button:not(:disabled), label.btn, [role="button"], [role="tab"], .lab-spot, .pjar, .tube';
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest(TAPPABLE);
    if (b && !b.closest('#splash')) bubble();
  }, true);
  var sfx = {
    pick: function () { bubble(); },
    bad: function () { tone(170, 0.14, 'square', 0.035); },
    undo: function () { tone(440, 0.08, 'triangle'); tone(330, 0.1, 'triangle', 0.06, 0.07); },
    match: function () { tone(660, 0.1); tone(880, 0.11, 'sine', 0.07, 0.08); tone(1175, 0.16, 'sine', 0.06, 0.16); },
    hint: function () { tone(988, 0.08, 'sine', 0.05); tone(1319, 0.1, 'sine', 0.05, 0.08); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.18, 'triangle', 0.08, i * 0.12); }); },
    lose: function () { [392, 330, 262].forEach(function (f, i) { tone(f, 0.22, 'sawtooth', 0.04, i * 0.16); }); }
  };

  /* ---------------- Background music ----------------
     calm: home and every other page, Beginner, Easy (and practice) · medium: Medium · hard: Hard · intense: Extreme, Battle and boss.
     Played with the Web Audio API (decoded into a buffer and looped), not an <audio> element: phones show a media-player
     notification / lock-screen controls for <audio>, but not for Web Audio. The tracks were levelled to the same loudness
     (-18 LUFS) when they were added and play at MUSIC_VOL. Tracks crossfade; music waits for the first tap (browsers block
     sound before that), pauses when the app goes into the background and carries on when it comes back, and has its own
     on/off switch in Settings. To save memory a track is kept as one channel at 22 kHz, and at most 2 tracks stay decoded. */
  var MUSIC = { calm: '../music/calm.mp3', medium: '../music/medium.mp3', hard: '../music/hard.mp3', intense: '../music/intense.mp3' };
  var MUSIC_VOL = 0.42, MUSIC_FADE = 0.8;
  var mus = { key: null, cur: null, tapped: false, boss: false, ctx: null, bufs: {}, order: [], loading: {} };
  function musicTrack() {
    if (current === 'battle') return 'intense';
    if (current === 'game' && G) {
      if (mus.boss) return 'intense';
      var m = G.mode;
      if (m === 'battle' || m === 'extreme') return 'intense';
      if (m === 'hard') return 'hard';
      if (m === 'medium') return 'medium';
    }
    return 'calm';
  }
  function musicCtx() {
    if (!mus.ctx) {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      try { mus.ctx = new AC({ sampleRate: 22050 }); } catch (e) { try { mus.ctx = new AC(); } catch (e2) { return null; } }
      mus.out = mus.ctx.createGain(); mus.out.gain.value = MUSIC_VOL; mus.out.connect(mus.ctx.destination);
    }
    if (mus.ctx.state === 'suspended' && !document.hidden) mus.ctx.resume().catch(function () {});
    return mus.ctx;
  }
  function musicBuffer(key) {   // fetch + decode once, keep as mono to save memory
    if (mus.bufs[key]) return Promise.resolve(mus.bufs[key]);
    if (mus.loading[key]) return mus.loading[key];
    var ctx = musicCtx();
    mus.loading[key] = fetch(MUSIC[key]).then(function (r) { if (!r.ok) throw new Error('music'); return r.arrayBuffer(); })
      .then(function (ab) { return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, rej); }); })
      .then(function (buf) {
        var mono = buf;
        if (buf.numberOfChannels > 1) {
          mono = ctx.createBuffer(1, buf.length, buf.sampleRate);
          var o = mono.getChannelData(0), l = buf.getChannelData(0), r = buf.getChannelData(1);
          for (var i = 0; i < o.length; i++) o[i] = (l[i] + r[i]) * 0.5;
        }
        mus.bufs[key] = mono; delete mus.loading[key];
        mus.order = mus.order.filter(function (k) { return k !== key; }); mus.order.push(key);
        // keep at most 2 decoded tracks: drop the oldest one that is neither playing nor just loaded
        while (mus.order.length > 2) {
          var drop = mus.order.filter(function (k) { return k !== key && !(mus.cur && mus.cur.key === k); })[0];
          if (!drop) break;
          mus.order = mus.order.filter(function (k) { return k !== drop; }); delete mus.bufs[drop];
        }
        return mono;
      })
      .catch(function (e) { delete mus.loading[key]; throw e; });
    return mus.loading[key];
  }
  function musicStop(p) {
    if (!p || p.stopped) return;
    p.stopped = true;   // once stopped, a track can never come back (even if it finishes loading later)
    if (!p.src) return;
    var ctx = mus.ctx, t = ctx.currentTime;
    p.gain.gain.cancelScheduledValues(t); p.gain.gain.setValueAtTime(p.gain.gain.value, t); p.gain.gain.linearRampToValueAtTime(0, t + MUSIC_FADE);
    try { p.src.stop(t + MUSIC_FADE + 0.05); } catch (e) {}
    setTimeout(function () { try { p.src.disconnect(); p.gain.disconnect(); } catch (e) {} }, (MUSIC_FADE + 0.3) * 1000);
  }
  function musicUpdate() {
    var s = load(), ctx = mus.ctx;
    if (document.hidden) { if (ctx && ctx.state === 'running') ctx.suspend().catch(function () {}); return; }   // background: pause, carry on later
    var want = s.musicOff || !mus.tapped ? null : musicTrack();
    if (want && musicCtx() && mus.ctx.state === 'suspended') mus.ctx.resume().catch(function () {});
    if (want === mus.key) return;
    musicStop(mus.cur); mus.cur = null; mus.key = want;
    if (!want || !musicCtx()) return;
    var p = { key: want, gain: mus.ctx.createGain() }; p.gain.gain.value = 0; p.gain.connect(mus.out);
    mus.cur = p;
    musicBuffer(want).then(function (buf) {
      if (p.stopped || mus.cur !== p) return;   // the player moved on while it was loading
      var ctx = mus.ctx, t = ctx.currentTime;
      p.src = ctx.createBufferSource(); p.src.buffer = buf; p.src.loop = true; p.src.connect(p.gain);
      p.src.start(t); p.gain.gain.setValueAtTime(0, t); p.gain.gain.linearRampToValueAtTime(1, t + MUSIC_FADE);
    }, function () { if (mus.cur === p) { mus.cur = null; mus.key = null; } });   // offline: no music, tried again on the next page change
  }
  function musicFirstTap() { if (mus.tapped) return; mus.tapped = true; musicCtx(); musicUpdate(); }
  ['pointerdown', 'keydown', 'touchend'].forEach(function (ev) { document.addEventListener(ev, function () {
    if (!mus.tapped) musicFirstTap();
    else { if (mus.ctx && mus.ctx.state === 'suspended' && !document.hidden) mus.ctx.resume().catch(function () {}); if (!mus.key && !load().musicOff) musicUpdate(); }
  }, true); });
  document.addEventListener('visibilitychange', musicUpdate);
  window.addEventListener('pagehide', function () { if (mus.ctx && mus.ctx.state === 'running') mus.ctx.suspend().catch(function () {}); });

  /* ---------------- Scenes: wall, window (live sky) and bench ---------------- */
  function weatherCache() {
    var w = load().weather;
    return w.on && w.cache && Date.now() - w.cache.t < 3 * 3600 * 1000 ? w.cache : null;
  }
  var lastSkyKey = '';
  function SHOW_LAB() {   // PROTOTYPE: the finished lab shown on the home screen (every job fixed, every decoration, teal floor and benches)
    var b = { fix: {}, deco: {}, up: { bench: 2, floor: 2, light: 1 } };
    LB.RENO.forEach(function (r) { b.fix[r.id] = true; }); LB.DECO.forEach(function (r) { b.deco[r.id] = true; });
    return b;
  }
  function homePlush() { try { return LP ? LP.plushLayer(110) : ''; } catch (e) { return ''; } }   // LabPlay may not be ready on the very first paint
  function paintScenes() {
    var sky = S.skyFor(new Date(), weatherCache());
    lastSkyKey = sky.sky + '|' + sky.label;
    var scr = $('#screen-' + current); if (!scr) return;
    scr.querySelectorAll('.scene').forEach(function (sc) {
      var W = sc.clientWidth, H = sc.clientHeight; if (!W || !H) return;
      var game = sc.id === 'game-scene', home = sc.id === 'home-scene';
      if (home) { sc.innerHTML = LB.svg(SHOW_LAB(), labSky, { slice: true }); return; }   // PROTOTYPE: home always shows the fully renovated lab; your own lab is inside
      var minX = 12;
      if (game) { var t = $('.g-title'); minX = Math.max(140, t.getBoundingClientRect().right - sc.getBoundingClientRect().left + 14); }
      else if (!home) minX = Math.min(W * 0.55, 230);
      S.paint(sc, { width: W, height: H, sky: sky.sky, label: sky.label, showLabel: !game, minX: minX,
        winW: home ? Math.min(176, W * 0.4) : game ? Math.min(132, W * 0.32) : Math.min(150, W * 0.36),
        winH: home ? 104 : game ? 54 : 70 });
    });
  }
  setInterval(function () {
    var sky = S.skyFor(new Date(), weatherCache());
    if (sky.sky + '|' + sky.label !== lastSkyKey) paintScenes();
  }, 60000);

  /* Real weather: only when switched on in Settings, refreshed at most every 30 minutes */
  function refreshWeather(force) {
    var w = load().weather;
    if (!w.on || w.lat == null || !navigator.onLine) return Promise.resolve(false);
    if (!force && w.cache && Date.now() - w.cache.t < S.WX_TTL) return Promise.resolve(false);
    return S.getWeather(w.lat, w.lon).then(function (c) { w.cache = c; save(); paintScenes(); return true; })
      .catch(function () { return false; });
  }
  setInterval(refreshWeather, 10 * 60 * 1000);

  /* ---------------- Screens & tab bar ---------------- */
  var current = 'home';
  var navBack = [];   // PROTOTYPE: where the back arrows go
  function goBack() {
    var to = 'home';
    while (navBack.length) { var t = navBack.pop(); if (t !== current && t !== 'game') { to = t; break; } }
    show(to, true);
  }
  document.addEventListener('click', function (e) { if (e.target.closest('[data-back]')) { sfx.pick(); goBack(); } });
  function show(name, isBack) {
    if (name === 'lab' && !labOpen()) { labLockedModal(); return; }   // PROTOTYPE: lab locked until Level 3
    if (!isBack && current && current !== name && current !== 'game') { navBack.push(current); if (navBack.length > 12) navBack.shift(); }
    if (name === 'home') navBack = [];
    if (name !== 'game' && ui && ui.tut) { coachHide(); ui.tut = null; }
    if (name === 'menu' || name === 'modes') name = 'home';
    if (name !== current) closeModal();
    if (current === 'game' && name !== 'game') { stopTimer(); endPowers(); }
    if (current === 'battle' && name !== 'battle' && name !== 'game' && BT && !BT.started) leaveWaiting();
    if (current === 'game' && name !== 'game' && G && G.mode === 'battle' && BOT && !BOT.over && G.status === 'playing') { G.status = 'lost'; BOT.over = true; clearInterval(BOT.tick); BOT = null; }
    if (current === 'game' && name !== 'game' && G && G.mode === 'battle' && BT && BT.started && !BT.ended && G.status === 'playing') { G.status = 'lost'; battleFinish({ time: Math.round(elapsed()), lost: true, quit: true }); }
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active', 'enter'); });
    var scr = $('#screen-' + name); scr.classList.add('active');
    document.body.setAttribute('data-screen', name);   // shows the top-right Home button on the other pages
    if (name !== 'game') { void scr.offsetWidth; scr.classList.add('enter'); }   // page fades in; its cards rise in one after another
    if (name !== 'game') mus.boss = false;
    setTimeout(musicUpdate, 0);   // the right track for this page / round
    current = name;
    document.body.classList.toggle('in-game', name === 'game');
    document.body.classList.toggle('at-home', name === 'home');   // PROTOTYPE: no Play tab on the home screen itself
    document.querySelectorAll('#tabbar [data-go]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-go') === (name === 'snap' || name === 'draw' || name === 'lab' ? 'home' : name === 'progress' ? 'records' : name)); });
    var sc = $('#screen-' + name + ' .scroll'); if (sc) sc.scrollTop = 0;
    window.scrollTo(0, 0);
    if (name === 'home') renderHome();
    if (name === 'notes') renderNotes();
    if (name === 'tutorial') renderTutorial();
    if (name === 'records') renderRecords();
    if (name === 'progress' && STUDY) STUDY.renderProgress($('#progress-body'));
    if (name === 'battle' && !BT && !BOT) renderBattleLobby();
    if (name === 'lab') { renderLab(); if (load().labTutPending) setTimeout(labTour, 450); }
    if (name === 'snap') openSnap();
    if (name === 'draw') openDraw();
    if (name !== 'game') paintScenes();
  }
  document.addEventListener('click', function (e) {
    var go = e.target.closest('[data-go]');
    if (go) show(go.getAttribute('data-go'));
  });

  /* ---------------- Toast & overlay ---------------- */
  var toastTimer = null;
  function toast(msg, ms) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 1700);
  }
  function openModal(html, buttons, opts) {   // PROTOTYPE: every pop-up gets a back arrow (not during a game round, or where opts.noBack)
    opts = opts || {};
    var m = $('#modal'); m.className = 'modal'; m.innerHTML = html + '<div class="btns"></div>';
    if (!opts.noBack && current !== 'game') {
      var bk = el('<button class="modal-back" aria-label="Back">' + ICON.back + '</button>');
      bk.addEventListener('click', function () { closeModal(); if (opts.back) opts.back(); });
      m.insertBefore(bk, m.firstChild); m.classList.add('has-back');
    }
    var box = $('.btns', m);
    (buttons || []).filter(Boolean).forEach(function (b) {
      var btn = el('<button class="btn ' + (b.cls || '') + '">' + b.label + '</button>');
      btn.addEventListener('click', function () { if (!b.keepOpen) closeModal(); if (b.onClick) b.onClick(); });
      box.appendChild(btn);
    });
    $('#overlay').classList.remove('hidden');
    return m;
  }
  function closeModal() { $('#overlay').classList.add('hidden'); }
  function modalOpen() { return !$('#overlay').classList.contains('hidden'); }
  function bigIcon(name, warm) { return '<div class="big-icon' + (warm ? ' warm' : '') + '">' + ico(name) + '</div>'; }

  /* ---------------- Home ---------------- */
  function renderHome() {
    if (STUDY && studyReady) setTimeout(function () { STUDY.maybeAsk(); }, 700);   // the check-up pop-up (when it is due)
    if (ME && studyReady) setTimeout(function () { if (!modalOpen()) ME.checkBirthday(); }, 900);   // 300 coins on the player's birthday (once a year)
    var lid = $('#labid');
    if (ME && lid && !lid.meWired) { lid.meWired = true; lid.classList.add('tappable'); lid.setAttribute('role', 'button'); lid.setAttribute('tabindex', '0'); lid.setAttribute('aria-label', 'My profile');
      lid.addEventListener('click', function () { if (load().profile && load().profile.username) ME.openProfile(); else askProfile(); });
      lid.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); lid.click(); } }); }
    var s = load(), r = rankInfo(s.xp), days = streakNow();
    var pct = r.next ? Math.round((s.xp - r.from) / (r.next - r.from) * 100) : 100;
    var pfh = s.profile || {}, who = pfh.username || (C && C.user() ? firstName() : '');
    /* PROTOTYPE: lobby home – your own lab fills the screen, freed plushies walk around in it; tap the lab to open it */
    $('#labid').innerHTML = '<div class="badge-ico">' + ((ME && ME.avatarHtml()) || (C && C.user() && C.user().photoURL ? '<img src="' + C.user().photoURL + '" alt="" referrerpolicy="no-referrer">' : ico('flask'))) + '</div>' +
      '<div class="mid"><div class="eyebrow">Lab ID · Level ' + r.level + (who ? ' · ' + who.replace(/</g, '') : ' · Guest') + '</div>' +
      '<h3>' + r.name + '</h3><div class="xpbar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="xp-txt">' + (r.next ? s.xp + ' / ' + r.next + ' XP to ' + r.nextName : s.xp + ' XP · top rank!') + '</div></div>' +
      '<div class="streak' + (days ? '' : ' off') + '" title="Days in a row you have played">' + ico('flame') + '<b>' + days + '</b><small>DAY' + (days === 1 ? '' : 'S') + '</small></div>';
    $('#lb-lab').classList.toggle('locked', !labOpen());
    if (window.Festive) { var fk = Festive.active(), fh = fk.join(','); if ($('#lb-fest').getAttribute('data-k') !== fh) { $('#lb-fest').setAttribute('data-k', fh); $('#lb-fest').innerHTML = Festive.html(fk); } }   // PROTOTYPE: festival decorations by date
    $('#lb-lab').setAttribute('aria-label', labOpen() ? 'Open my lab' : 'My lab – unlocks at Level ' + LAB_LEVEL);

    var d = dailyInfo();
    $('#btn-daily').innerHTML = LB_ICO.gift + '<span>Daily mission</span>' + (d.done ? '<i class="badge ok">' + ICON.check + '</i>' : '<i class="badge">+' + DAILY_BONUS + '</i>');
    $('#btn-daily').onclick = function (e) { e.stopPropagation(); openDaily(d); };
    $('.lb-tile[data-go="records"]').innerHTML = ICON.trophy + '<span>Ranks</span>';

    renderSnapCard(); renderDrawCard(); renderLabChip(); homeLayout(d);
    renderModeSeg();
    var seen = s.plushSeen = s.plushSeen || {}, news = 0;
    D.SERIES.forEach(function (sr) { if (PL.stage(s.mastery[sr.id] || 0) > (seen[sr.id] || 0)) news++; });
    $('#btn-plush').innerHTML = LB_ICO.paw + '<span>Plushies</span>' + (news ? '<i class="dot"></i>' : '');
    /* the bench: freed plushies walk along it; ones still trapped wait in their glass */
    var free = [], jars = [];
    D.SERIES.forEach(function (sr) { var c = s.mastery[sr.id] || 0, st = PL.stage(c); if (st >= 4) free.push(sr.id); else jars.push({ id: sr.id, st: st, c: c }); });
    jars.sort(function (x, y) { return y.c - x.c; });
    var row = free.slice(-5).map(function (id) { return { id: id, st: 4 }; }).concat(jars.slice(0, Math.max(0, 5 - free.length)));
    $('#lb-bench').innerHTML = '<div class="row">' + row.map(function (p, i) {
      var sr = SERIES_BY_ID[p.id], walk = p.st >= 4;
      return '<button class="lb-pl' + (walk ? ' walk' : ' jar') + '" data-series="' + p.id + '" aria-label="' + sr.name + ' plushie" style="--d:' + (5 + (i % 3) * 1.3) + 's;--dl:-' + (i * 1.7) + 's;--dx:' + (i % 2 ? -14 : 14) + 'px">' +
        (walk ? '<span class="bob"><svg viewBox="4 8 92 92">' + PL.plush(p.id) + '</svg></span>' : PL.jar(p.id, p.st, 44)) + '</button>';
    }).join('') + '</div><div class="slab"></div>';
  }
  var LB_ICO = {
    gift: svgI('<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M12 9v12M3 13h18M12 9c-2-4-6-4-6-1s6 1 6 1zm0 0c2-4 6-4 6-1s-6 1-6 1z"/>'),
    paw: svgI('<circle cx="6.5" cy="11" r="2"/><circle cx="17.5" cy="11" r="2"/><circle cx="10" cy="6.5" r="2"/><circle cx="14" cy="6.5" r="2"/><path d="M8 17.5c0-3 1.8-5 4-5s4 2 4 5c0 2-1.8 2.5-4 2.5s-4-.5-4-2.5z"/>'),
    sprout: svgI('<path d="M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-4 3-6 7-6 0 4-3 6-7 6z"/>'),
    star: svgI('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
    crown: svgI('<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>'),
    bolt: svgI('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>')
  };
  function openDaily(d) {   // PROTOTYPE: the daily experiment, now behind the Daily mission button
    d = d || dailyInfo();
    openModal(bigIcon('flask', true) + '<div class="eyebrow">Daily mission</div><h2>' + d.type.name + '</h2>' +
      '<p>' + (d.done ? 'Done! A new experiment arrives tomorrow. You can still replay it for fun.' : d.type.desc + '<br><b>Bonus +' + DAILY_BONUS + ' pts</b> when you win it.') + '</p>',
      [{ label: d.done ? 'Replay' : 'Start', onClick: function () { startGame(d.opts.mode, d.opts); } }, { label: 'Later', cls: 'alt' }]);
  }
  function openShelf() {   // PROTOTYPE: the plushie shelf in a pop-up
    var s = load(), seen = s.plushSeen = s.plushSeen || {}, free = 0;
    var html = D.SERIES.map(function (sr) {
      var c = s.mastery[sr.id] || 0, st = PL.stage(c), was = seen[sr.id] || 0, anim = '';
      if (st >= 4) free++;
      if (st > was) { anim = st >= 4 ? ' shatter' : ' crack'; seen[sr.id] = st; }
      return '<button class="pjar st' + st + anim + '" data-series="' + sr.id + '" aria-label="' + sr.name + ' plushie, ' + PL.STAGES[st].name + '">' +
        PL.jar(sr.id, st, 64) + '<span class="pj-name">' + sr.name + '</span><span class="pj-pips">' +
        [1, 2, 3, 4].map(function (k) { return '<i class="' + (st >= k ? 'on' : '') + '"></i>'; }).join('') + '</span></button>';
    }).join('');
    save();
    var m = openModal('<h2>Plushie shelf</h2><div class="pj-stage"><b>' + free + ' / ' + D.SERIES.length + ' freed</b></div><div class="shelf shelf-pop">' + html + '</div>' +
      '<p class="small-note">Clear a set to collect its series. Clear it 3 times to fill the tube. Tap a tube to revise it.</p>', [{ label: 'Close' }]);
    $('.shelf-pop', m).addEventListener('click', function (e) { var b = e.target.closest('[data-series]'); if (b) openJar(b.getAttribute('data-series'), true); });
    var dot = $('#btn-plush .dot'); if (dot) dot.remove();
  }
  /* ---------------- PROTOTYPE: two home layouts to compare ----------------
     carousel: big swipeable cards on top (Orgo-Snap! and Draw It! first), like the reference video, then Play.
     tiles: Orgo-Snap! and Draw It! as two big tiles on top, then Play.  current: the live game's layout. */
  var LB_ART = {   // PROTOTYPE: pictures on the Orgo-Snap!, Draw It! and PLAY cards
    snap: '<svg viewBox="0 0 64 52" aria-hidden="true"><rect x="4" y="12" width="56" height="36" rx="8" fill="#2F3A33"/><rect x="18" y="5" width="20" height="10" rx="3" fill="#2F3A33"/><circle cx="32" cy="30" r="13" fill="#5E6E64" stroke="#FBF7EC" stroke-width="3"/><circle cx="32" cy="30" r="7.5" fill="#1F2A25"/><circle cx="29" cy="27" r="2.5" fill="#FBF7EC" opacity=".75"/><circle cx="51" cy="19" r="2.6" fill="#E9C46A"/></svg>',
    draw: '<svg viewBox="0 0 64 52" aria-hidden="true"><g transform="rotate(-7 30 26)"><rect x="8" y="6" width="40" height="42" rx="4" fill="#FBF7EC" stroke="#2F3A33" stroke-width="2.4"/><path d="M14 6V2M21 6V2M28 6V2M35 6V2M42 6V2" stroke="#2F3A33" stroke-width="2.4" stroke-linecap="round"/><path d="M14 36l7-9 7 6 7-10 7 7" fill="none" stroke="#2F3A33" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g><path d="M44 50l14-22 5 3-14 22-6 2z" fill="#E9C46A" stroke="#2F3A33" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    play: '<svg viewBox="0 0 64 52" aria-hidden="true"><circle cx="32" cy="26" r="21" fill="#FBF7EC"/><path d="M26 15l17 11-17 11z" fill="#33507E"/></svg>'
  };
  var HC_ART = {
    snap: '<svg viewBox="0 0 120 90"><rect x="14" y="26" width="92" height="56" rx="12" fill="#1F4035"/><rect x="40" y="16" width="34" height="16" rx="5" fill="#1F4035"/><circle cx="60" cy="54" r="21" fill="#D9EBDD" stroke="#F4F5E5" stroke-width="5"/>' +
      '<path d="M60 43l9.5 5.5v11L60 65l-9.5-5.5v-11z" fill="none" stroke="#1F4035" stroke-width="3"/><circle cx="92" cy="38" r="4" fill="#D8B65D"/><path d="M98 10l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#D8B65D"/></svg>',
    draw: '<svg viewBox="0 0 120 90"><rect x="12" y="10" width="84" height="70" rx="8" fill="#FBFAEF" stroke="#1F4035" stroke-width="4"/><path d="M26 58l12-14 14 14 12-14 14 14" fill="none" stroke="#3d5fb0" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M66 44v-14M71 44v-14" stroke="#c2412d" stroke-width="3.5"/><path d="M80 84l30-44 8 6-30 44-10 4z" fill="#D8B65D" stroke="#1F4035" stroke-width="3.5" stroke-linejoin="round"/></svg>',
    daily: '<svg viewBox="0 0 120 90"><path d="M48 10h22M52 10v24L30 74a8 8 0 0 0 7 12h46a8 8 0 0 0 7-12L68 34V10" fill="#FBFAEF" stroke="#1F4035" stroke-width="4" stroke-linejoin="round"/><path d="M38 62h44l6 12H32z" fill="#B7D0B2"/>' +
      '<circle cx="92" cy="26" r="17" fill="#F5EDCF" stroke="#1F4035" stroke-width="4"/><path d="M92 17v10l7 4" stroke="#1F4035" stroke-width="4" stroke-linecap="round" fill="none"/></svg>',
    battle: '<svg viewBox="0 0 120 90"><path d="M24 18l50 50M96 18L46 68" stroke="#1F4035" stroke-width="8" stroke-linecap="round"/><path d="M24 18l50 50M96 18L46 68" stroke="#D9EBDD" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M66 62l14 14M54 62L40 76" stroke="#D8B65D" stroke-width="9" stroke-linecap="round"/><text x="60" y="30" text-anchor="middle" font-family="Lilita One,sans-serif" font-size="20" fill="#c2412d">VS</text></svg>',
    lab: '<svg viewBox="0 0 120 90"><rect x="8" y="56" width="104" height="10" rx="3" fill="#1F4035"/><rect x="14" y="66" width="40" height="20" fill="#FBFAEF" stroke="#1F4035" stroke-width="3"/><rect x="66" y="66" width="40" height="20" fill="#FBFAEF" stroke="#1F4035" stroke-width="3"/>' +
      '<path d="M26 56V36h10v20M22 36h18" fill="#B7D0B2" stroke="#1F4035" stroke-width="3"/><path d="M62 24h12v10l12 22H50l12-22z" fill="#DCD1E8" stroke="#1F4035" stroke-width="3" stroke-linejoin="round"/><rect x="90" y="30" width="12" height="26" rx="3" fill="#EAC8B8" stroke="#1F4035" stroke-width="3"/></svg>'
  };
  function homeLayout(d) {   // Original home layout (same as the live game): Lab ID, Today, Play, More ways to learn, Collection
  }
  function renderModeSeg() {   // PROTOTYPE: PLAY card with a small mode chip; tap the chip to pick a mode
    var s = load(), sel = isUnlocked(s.lastMode) ? s.lastMode : 'beginner';
    $('#btn-play').innerHTML = '<span class="win">' + LB_ART.play + '</span><b>PLAY</b>';
    $('#btn-play').setAttribute('aria-label', 'Play ' + E.MODES[sel].label);
    $('#btn-mode').innerHTML = E.MODES[sel].label + ' ▾';
  }
  function openModePick() {
    var s = load(), sel = isUnlocked(s.lastMode) ? s.lastMode : 'beginner';
    var m = openModal('<h2>Choose a mode</h2><div class="mode-pick">' + MODE_ORDER.map(function (k) {
      var un = isUnlocked(k);
      return '<button data-mode="' + k + '" class="' + (k === sel ? 'on' : '') + (un ? '' : ' locked') + '"><i class="ico">' + (un ? LB_ICO[MODE_ICO[k]] : ICON.lock) + '</i><span><b>' + E.MODES[k].label + '</b><small>' + (un ? modeNote(k) : unlockText(k)) + '</small></span></button>';
    }).join('') + '</div>', [{ label: 'Close', cls: 'alt' }]);
    $('.mode-pick', m).addEventListener('click', function (e) {
      var b = e.target.closest('[data-mode]'); if (!b) return;
      var k = b.getAttribute('data-mode');
      if (!isUnlocked(k)) { sfx.bad(); toast(unlockText(k)); return; }
      load().lastMode = k; save(); renderModeSeg(); sfx.pick(); closeModal();
    });
  }
  var MODE_ICO = { beginner: 'sprout', easy: 'star', medium: 'star', hard: 'crown', extreme: 'bolt' };
  function unlockText(m) {
    var prev = MODE_ORDER[MODE_ORDER.indexOf(m) - 1], left = E.UNLOCK_WINS - load().wins[prev];
    return 'Win ' + left + ' more ' + E.MODES[prev].label + ' round' + (left === 1 ? '' : 's') + ' to unlock ' + E.MODES[m].label;
  }
  function modeNote(m) {
    var s = load(), cfg = E.MODES[m], next = MODE_ORDER[MODE_ORDER.indexOf(m) + 1];
    if (next && !isUnlocked(next)) return unlockText(next);
    var b = s.best[m];
    return cfg.series + ' series' + (cfg.questions ? ' + ? blocks' : '') + (BOSS_MODES[m] ? ' + boss' : '') + ' · Wins ' + s.wins[m] + (b && b.time != null ? ' · Best ' + fmtTime(b.time) : '');
  }
  $('#btn-mode').addEventListener('click', function () { sfx.pick(); openModePick(); });
  $('#btn-play').addEventListener('click', function () { var m = load().lastMode; startGame(isUnlocked(m) ? m : 'beginner'); });
  function tapLab(e) {   // PROTOTYPE: tap anywhere on the lab to open it (locked labs show a grey lab and say when it opens)
    if (e && e.target.closest('button')) return;
    if (!labOpen()) { sfx.bad(); labLockedModal(); return; }
    sfx.pick(); show('lab');
  }
  $('#lb-lab').addEventListener('click', tapLab);
  $('#lb-bench').addEventListener('click', function (e) { var b = e.target.closest('[data-series]'); if (b) { e.stopPropagation(); openJar(b.getAttribute('data-series')); } });
  $('#lb-lab').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapLab(e); } });
  $('#btn-plush').addEventListener('click', function (e) { e.stopPropagation(); sfx.pick(); openShelf(); });
  function openJar(id, fromShelf) {
    var sr = SERIES_BY_ID[id], c = load().mastery[sr.id] || 0, st = PL.stage(c), an = PL.ANIMALS[sr.id];
    var next = PL.STAGES[st + 1], left = next ? next.min - c : 0;
    openModal('<div class="pj-big st' + st + '">' + PL.jar(sr.id, st, 150) + '</div>' +
      '<h2>' + (st >= 4 ? 'The ' + an.name + ' is free!' : sr.name + ' plushie') + '</h2>' +
      '<div class="pj-stage"><b>' + PL.STAGES[st].name + '</b> · ' + sr.name + ' sets cleared: ' + c + '</div>' +
      '<p>' + (st >= 4 ? 'You know the ' + sr.name.toLowerCase() + ' class so well that the glass shattered. Your ' + an.name + ' plushie is yours!'
        : c === 0 ? 'Something is trapped inside this frosted glass… Clear a full set of ' + sr.name.toLowerCase() + ' cards in any round to crack it.'
        : 'Clear ' + left + ' more ' + sr.name.toLowerCase() + ' set' + (left === 1 ? '' : 's') + ' to ' + (st + 1 >= 4 ? 'shatter the glass and free the plushie.' : 'break the glass further.')) + '</p>' +
      '<div class="result-grid"><div><small>Functional group</small><b>' + D.fmt(sr.fg) + '</b></div><div><small>General formula</small><b>' + D.fmt(sr.gf) + '</b></div></div>' +
      '<p>Examples: ' + sr.ex.map(function (x) { return '<b>' + D.fmt(x[0]) + '</b> (' + x[1] + ')'; }).join(', ') + '</p>', [fromShelf ? { label: 'Back to shelf', onClick: openShelf } : null, { label: 'OK' }], fromShelf ? { back: openShelf } : null);
  }

  /* ---------------- Orgo-Snap! ----------------
     Unlimited missions: find an everyday item, snap or upload a photo, see the main organic
     compound inside it, then tick its functional groups for bonus marks and bonus hints/shuffles.
     Photos stay on this device: they are only shown on the card and never uploaded or saved. */
  var SNAP = (window.CHEM_EXTRA || {}).snap || [];
  /* PROTOTYPE: chips show the functional group name (as in the Notes) + the group. No alkane chip: alkanes have no functional group. */
  var SNAP_CHIPS = [['hydroxyl', 'Hydroxyl group', '–OH'], ['phenol', 'Phenol group', '[phenol]'], ['carboxylic', 'Carboxyl group', '–COOH'], ['ester', 'Carboalkoxy group', '–COO–'], ['ether', 'Alkoxy group', 'C–O–C'],
    ['aldehyde', 'Carbonyl group', '–CHO'], ['ketone', 'Carbonyl group', 'C=O'], ['alkene', 'Carbon–carbon double bond', 'C=C'], ['alkyne', 'Carbon–carbon triple bond', 'C≡C'], ['arene', 'Benzene ring / phenyl group', '[ring]'],
    ['amine', 'Amino group', '–NH_2'], ['amide', 'Carboxamide group', '–CONH–'], ['haloalkane', 'Halogen', 'C–X'], ['nitrile', 'Cyano group', '–C≡N'], ['acylchloride', 'Acyl chloride group', '–COCl']];
  var FG_CHIP_NAME = { alkene: 'Carbon–carbon double bond', alkyne: 'Carbon–carbon triple bond', alcohol: 'Hydroxyl group', carboxylic: 'Carboxyl group', ester: 'Carboalkoxy group',
    haloalkane: 'Halogen', aldehyde: 'Carbonyl group', ketone: 'Carbonyl group', ether: 'Alkoxy group', acylchloride: 'Acyl chloride group', amide: 'Carboxamide group',
    amine: 'Amino group', nitrile: 'Cyano group', anhydride: 'Anhydride group', arene: 'Benzene ring / phenyl group', phenol: 'Phenol group' };
  var SNAP_NAME = {}; SNAP_CHIPS.forEach(function (c) { SNAP_NAME[c[0]] = c[1]; });
  var SNAP_PTS = { right: 20, wrong: 10, perfect: 20 }, SNAP_BANK_MAX = { hints: 3, shuffles: 2 };
  var snap = { item: null, photo: null, picked: {}, stage: 'mission' };
  function snapStore() { var s = load(); s.snap = s.snap || { done: 0, points: 0, recent: [], bankHints: 0, bankShuffles: 0, tutorial: false }; return s.snap; }
  function renderSnapCard() {
    var st = snapStore();
    $('#snapcard').innerHTML = '<span class="win">' + LB_ART.snap + '</span><b>Orgo-Snap!</b><small>Snap a real item</small>';
    $('#snapcard').onclick = function () { show('snap'); };
  }
  function snapTutorial(then) {   // PROTOTYPE: short looping demo (Vinegar mission) so first-time players see what Orgo-Snap! does
    var steps = [
      ['camera', 'Find it', 'Each mission names an everyday item, like toothpaste or vinegar. Find it at home, then take a photo or upload one. The game checks that it is the right item.'],
      ['flask', 'Discover it', 'A Discovery Card shows the main organic compound inside that item and its structure.'],
      ['tubes', 'Name the groups', 'Tick every functional group you can see in the structure. You get +' + SNAP_PTS.right + ' marks for each right group and −' + SNAP_PTS.wrong + ' for each wrong pick, plus +' + SNAP_PTS.perfect + ' if you get them all.'],
      ['hint', 'Win power-ups', 'Get them all right for +1 hint and +1 shuffle in your next round. Get at least half right for +1 hint. Missions are unlimited!']];
    var vin = SNAP.filter(function (x) { return x.item === 'Vinegar'; })[0];
    var mol = vin ? MV.svg(vin.mol, { width: 200, height: 96, maxBond: 34, title: 'Ethanoic acid structure' }) : '';
    var molHi = vin ? MV.svg(vin.mol, { width: 200, height: 96, maxBond: 34, marks: vin.marks.carboxylic.map(function (a) { return { atoms: a, color: MARK_COLORS[0] }; }), title: 'Ethanoic acid structure, carboxyl group shown' }) : '';
    var bottle = '<svg class="sd-bottle" viewBox="0 0 60 110" aria-hidden="true"><rect x="22" y="2" width="16" height="12" rx="3" fill="#c2412d"/><path d="M24 14h12v12l10 14v62a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6V40l10-14z" fill="#F5EDCF" stroke="#1F4035" stroke-width="3"/>' +
      '<rect x="14" y="54" width="32" height="30" fill="#FBFAEF" stroke="#1F4035" stroke-width="2.5"/><text x="30" y="73" text-anchor="middle" font-size="5.6" font-weight="900" fill="#1F4035" font-family="Nunito,sans-serif">VINEGAR</text></svg>';
    var cap = ['Find the item at home', 'Snap a photo of it', 'See the compound inside', 'Tick its functional group'];
    var demo = '<div class="snap-demo" role="img" aria-label="Demo: the mission asks for vinegar, you photograph the bottle, the Discovery Card shows ethanoic acid, then you tick the carboxyl group for +20 marks.">' +
      '<div class="sd-screen">' +
        '<div class="sd-s sd-1"><div class="eyebrow">Mission</div><b>Find: Vinegar</b>' + bottle + '</div>' +
        '<div class="sd-s sd-2">' + bottle + '<i class="sd-corner c1"></i><i class="sd-corner c2"></i><i class="sd-corner c3"></i><i class="sd-corner c4"></i><span class="sd-shutter">' + ico('camera') + '</span><i class="sd-flash"></i></div>' +
        '<div class="sd-s sd-3"><div class="eyebrow">Discovery Card</div><b>Ethanoic acid</b><small>CH<sub>3</sub>COOH · in vinegar</small><div class="sd-mol">' + mol + '</div></div>' +
        '<div class="sd-s sd-4"><div class="sd-mol">' + molHi + '</div><div class="sd-chip"><span class="sd-tick">✓</span>Carboxyl group –COOH</div><div class="sd-pts">+' + SNAP_PTS.right + ' marks</div></div>' +
      '</div>' +
      '<div class="sd-caps">' + cap.map(function (c, i) { return '<span class="sd-cap sd-c' + (i + 1) + '"><b>' + (i + 1) + '</b>' + c + '</span>'; }).join('') + '</div>' +
      '<div class="sd-dots"><i class="d1"></i><i class="d2"></i><i class="d3"></i><i class="d4"></i></div></div>';
    openModal('<h2>How Orgo-Snap! works</h2>' + demo +
      '<details class="snap-more"><summary>How marks work</summary><ol class="snap-steps">' + steps.map(function (x) { return '<li>' + ico(x[0]) + '<div><b>' + x[1] + '</b><p>' + x[2] + '</p></div></li>'; }).join('') + '</ol></details>' +
      '<p class="small-note">To check that the photo shows the right item, a small copy is sent to Google\'s Gemini AI. Orgo-Go does not save your photos.</p>', [{ label: 'Start my first mission', onClick: then }]);
    $('#modal').classList.add('wide');
  }
  function snapNext() {
    var st = snapStore(), pool = SNAP.filter(function (x) { return st.recent.indexOf(x.item) < 0; });
    if (!pool.length) { st.recent = []; pool = SNAP; }
    snap.item = pool[Math.floor(Math.random() * pool.length)];
    st.recent.push(snap.item.item); if (st.recent.length > 10) st.recent.shift(); save();
    if (snap.photo) URL.revokeObjectURL(snap.photo);
    snap.photo = null; snap.picked = {}; snap.stage = 'mission'; snap.verdict = null;
    renderSnap();
  }
  function renderSnap() { renderSnapInner(); try { warmSnapDecor(); } catch (e) { /* warm-up decoration only */ } }
  function renderSnapInner() {
    var st = snapStore(), it = snap.item, box = $('#snap-body');
    snap.mode = snap.mode || st.mode || 'missions';
    // Snap anything never shows a mission screen (fixes: opening Snap anything sometimes showed a mission)
    if (snap.mode === 'free' && (!snap.stage || snap.stage === 'mission' || snap.stage === 'checking' || ((snap.stage === 'quiz' || snap.stage === 'result') && !it))) { snap.stage = 'free'; snap.free = null; }
    if (snap.mode === 'free' && (snap.stage === 'free' || snap.stage === 'freeChecking' || snap.stage === 'freeInfo')) { renderSnapFree(); return; }
    if (!it) { snapNext(); return; }
    if (snap.stage === 'checking') {
      box.innerHTML = '<div class="card snap-mission snap-checking"><img class="snap-photo" src="' + snap.photo + '" alt="Your photo">' +
        '<div class="spinner" aria-hidden="true"></div><h2>Checking your photo…</h2><p>Is it ' + it.item.toLowerCase() + '?</p>' +
        '<button class="btn small alt" id="snap-cancel">Cancel</button></div>';
      $('#snap-cancel').addEventListener('click', function () { snap.stage = 'mission'; snap.verdict = null; renderSnap(); });
      return;
    }
    if (snap.stage === 'mission') {
      var v = snap.verdict;
      box.innerHTML = snapTabs() + '<button class="link-btn how-top" id="snap-how">How Orgo-Snap! works</button>' + '<div class="card snap-mission"><div class="eyebrow">Mission ' + (st.done + 1) + '</div><h2>Find: ' + it.item + '</h2>' +
        (v && v.status === 'nomatch' ? '<div class="q-feedback snap-nomatch">' + (snap.photo ? '<img class="snap-photo small" src="' + snap.photo + '" alt="">' : '') +
          '<div>Hmm, that looks like <b>' + (v.seen || 'something else').replace(/</g, '') + '</b>, not ' + it.item.toLowerCase() + '. Try another photo, or skip to the next mission.</div></div>' : '') +
        '<p>Look in the ' + it.where + '. Snap it to discover the chemistry inside.</p>' +
        '<div class="snap-btns"><label class="btn">' + ico('camera') + ' Take photo<input type="file" accept="image/*" capture="environment" class="snap-file"></label>' +
        '<label class="btn alt">' + ico('upload') + ' Upload image<input type="file" accept="image/*" class="snap-file"></label></div>' +
        '<button class="btn small alt" id="snap-skip">Next mission</button>' +
        '<p class="small-note">A small copy of your photo is sent to Google\'s Gemini AI only to check the item. Orgo-Go does not save your photos.</p></div>';
      box.querySelectorAll('.snap-file').forEach(function (inp) {
        inp.addEventListener('change', function () {
          var f = inp.files && inp.files[0]; if (!f) return;
          if (!/^image\//.test(f.type)) { toast('Please choose an image'); return; }
          if (snap.photo) URL.revokeObjectURL(snap.photo);
          snap.photo = URL.createObjectURL(f); snap.verdict = null; sfx.pick();
          if (!window.OrgoVision || !OrgoVision.available()) { snap.verdict = { status: 'unavailable' }; snap.stage = 'quiz'; renderSnap(); return; }
          snap.stage = 'checking'; renderSnap();
          var want = snap.item;
          OrgoVision.check(f, want.item).then(function (v) {
            if (snap.item !== want || snap.stage !== 'checking') return;     // player moved on
            snap.verdict = v;
            if (v.status === 'nomatch') { snap.stage = 'mission'; sfx.bad(); }
            else { snap.stage = 'quiz'; if (v.status === 'match') sfx.match(); }
            renderSnap();
          });
        });
      });
      bindSnapTabs();
      $('#snap-skip').addEventListener('click', function () { sfx.pick(); snapNext(); });
      $('#snap-how').addEventListener('click', function () { snapTutorial(function () {}); });
      return;
    }
    var done = snap.stage === 'result', res = snap.result;
    var marks = [];
    if (done) it.groups.forEach(function (g, gi) { (it.marks[g] || []).forEach(function (a) { marks.push({ atoms: a, color: MARK_COLORS[gi % MARK_COLORS.length] }); }); });
    var big = it.mol.a.length > 16;
    var vv = snap.verdict, badge = it.ai ? '<span class="verified ai">AI identified · structure, formula and groups checked by RDKit</span>'
      : vv && vv.status === 'match' ? '<span class="verified">' + ico('check') + ' Photo checked: it\'s ' + it.item.toLowerCase() + '</span>'
      : vv && vv.status === 'unavailable' ? '<span class="verified off">Photo not checked (offline or busy) – accepted</span>' : '';
    var html;
    if (!done) {
      html = '<div class="card discovery"><div class="eyebrow">Discovery card · ' + it.item + '</div>' + badge +
        '<div class="disc-top">' + (snap.photo ? '<img class="snap-photo" src="' + snap.photo + '" alt="Your photo of ' + it.item + '">' : '') +
        '<div><small>Main organic compound</small><h2>' + it.compound + '</h2><div class="disc-formula">' + D.fmt(it.formula.replace(/(\d+)/g, '_{$1}')) + '</div></div></div>' +
        (it.ai && it.role ? '<p class="disc-role">' + esc(it.role) + '</p>' : '') +
        '<div class="mol-box">' + MV.svg(it.mol, { width: 340, height: big ? 220 : 170, maxBond: big ? 30 : 44, marks: marks, title: it.compound + ' structure' }) + '<small>2D structural formula</small></div>' +
        '<h3 class="snap-q">Which functional groups are in this structure? Tick all.</h3><p class="small-note snap-none">No functional group? Tick nothing and press Submit.</p><div class="chips" id="snap-chips">' +
        SNAP_CHIPS.map(function (c) { return '<button class="chip' + (snap.picked[c[0]] ? ' on' : '') + '" data-g="' + c[0] + '"><b>' + c[1] + '</b><small>' + D.fmt(c[2]) + '</small></button>'; }).join('') + '</div>' +
        '<div class="btns"><button class="btn" id="snap-submit">Submit</button></div>';
    } else {
      /* PROTOTYPE: the result is split into pages (tabs + Next button), so nothing is hidden below the fold */
      var e = (it.ai ? it.ecoInfo : ECO[it.item]) || {};
      var pages = [['answer', 'Answer'], e.tf || (e.fun && e.fun.length) ? ['fun', e.tf ? 'Quiz' : 'Fun fact'] : null, e.eco ? ['eco', 'How green?'] : null, e.compare ? ['compare', 'Compare'] : null, e.compare && e.compare.why && e.compare.why.length ? ['why', 'Why?'] : null, it.ai && it.extrasPending ? ['wait', 'More…'] : null, it.ai && !it.extrasPending && !it.ecoInfo ? ['wait', 'How green?'] : null].filter(Boolean);
      if (snap.page === 'wait' && !it.extrasPending && it.ecoInfo) snap.page = 'fun';
      var pi = 0; pages.forEach(function (p, i) { if (p[0] === snap.page) pi = i; }); snap.page = pages[pi][0];
      var body = '';
      if (snap.page === 'answer') {
        var rel = SNAP_CHIPS.filter(function (c) { return it.groups.indexOf(c[0]) >= 0 || snap.picked[c[0]]; });
        body = '<div class="snap-score"><b>+' + res.points + '</b> bonus marks' + (res.reward ? '<span>' + res.reward + '</span>' : '') + '</div>' +
          '<div class="mol-box small">' + MV.svg(it.mol, { width: 340, height: big ? 190 : 150, maxBond: big ? 28 : 40, marks: marks, title: it.compound + ' structure' }) + '</div>' +
          '<div class="chips compact">' + rel.map(function (c) {
            var inIt = it.groups.indexOf(c[0]) >= 0, p = !!snap.picked[c[0]], cls = inIt && p ? 'right' : inIt ? 'missed' : 'bad';
            return '<div class="chip ' + cls + '"><b>' + c[1] + '</b><small>' + (cls === 'right' ? '✓ right' : cls === 'missed' ? 'missed' : 'not here') + '</small></div>'; }).join('') + '</div>' +
          '<ul class="boss-legend">' + (it.groups.length ? '' : '<li><div><b>No functional group</b> – only C–C single bonds' + (snap.picked && Object.keys(snap.picked).some(function (k) { return snap.picked[k]; }) ? '' : ' ✓') + '</div></li>') + it.groups.map(function (g, gi) { return '<li><i style="background:' + MARK_COLORS[gi % MARK_COLORS.length] + '"></i><div><b>' + SNAP_NAME[g] + '</b> – ' + D.fmt((it.facts || {})[g] || FC_WHY[g === 'hydroxyl' ? 'alcohol' : g] || '') + '</div></li>'; }).join('') + '</ul>';
      } else if (snap.page === 'fun') {
        var tf = e.tf, facts = Array.isArray(e.fun) ? e.fun : [e.fun];
        if (tf) {
          var ans = snap.tfAns, got = ans != null && ans === tf.a;
          body = '<div class="pg-tf' + (ans != null ? ' done ' + (got ? 'ok' : 'no') : '') + '"><div class="tf-tag">True or false?</div><p class="tf-q">' + esc(tf.q) + '</p>' +
            (ans == null ? '<div class="tf-btns"><button class="tf-b t" data-tf="1">' + ico('check') + ' True</button><button class="tf-b f" data-tf="0">✕ False</button></div>' :
            '<div class="tf-reveal"><div class="tf-verdict">' + (got ? '🎉 Correct!' : 'Not quite!') + ' It\'s <b>' + (tf.a ? 'TRUE' : 'FALSE') + '</b></div><p>' + esc(tf.why || facts[0] || '') + '</p></div>') + '</div>' +
            (ans != null && it.ai && it.role ? '<p class="pg-role"><b>In ' + esc(it.item.toLowerCase()) + ':</b> ' + esc(it.role) + '</p>' : '');
        } else {
          body = '<div class="pg-fun"><div class="pg-fun-ico">' + ico('star') + '</div><h3>Did you know?</h3>' + facts.map(function (f) { return '<p>' + esc(f) + '</p>'; }).join('') + '</div>';
        }
      } else if (snap.page === 'eco') {
        var L = ['low', 'medium', 'high'], k = Math.max(0, L.indexOf(e.eco.level)), ee = e.eco;
        var FROM = { plant: ['🌿', 'Plants', 'g'], ferment: ['🦠', 'Microbes (fermentation)', 'g'], animal: ['🐄', 'Animals', 'g'], lab: ['🏭', 'Made in a factory', 'a'], oil: ['🛢️', 'Crude oil', 'r'] };
        var DECAY = { days: ['Days to weeks', 1, 'g'], months: ['Months', 2, 'a'], years: ['Years to decades', 3, 'r'], centuries: ['Hundreds of years', 4, 'r'] };
        var HARM = { low: ['Low', 1, 'g'], medium: ['Some', 2, 'a'], high: ['High', 3, 'r'] };
        var rows = '';
        if (ee.from) rows += '<div class="ep-row"><div class="ep-ico">' + FROM[ee.from][0] + '</div><div class="ep-t"><small>Made from</small><b class="c-' + FROM[ee.from][2] + '">' + FROM[ee.from][1] + '</b></div></div>';
        if (ee.decay) rows += '<div class="ep-row"><div class="ep-ico">⏳</div><div class="ep-t"><small>Breaks down in nature in</small><b class="c-' + DECAY[ee.decay][2] + '">' + DECAY[ee.decay][0] + '</b>' +
          '<div class="ep-bar">' + [1, 2, 3, 4].map(function (i) { return '<i class="' + (i <= DECAY[ee.decay][1] ? 'on c-' + DECAY[ee.decay][2] : '') + '"></i>'; }).join('') + '</div><div class="ep-scale"><span>days</span><span>centuries</span></div></div></div>';
        if (ee.harm) rows += '<div class="ep-row"><div class="ep-ico">🐟</div><div class="ep-t"><small>Harm to wildlife</small><b class="c-' + HARM[ee.harm][2] + '">' + HARM[ee.harm][0] + '</b>' +
          '<div class="ep-bar three">' + [1, 2, 3].map(function (i) { return '<i class="' + (i <= HARM[ee.harm][1] ? 'on c-' + HARM[ee.harm][2] : '') + '"></i>'; }).join('') + '</div></div></div>';
        body = '<div class="pg-eco eco-' + ee.level + '"><h3>How green is ' + esc(it.compound.replace(/\s*\(.*\)$/, '')) + '?</h3>' +
          '<div class="eco-meter">' + L.map(function (l, i) { return '<div class="em-seg em-' + l + (i === k ? ' on' : '') + '"><span>' + ECO_LV[l][0] + '</span></div>'; }).join('') + '</div>' +
          '<div class="eco-pin" style="left:' + (k * 33.33 + 16.67) + '%">▲</div>' +
          (rows ? '<div class="eco-profile">' + rows + '</div>' : '') +
          '<details class="eco-more"' + (rows ? '' : ' open') + '><summary>Tell me more</summary><p>' + esc(ee.text) + '</p></details>' +
          (it.ai ? '<p class="small-note">AI estimate – double-check with your lecturer.</p>' : '') + '</div>';
      } else if (snap.page === 'wait') {
        body = it.extrasPending ? '<div class="pg-wait"><div class="spinner" aria-hidden="true"></div><h3>Getting the quiz and eco info…</h3><p>Almost ready – this page fills in by itself.</p></div>' :
          '<div class="pg-wait"><h3>Couldn\'t load the eco info</h3><p>The AI didn\'t send the quiz, fun facts and how-green info this time.</p>' +
          (it.extrasErr ? '<small class="ai-reason">Reason: ' + esc(it.extrasErr) + '</small>' : '') + '<div class="btns"><button class="btn" id="eco-retry">Try again</button></div></div>';
      } else if (snap.page === 'why') {
        body = '<div class="pg-why"><h3>' + esc(e.compare.title) + '</h3><ul>' + e.compare.why.map(function (w) { return '<li>' + (it.ai ? esc(w) : w) + '</li>'; }).join('') + '</ul></div>';
      } else {
        var c = e.compare, lvA = ['low', 'medium', 'high'].indexOf(c.a.eco), lvB = ['low', 'medium', 'high'].indexOf(c.b.eco);
        var greener = lvA === lvB ? null : lvA < lvB ? 'a' : 'b', gp = snap.greenPick;
        body = (gp && greener ? greenReward(gp === greener, greener) : '<div class="green-q">' + (greener ? '<b>Which one is greener?</b> Tap A or B.' : 'These two have about the same impact.') + '</div>') +
          compareHtml({ title: c.title, a: c.a, b: c.b }, it.ai, { pick: greener && !gp, greener: greener, picked: gp });
      }
      var last = pi === pages.length - 1, nextLbl = last ? (snap.mode === 'free' ? 'Snap something else' : 'Next mission') : 'Next: ' + pages[pi + 1][1] + ' →';
      html = '<div class="card discovery result-pager"><div class="rp-head">' + (snap.photo ? '<img class="snap-photo tiny" src="' + snap.photo + '" alt="">' : '') +
        '<div><div class="eyebrow">' + esc(it.item) + '</div><b>' + it.compound + '</b> <span class="disc-formula">' + D.fmt(it.formula.replace(/(\d+)/g, '_{$1}')) + '</span></div></div>' +
        '<div class="rp-tabs" role="tablist">' + pages.map(function (p, i) { return '<button role="tab" data-pg="' + p[0] + '" class="' + (i === pi ? 'on' : '') + (i < pi ? ' seen' : '') + '"><i>' + (i + 1) + '</i>' + p[1] + '</button>'; }).join('') + '</div>' +
        '<div class="rp-body">' + body + '</div>' +
        '<div class="rp-nav">' + (pi > 0 ? '<button class="btn alt" id="rp-back">← Back</button>' : '<span></span>') + '<button class="btn" id="' + (last ? 'snap-next' : 'rp-next') + '">' + nextLbl + '</button></div>';
      snap.pages = pages.map(function (p) { return p[0]; });
    }
    box.innerHTML = snapTabs() + html + '</div>';
    bindSnapTabs();
    var er = $('#eco-retry'); if (er) er.addEventListener('click', function () { sfx.pick(); if (snap.item && snap.item.loadExtras) { snap.item.loadExtras(); renderSnap(); } });
    if (!done) {
      $('#snap-chips').addEventListener('click', function (e) {
        var c = e.target.closest('.chip'); if (!c) return;
        var g = c.getAttribute('data-g'); snap.picked[g] = !snap.picked[g]; c.classList.toggle('on', snap.picked[g]); sfx.pick();
      });
      $('#snap-submit').addEventListener('click', snapSubmit);
    } else {
      var go = function (pg) { sfx.pick(); snap.page = pg; renderSnap(); window.scrollTo(0, 0); var sc = $('#screen-snap .scroll'); if (sc) sc.scrollTop = 0; };
      box.querySelectorAll('[data-pg]').forEach(function (b) { b.addEventListener('click', function () { go(b.getAttribute('data-pg')); }); });
      var nb = $('#rp-next'), bb = $('#rp-back'), ci = snap.pages.indexOf(snap.page);
      if (nb) nb.addEventListener('click', function () { go(snap.pages[ci + 1]); });
      if (bb) bb.addEventListener('click', function () { go(snap.pages[ci - 1]); });
      box.querySelectorAll('[data-tf]').forEach(function (b) { b.addEventListener('click', function () {
        var e2 = it.ai ? it.ecoInfo : ECO[it.item], a2 = b.getAttribute('data-tf') === '1';
        snap.tfAns = a2; if (a2 === e2.tf.a) sfx.match(); else sfx.bad(); renderSnap(); }); });
      box.querySelectorAll('[data-gp]').forEach(function (b) { b.addEventListener('click', function () {
        var e2 = it.ai ? it.ecoInfo : ECO[it.item], c2 = e2.compare, L2 = ['low', 'medium', 'high'];
        var gr = L2.indexOf(c2.a.eco) < L2.indexOf(c2.b.eco) ? 'a' : 'b', pk = b.getAttribute('data-gp');
        snap.greenPick = pk;
        if (pk === gr) { var bk = bank(); bk.green = (bk.green || 0) + 1; bk.earned += GREEN_COINS; save(); sfx.win(); } else sfx.bad();
        renderSnap(); }); });
    }
    if (done && $('#snap-next')) $('#snap-next').addEventListener('click', function () { sfx.pick(); snap.page = 'answer'; if (snap.mode === 'free') { snap.stage = 'free'; snap.free = null; if (snap.photo) URL.revokeObjectURL(snap.photo); snap.photo = null; renderSnap(); } else snapNext(); window.scrollTo(0, 0); $('#screen-snap .scroll').scrollTop = 0; });
  }
  function snapSubmit() {
    var it = snap.item, sel = Object.keys(snap.picked).filter(function (g) { return snap.picked[g]; });
    it.groups = it.groups.filter(function (g) { return g !== 'alkane'; });   // alkane is not a functional group
    if (!sel.length && it.groups.length) { toast('Tick at least one functional group'); return; }
    var right = sel.filter(function (g) { return it.groups.indexOf(g) >= 0; }).length, wrong = sel.length - right;
    var perfect = right === it.groups.length && !wrong;
    var points = Math.max(0, right * SNAP_PTS.right - wrong * SNAP_PTS.wrong + (perfect ? SNAP_PTS.perfect : 0));
    var st = snapStore(), reward = '';
    if (perfect) {
      var h = st.bankHints < SNAP_BANK_MAX.hints, sh = st.bankShuffles < SNAP_BANK_MAX.shuffles;
      if (h) st.bankHints++; if (sh) st.bankShuffles++;
      reward = h || sh ? 'All right! ' + [h ? '+1 hint' : '', sh ? '+1 shuffle' : ''].filter(Boolean).join(' and ') + ' for your next round' : 'All right! (Your power-up bank is full)';
    } else if (right * 2 >= it.groups.length) {
      if (st.bankHints < SNAP_BANK_MAX.hints) { st.bankHints++; reward = right + ' of ' + it.groups.length + ' right: +1 hint for your next round'; }
      else reward = right + ' of ' + it.groups.length + ' right';
    } else reward = right + ' of ' + it.groups.length + ' right – check the circled groups';
    if (it.ai) st.freeDone = (st.freeDone || 0) + 1; else st.done++;
    st.points += points; load().xp += points; save();
    var SNAP_CLASS = { hydroxyl: 'alcohol' };
    sel.concat(it.groups).filter(function (g, i, a) { return a.indexOf(g) === i; }).forEach(function (g) {
      studyRec('snap', SNAP_CLASS[g] || g, sel.indexOf(g) >= 0 && it.groups.indexOf(g) >= 0);
    });
    snap.result = { points: points, reward: reward }; snap.stage = 'result'; snap.page = 'answer'; snap.tfAns = null; snap.greenPick = null;
    if (perfect) sfx.win(); else if (right) sfx.match(); else sfx.bad();
    renderSnap();
  }
  /* ---------------- PROTOTYPE: Orgo-Snap! modes, eco score, fun facts and compare cards ---------------- */
  var ECO = window.SNAP_ECO || {};
  var ECO_LV = { low: ['Low impact', 'leaf'], medium: ['Some concern', 'warn'], high: ['High impact', 'warn'] };
  function snapTabs() {
    return '<div class="seg snap-modes" id="snap-modes" role="tablist">' + [['missions', ico('flask') + ' Missions'], ['free', ico('camera') + ' Snap anything']].map(function (m) {
      return '<button role="tab" data-smode="' + m[0] + '" class="' + (snap.mode === m[0] ? 'on' : '') + '">' + m[1] + '</button>'; }).join('') + '</div>';
  }
  function bindSnapTabs() {
    var t = $('#snap-modes'); if (!t) return;
    t.addEventListener('click', function (e) {
      var b = e.target.closest('[data-smode]'); if (!b) return;
      var m = b.getAttribute('data-smode'); if (m === snap.mode) return;
      sfx.pick(); snap.mode = m; snapStore().mode = m; save();
      if (snap.photo) URL.revokeObjectURL(snap.photo);
      snap.photo = null; snap.verdict = null; snap.picked = {};
      if (m === 'free') { snap.stage = 'free'; snap.free = null; } else snapNext();
      renderSnap();
    });
  }
  function ecoBadge(level, ai) {
    var x = ECO_LV[level] || ECO_LV.medium;
    return '<span class="eco-badge eco-' + (ECO_LV[level] ? level : 'medium') + '">' + (level === 'low' ? ECO_LEAF : ECO_WARN) + x[0] + (ai ? ' <small>AI estimate</small>' : '') + '</span>';
  }
  var ECO_LEAF = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z"/><path d="M5 19l7-7"/></svg>';
  var ECO_WARN = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/></svg>';
  function ecoBlock(it) {
    var e = it.ai ? it.ecoInfo : ECO[it.item];
    if (!e || !e.eco) return '';
    var html = '';
    if (e.fun && e.fun.length) html += '<div class="fun-fact"><div class="ff-head">' + ico('star') + ' Fun fact' + (it.ai && e.fun.length > 1 ? 's' : '') + '</div>' +
      (Array.isArray(e.fun) ? e.fun : [e.fun]).map(function (f) { return '<p>' + esc(f) + '</p>'; }).join('') + '</div>';
    if (e.eco) html += '<div class="eco-card eco-' + e.eco.level + '"><div class="eco-head"><b>Sustainability</b>' + ecoBadge(e.eco.level, it.ai) + '</div><p>' + esc(e.eco.text) + '</p></div>';
    if (e.compare) html += compareHtml(e.compare, it.ai);
    if (it.ai) html += '<p class="small-note">Fun facts, sustainability and the comparison were written by AI for this photo – double-check important facts with your lecturer.</p>';
    return html;
  }
  var GREEN_COINS = 5;
  function greenReward(ok, greener) {
    var g = bank().green || 0, stg = LB.greenStage(g), nxt = LB.GREEN_STAGES.filter(function (t) { return t > g; })[0];
    return '<div class="green-reward' + (ok ? ' ok' : '') + '"><div class="gr-plant">' + LB.plantSvg(Math.max(1, stg)) + '</div><div>' +
      '<div class="gr-title">' + (ok ? '🎉 Yes! ' : 'Not this time – ') + 'Product <b>' + greener.toUpperCase() + '</b> is greener.</div>' +
      (ok ? '<b>+1 green point · +' + GREEN_COINS + ' coins</b><p>Your lab plant ' + (stg ? 'is now: <b>' + LB.GREEN_NAMES[stg] + '</b>' : 'is growing') + '.' : '<b>No green point this time</b><p>Your lab plant: <b>' + (LB.GREEN_NAMES[stg] || 'not planted yet') + '</b>.') +
      (nxt ? ' ' + (nxt - g) + ' more to grow.' : ' Fully grown!') + '</p></div></div>';
  }
  function compareHtml(c, ai, o) {
    o = o || {};
    function side(x, k) {
      var big = x.mol && x.mol.a.length > 14, kk = k.toLowerCase();
      var cls = o.pick ? ' pickable' : o.greener ? (kk === o.greener ? ' winner' : ' loser') + (kk === o.picked ? ' chosen' : '') : '';
      return '<div class="cmp-side' + cls + '"' + (o.pick ? ' data-gp="' + kk + '" role="button" tabindex="0"' : '') + '>' + (o.greener && kk === o.greener && !o.pick ? '<div class="cmp-win">🌿 Greener</div>' : '') + '<div class="cmp-tag">' + k + '</div><b class="cmp-prod">' + esc(x.product) + '</b>' +
        '<div class="cmp-comp">' + esc(x.compound) + (x.formula ? ' · <span>' + D.fmt(x.formula.replace(/(\d+)/g, '_{$1}')) + '</span>' : '') + '</div>' +
        (x.mol ? '<div class="cmp-mol">' + MV.svg(x.mol, { width: 220, height: big ? 150 : 120, maxBond: big ? 22 : 30, title: x.compound }) + '</div>' : '') +
        (x.groups && x.groups.length ? '<div class="cmp-groups">' + x.groups.map(function (g) { return '<span>' + SNAP_NAME[g] + '</span>'; }).join('') + '</div>' : '') +
        (o.pick ? '<div class="cmp-tap">Tap to choose</div>' : ecoBadge(x.eco, ai)) + '</div>';
    }
    return '<div class="compare-card"><div class="eyebrow">Compare</div><h3>' + esc(c.title) + '</h3><div class="cmp-row">' + side(c.a, 'A') + '<div class="cmp-vs">VS</div>' + side(c.b, 'B') + '</div>' +
      (c.why && c.why.length ? '<h4>Why the difference?</h4><ul class="cmp-why">' + c.why.map(function (w) { return '<li>' + (ai ? esc(w) : w) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
  }
  /* RDKit: check a SMILES from the AI and turn it into what the Discovery card needs (formula, groups, picture, circles) */
  var FREE_SMARTS = {
    alkene: ['[C;!a]=[C;!a]', [0, 1]], alkyne: ['C#C', [0, 1]], carboxylic: ['[CX3](=O)[OX2H1]', [0, 1, 2]],
    ester: ['[#6,#1;!$([#6]=O)]~[CX3](=O)[OX2H0][#6]', [1, 2, 3]], haloalkane: ['[#6;!$(C=O)][F,Cl,Br,I]', [1]],
    aldehyde: ['[CX3;H1,H2;!$(C[O,N,Cl,Br,F;!$(*=*)])]=O', [0, 1]], ketone: ['[#6][CX3](=O)[#6]', [1, 2]],
    ether: ['[OD2;!$(O[#6]=O)]([#6])[#6]', [0]], acylchloride: ['[CX3](=O)Cl', [0, 1, 2]], amide: ['[CX3](=O)[NX3]', [0, 1, 2]],
    amine: ['[NX3;!$(N[#6]=O);!$(N#*)]', [0]], nitrile: ['C#N', [0, 1]], hydroxyl: ['[OX2H][#6;!a;!$(C=O)]', [0]],
    arene: ['c1ccccc1', [0, 1, 2, 3, 4, 5]], phenol: ['[OX2H]c1ccccc1', [0, 1, 2, 3, 4, 5, 6]] };
  function arr(js) { try { var a = JSON.parse(js || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function freeMol(R, smi) {
    if (!smi) return null;
    var m = R.get_mol(String(smi).trim()); if (!m || !m.is_valid()) { if (m) m.delete(); return null; }
    try {
      var J = JSON.parse(m.get_json()), j = J.molecules[0], d = J.defaults;
      var Z = { 6: 'C', 7: 'N', 8: 'O', 9: 'F', 15: 'P', 16: 'S', 17: 'Cl', 35: 'Br', 53: 'I', 1: 'H', 11: 'Na', 19: 'K' };
      var atoms = j.atoms.map(function (a) { return { el: Z[a.z != null ? a.z : d.atom.z] || '?', h: a.impHs || 0, chg: a.chg || 0 }; });
      if (atoms.length > 60 || !atoms.some(function (a) { return a.el === 'C'; })) { m.delete(); return null; }
      var cnt = {}; atoms.forEach(function (a) { cnt[a.el] = (cnt[a.el] || 0) + 1; if (a.h) cnt.H = (cnt.H || 0) + a.h; });
      var keys = ['C', 'H'].concat(Object.keys(cnt).filter(function (k) { return k !== 'C' && k !== 'H'; }).sort());
      var formula = keys.filter(function (k) { return cnt[k]; }).map(function (k) { return k + (cnt[k] > 1 ? cnt[k] : ''); }).join('');
      // 2D picture: coordinates from a fresh molblock (kekulised)
      m.set_new_coords && m.set_new_coords(true);
      var mb = m.get_molblock().split('\n'), na = +mb[3].slice(0, 3), nbd = +mb[3].slice(3, 6), A = [], B = [];
      for (var i = 0; i < na; i++) { var L = mb[4 + i]; A.push([+L.slice(0, 10), -(+L.slice(10, 20)), L.slice(31, 34).trim(), atoms[i] ? atoms[i].h : 0]); }
      for (i = 0; i < nbd; i++) { var Lb = mb[4 + na + i]; B.push([+Lb.slice(0, 3) - 1, +Lb.slice(3, 6) - 1, Math.min(3, +Lb.slice(6, 9) || 1)]); }
      if (B.length) {   // scale so bonds are 1 unit long
        var bl = B.reduce(function (s, b) { var p = A[b[0]], q = A[b[1]]; return s + Math.sqrt((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1])); }, 0) / B.length || 1;
        A.forEach(function (a) { a[0] = +(a[0] / bl).toFixed(2); a[1] = +(a[1] / bl).toFixed(2); });
      }
      // functional groups, with the same rules as the mission items
      var allC = atoms.every(function (a) { return a.el === 'C'; }) && B.every(function (b) { return b[2] === 1; });
      var groups = [], marks = {};
      if (allC) groups = [];   // alkane: no functional group
      else {
        var ohRing = {};
        var qo = R.get_qmol('[OX2H]c'); arr(m.get_substruct_matches(qo)).forEach(function (x) { ohRing[x.atoms[1]] = 1; }); qo.delete();
        SNAP_CHIPS.forEach(function (c) {
          var k = c[0], sm = FREE_SMARTS[k]; if (!sm) return;
          var q = R.get_qmol(sm[0]), ms = arr(m.get_substruct_matches(q)); q.delete();
          if (k === 'arene') ms = ms.filter(function (x) { return !x.atoms.some(function (a) { return ohRing[a]; }); });
          if (!ms.length) return;
          groups.push(k); marks[k] = [];
          ms.forEach(function (x) { var at = sm[1].map(function (i) { return x.atoms[i]; }).filter(function (v) { return v != null; }).sort(function (a, b) { return a - b; });
            if (!marks[k].some(function (y) { return y.join() === at.join(); })) marks[k].push(at); });
        });
      }
      m.delete();
      return { formula: formula, groups: groups, marks: marks, mol: { a: A, b: B } };
    } catch (e) { m.delete(); return null; }
  }
  function lv(x) { x = String(x || '').toLowerCase(); return ECO_LV[x] ? x : 'medium'; }
  function renderSnapFree() {
    var box = $('#snap-body'), st = snapStore(), f = snap.free;
    if (snap.stage === 'freeChecking') {
      box.innerHTML = snapTabs() + '<div class="card snap-mission snap-checking"><img class="snap-photo" src="' + snap.photo + '" alt="Your photo">' +
        '<div class="spinner" aria-hidden="true"></div><h2>Finding the chemistry…</h2><p>Working out what this is and its main organic compound. Usually a few seconds.</p>' +
        '<button class="btn small alt" id="snap-cancel">Cancel</button></div>';
      bindSnapTabs();
      $('#snap-cancel').addEventListener('click', function () { snap.stage = 'free'; snap.free = null; renderSnap(); });
      return;
    }
    if (snap.stage === 'freeInfo') {   // AI found the item, but its SMILES did not pass RDKit: show the facts only, no quiz
      box.innerHTML = snapTabs() + '<div class="card discovery"><div class="eyebrow">Discovery card · ' + esc(f.item) + '</div><span class="verified off">AI identified · structure could not be checked, so no quiz this time</span>' +
        '<div class="disc-top">' + (snap.photo ? '<img class="snap-photo" src="' + snap.photo + '" alt="">' : '') + '<div><small>Main organic compound</small><h2>' + esc(f.compound) + '</h2></div></div>' +
        (f.role ? '<p>' + esc(f.role) + '</p>' : '') + (f.extrasPending ? '<p class="small-note">Getting fun facts and eco info…</p>' : ecoBlock({ ai: true, ecoInfo: f.ecoInfo })) +
        '<div class="btns"><button class="btn" id="snap-again">Snap something else</button></div></div>';
      bindSnapTabs();
      $('#snap-again').addEventListener('click', function () { snap.stage = 'free'; snap.free = null; renderSnap(); });
      return;
    }
    var msg = f && f.msg ? '<div class="q-feedback snap-nomatch">' + (snap.photo ? '<img class="snap-photo small" src="' + snap.photo + '" alt="">' : '') + '<div>' + f.msg + '</div></div>' : '';
    if (window.OrgoVision && OrgoVision.warmFree) OrgoVision.warmFree();
    if (window.OrgoDraw) OrgoDraw.load().catch(function () {});
    box.innerHTML = snapTabs() + '<div class="card snap-mission free-mission"><div class="eyebrow">Snap anything · ' + (st.freeDone || 0) + ' found</div><h2>What\'s in it?</h2>' + msg +
      '<p>Take a photo of <b>anything</b> around you – food, drinks, cosmetics, medicine, plastics, cleaning products – and discover its main organic compound, fun facts and how green it is.</p>' +
      '<div class="snap-btns"><label class="btn">' + ico('camera') + ' Take photo<input type="file" accept="image/*" capture="environment" class="snap-file"></label>' +
      '<label class="btn alt">' + ico('upload') + ' Upload image<input type="file" accept="image/*" class="snap-file"></label></div>' +
      '<p class="small-note">A small copy of your photo is sent to Google\'s Gemini AI to identify it. Orgo-Go does not save your photos. ' +
      'For items in our mission list you get our checked Discovery card; for anything else the AI names the compound and RDKit checks its structure and groups.</p></div>';
    bindSnapTabs();
    box.querySelectorAll('.snap-file').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var file = inp.files && inp.files[0]; if (!file) return;
        if (!/^image\//.test(file.type)) { toast('Please choose an image'); return; }
        if (snap.photo) URL.revokeObjectURL(snap.photo);
        snap.photo = URL.createObjectURL(file); sfx.pick();
        if (!window.OrgoVision || !OrgoVision.available() || !OrgoVision.identify) { snap.free = { msg: 'Snap anything needs an internet connection. Try again when you\'re online.' }; renderSnap(); return; }
        snap.stage = 'freeChecking'; snap.free = null; renderSnap();
        var token = snap.photo;
        Promise.all([OrgoVision.identify(file, SNAP.map(function (x) { return x.item; })), OrgoDraw.load().catch(function () { return null; })]).then(function (r) {
          if (snap.photo !== token || snap.stage !== 'freeChecking') return;
          freeResult(r[0], r[1]);
        });
      });
    });
  }
  function freeResult(v, R) {
    if (!v || v.status !== 'ok') { snap.stage = 'free'; snap.free = { msg: 'Couldn\'t get an answer from the AI just now. Try again in a moment.' +
      (v && v.reason ? '<small class="ai-reason">Reason: ' + esc(v.reason) + '</small>' : '') }; sfx.bad(); renderSnap(); return; }
    if (!v.found) { snap.stage = 'free'; snap.free = { msg: 'Hmm, that looks like <b>' + esc(v.seen || 'something') + '</b>. I couldn\'t find an organic compound in it (metal, glass, stone and water have none). Try something else – or take a clearer, closer photo.' }; sfx.bad(); renderSnap(); return; }
    var known = SNAP.filter(function (x) { return x.item === v.known; })[0];
    snap.picked = {}; snap.result = null;
    if (known) {   // one of our checked mission items: use its verified card
      snap.item = known; snap.verdict = { status: 'match' }; snap.stage = 'quiz'; sfx.match(); renderSnap(); return;
    }
    var main = R ? freeMol(R, v.smiles) : null;
    var holder = main ? { ai: true, item: v.item || 'your item', compound: v.compound || 'Main compound', formula: main.formula, groups: main.groups, marks: main.marks, mol: main.mol,
      facts: {}, ecoInfo: null, extrasPending: true, role: v.role } : { item: v.item, compound: v.compound, role: v.role, ecoInfo: null, extrasPending: true };
    var tries = 0;
    holder.loadExtras = function () {   // quiz, fun facts, eco info and the comparison; tried twice by itself, then a Try again button
      holder.extrasPending = true; holder.extrasErr = null; tries++;
      OrgoVision.extras(v.item || '', v.compound || '', v.smiles || '').then(function (x) {
        if (x && x.status === 'ok') { try { holder.ecoInfo = freeExtras(x, v, main, R); } catch (e) { x = { status: 'bad', reason: 'odd answer from the AI' }; } }
        if (!holder.ecoInfo && tries < 2) { holder.loadExtras(); return; }
        holder.extrasPending = false;
        if (!holder.ecoInfo) holder.extrasErr = (x && x.reason) || 'no answer';
        if (snap.item === holder || snap.free === holder) renderSnap();
      });
    };
    holder.loadExtras();
    if (!main) { snap.free = holder; snap.stage = 'freeInfo'; sfx.match(); renderSnap(); return; }
    snap.item = holder; snap.verdict = null; snap.stage = 'quiz'; sfx.match(); renderSnap();
  }
  function freeExtras(x, v, main, R) {
    var pick = function (s, list) { s = String(s || '').toLowerCase(); return list.indexOf(s) >= 0 ? s : null; };
    var info = { fun: (x.fun || []).slice(0, 2), eco: { level: lv(x.eco_level), text: x.eco_text || '', from: pick(x.eco_from, ['plant', 'ferment', 'oil', 'lab', 'animal']),
      decay: pick(x.eco_decay, ['days', 'months', 'years', 'centuries']), harm: pick(x.eco_harm, ['low', 'medium', 'high']) } };
    if (x.tf_statement && typeof x.tf_answer === 'boolean') info.tf = { q: x.tf_statement, a: x.tf_answer, why: x.tf_explain || '' };
    if (x.alt_product && x.alt_compound && R && main) {
      var alt = freeMol(R, x.alt_smiles);
      if (alt) info.compare = { title: (v.item || 'This item') + ' or ' + x.alt_product + '?', why: (x.alt_why || []).slice(0, 3),
        a: { product: v.item, compound: v.compound, formula: main.formula, groups: main.groups, mol: main.mol, eco: lv(x.eco_level) },
        b: { product: x.alt_product, compound: x.alt_compound, formula: alt.formula, groups: alt.groups, mol: alt.mol, eco: lv(x.alt_eco_level) } };
    }
    return info;
  }
  function openSnap() {
    var st = snapStore();
    snap.mode = st.mode || snap.mode || 'missions';
    if (snap.mode === 'missions' && !snap.item) snapNext(); else renderSnap();
    if (!st.tutorial) { st.tutorial = true; save(); snapTutorial(function () {}); }
  }

  /* ---------------- Draw It! ----------------
     A question asks for an organic structure. The player draws it, then takes a photo or uploads a screenshot.
     Gemini (OrgoVision.readDrawing) turns the drawing into SMILES; OrgoDraw marks it with RDKit and explains mistakes.
     Unlimited questions. DRAW_COINS coins for each question answered right (not after "Show answer"). */
  var DRAW_COINS = 30, DQ = [], DW = window.OrgoDraw, dqLoading = null;
  function loadDrawBank() {   // the question bank (with its pictures) is only downloaded when Draw It! is opened
    if (DQ.length) return Promise.resolve();
    if (!dqLoading) dqLoading = new Promise(function (res, rej) {
      var sc = document.createElement('script'); sc.src = 'js/drawq.js';
      sc.onload = function () { DQ = window.DRAWQ.qs; DW.setBank(window.DRAWQ); res(); };
      sc.onerror = function () { dqLoading = null; sc.remove(); rej(new Error('bank')); };
      document.head.appendChild(sc);
    });
    return dqLoading;
  }
  var draw = { q: null, photo: null, stage: 'question', res: null, shown: false, paid: false, tries: 0, src: 'photo' };
  /* --- Draw It! whiteboard: draw on the screen instead of paper. Strokes are kept per question (x, y as fractions of the board width). --- */
  var WB = { strokes: [], tool: 'pen', ratio: 0.68 };
  function wbHtml() {
    return '<div class="card wb-card">' + (draw.shown ? drawAnswerHtml(draw.q) : '') +
      '<div class="wb-tools" role="toolbar" aria-label="Whiteboard tools">' +
        '<button class="wb-t' + (WB.tool === 'pen' ? ' on' : '') + '" data-wb="pen" aria-pressed="' + (WB.tool === 'pen') + '">' + WB_ICON.pen + '<span>Pen</span></button>' +
        '<button class="wb-t' + (WB.tool === 'erase' ? ' on' : '') + '" data-wb="erase" aria-pressed="' + (WB.tool === 'erase') + '">' + WB_ICON.erase + '<span>Eraser</span></button>' +
        '<button class="wb-t" data-wb="undo">' + WB_ICON.undo + '<span>Undo</span></button>' +
        '<button class="wb-t" data-wb="clear">' + WB_ICON.clear + '<span>Clear</span></button></div>' +
      '<div class="wb-wrap"><canvas id="wb-canvas" aria-label="Whiteboard: draw your structure here"></canvas>' +
        '<p class="wb-hint' + (WB.strokes.length ? ' gone' : '') + '">Draw your structure here</p></div>' +
      '<div class="btns"><button class="btn" id="wb-mark">' + ico('check') + ' Mark my answer</button></div>' +
      '<div class="draw-row"><button class="btn small alt" id="wb-paper">Use paper instead</button>' + (draw.shown ? '' : '<button class="btn small alt" id="draw-show">Show answer</button>') +
        '<button class="btn small alt" id="draw-skip">Next question</button></div>' +
      '<p class="draw-wait">' + ico('clock') + '<span><b>Reading your drawing takes about 5–10 seconds.</b> You then check what we read before it is marked – if we misread it, tap “That\'s not what I drew”.</span></p>' +
      '<p class="small-note">Tip: draw big and neat, and write the letters clearly (C, H, O, N, Cl…). Your drawing is sent to Google\'s Gemini AI only to read it.</p></div>';
  }
  var WB_ICON = {
    pen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 7l3 3" stroke="currentColor" stroke-width="2"/></svg>',
    erase: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 20h12M5 15l8-8a2 2 0 0 1 3 0l3 3a2 2 0 0 1 0 3l-7 7H9z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 11l5 5" stroke="currentColor" stroke-width="2"/></svg>',
    undo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7L4 12l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 12h10a6 6 0 0 1 0 12h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" transform="translate(0 -4)"/></svg>',
    clear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'
  };
  function wbWidth(tool, W) { return tool === 'erase' ? Math.max(18, W * 0.05) : Math.max(2.6, W * 0.0075); }
  function wbPaint(ctx, W, strokes, k) {   // k: scale from board pixels to the target canvas
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    strokes.forEach(function (st) {
      ctx.strokeStyle = st.tool === 'erase' ? '#ffffff' : '#1b1b1b'; ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = wbWidth(st.tool, W) * k;
      var p = st.pts;
      if (p.length === 1) { ctx.beginPath(); ctx.arc(p[0][0] * W * k, p[0][1] * W * k, ctx.lineWidth / 2, 0, 7); ctx.fill(); return; }
      ctx.beginPath(); ctx.moveTo(p[0][0] * W * k, p[0][1] * W * k);
      for (var i = 1; i < p.length; i++) ctx.lineTo(p[i][0] * W * k, p[i][1] * W * k);
      ctx.stroke();
    });
  }
  function wbSetup() {
    var cv = $('#wb-canvas'); if (!cv) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), W, ctx, cur = null;
    function size() {
      W = cv.parentNode.clientWidth; var H = Math.round(W * WB.ratio);
      cv.style.height = H + 'px'; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); redraw();
    }
    function redraw() { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, W * WB.ratio); wbPaint(ctx, W, WB.strokes, 1); }
    function pt(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / W, (e.clientY - r.top) / W]; }
    cv.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return; e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (x) { /* older browsers */ }
      cur = { tool: WB.tool, pts: [pt(e)] }; WB.strokes.push(cur);
      var h = $('.wb-hint'); if (h) h.classList.add('gone');
      redraw();
    });
    cv.addEventListener('pointermove', function (e) {
      if (!cur) return; e.preventDefault();
      var list = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; if (!list.length) list = [e];
      var last = cur.pts[cur.pts.length - 1];
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = cur.tool === 'erase' ? '#ffffff' : '#1b1b1b'; ctx.lineWidth = wbWidth(cur.tool, W);
      ctx.beginPath(); ctx.moveTo(last[0] * W, last[1] * W);
      list.forEach(function (ev) { var p = pt(ev); cur.pts.push(p); ctx.lineTo(p[0] * W, p[1] * W); });
      ctx.stroke();
    });
    function end() { cur = null; }
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('lostpointercapture', end);
    size();
    if (WB.onResize) window.removeEventListener('resize', WB.onResize);
    WB.onResize = function () { if ($('#wb-canvas') === cv) size(); }; window.addEventListener('resize', WB.onResize);
    WB.redraw = redraw;
  }
  /* the drawing as a picture for marking: cropped to what was drawn, white background, longest side at most 1024 px */
  function wbExport() {
    return new Promise(function (res) {
      var pen = WB.strokes.filter(function (s) { return s.tool === 'pen'; });
      if (!pen.length) return res(null);
      var cv0 = $('#wb-canvas'), W = cv0 ? cv0.parentNode.clientWidth : 360;
      var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      pen.forEach(function (s) { s.pts.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }); });
      var pad = 0.06, bw = Math.max(x1 - x0, 0.05) + 2 * pad, bh = Math.max(y1 - y0, 0.05) + 2 * pad;
      var k = 1024 / (Math.max(bw, bh) * W); if (k > 2.5) k = 2.5;
      var cw = Math.round(bw * W * k), ch = Math.round(bh * W * k), cv = document.createElement('canvas');
      cv.width = cw; cv.height = ch;
      var ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch);
      ctx.translate(-(x0 - pad) * W * k, -(y0 - pad) * W * k);
      wbPaint(ctx, W, WB.strokes, k);
      cv.toBlob(function (b) { res(b ? new File([b], 'whiteboard.jpg', { type: 'image/jpeg' }) : null); }, 'image/jpeg', 0.9);
    });
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-wb]'); if (!t) return;
    var k = t.getAttribute('data-wb');
    if (k === 'pen' || k === 'erase') {
      WB.tool = k;
      document.querySelectorAll('.wb-t[data-wb="pen"],.wb-t[data-wb="erase"]').forEach(function (b) { var on = b.getAttribute('data-wb') === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    } else if (k === 'undo') { WB.strokes.pop(); if (WB.redraw) WB.redraw(); }
    else if (k === 'clear') { if (!WB.strokes.length) return; WB.strokes = []; if (WB.redraw) WB.redraw(); var h = $('.wb-hint'); if (h) h.classList.remove('gone'); }
  });
  var KIND_WORD = { chain: 'chain', positional: 'positional', functional: 'functional group' };
  function drawStore() { var s = load(); s.draw = s.draw || { done: 0, right: 0, coins: 0, recent: [] }; return s.draw; }
  function fmlHtml(f) { return D.fmt(String(f).replace(/(\d+)/g, '_{$1}')); }
  function condHtml(t) {   // long formulas may wrap only before a carbon (never inside Cl, Br or a group)
    return String(t).replace(/</g, '&lt;').replace(/([A-Za-z)])(\d+)/g, '$1<sub>$2</sub>').replace(/(.)C(?!l)/g, '$1<wbr>C');
  }
  function renderDrawCard() {
    var st = drawStore();
    $('#drawcard').innerHTML = '<span class="win">' + LB_ART.draw + '</span><b>Draw It!</b><small>Draw from the name</small>';
    $('#drawcard').onclick = function () { show('draw'); };
  }
  function drawGuided() { return !!drawStore().guided; }
  function drawNext() {
    if (draw.borrowed) { drawStore().guided = false; draw.borrowed = false; save(); }   // a question moved to Guided from Normal: back to Normal afterwards
    var st = drawStore(), bank = drawGuided() ? DQ.filter(function (q) { return DW.GUIDE_TYPES[q.t]; }) : DQ;
    if (draw.q && draw.watched && drawGuided()) {   // watched a demo: a similar question comes back 2 questions later
      var sid = function (q) { try { return (DW.info(q.smi).series || []).join(); } catch (e) { return ''; } };
      var me = draw.q, sim = bank.filter(function (q) { return q.id !== me.id && q.t === me.t && sid(q) === sid(me); });
      st.redo = st.redo || []; st.redo.push({ id: (sim.length ? sim[Math.floor(Math.random() * sim.length)] : me).id, wait: 2 });
    }
    draw.watched = false; draw.redo = false;
    if (drawGuided() && st.redo && st.redo.length) {
      st.redo.forEach(function (r) { r.wait--; });
      var due = st.redo.filter(function (r) { return r.wait < 0; })[0];
      if (due) {
        st.redo.splice(st.redo.indexOf(due), 1);
        var rq = DQ.filter(function (q) { return q.id === due.id; })[0];
        if (rq) {
          draw.q = rq; draw.redo = true; save();
          if (draw.photo) URL.revokeObjectURL(draw.photo);
          draw.photo = null; draw.stage = 'question'; draw.res = null; draw.shown = false; draw.paid = false; draw.tries = 0; draw.step = 0; draw.gres = null;
          WB.strokes = []; WB.tool = 'pen'; renderDraw(); return;
        }
      }
    }
    var pool = bank.filter(function (q) { return st.recent.indexOf(q.id) < 0; });
    if (!pool.length) { st.recent = []; pool = bank; }
    draw.q = pool[Math.floor(Math.random() * pool.length)];
    st.recent.push(draw.q.id); if (st.recent.length > 40) st.recent.shift(); save();
    if (draw.photo) URL.revokeObjectURL(draw.photo);
    draw.photo = null; draw.stage = 'question'; draw.res = null; draw.shown = false; draw.paid = false; draw.tries = 0; draw.step = 0; draw.gres = null; draw.afterDemo = false;
    WB.strokes = []; WB.tool = 'pen';
    renderDraw();
  }
  function guideHtml(G) {   // PROTOTYPE: Guided mode step list
    return '<ol class="g-steps">' + G.map(function (sp, i) {
      var st = i < draw.step ? 'done' : i === draw.step ? 'now' : 'next';
      return '<li class="g-' + st + '"><div class="gs-head"><i>' + (st === 'done' ? '✓' : i + 1) + '</i><b>' + sp.title + '</b></div>' + (st === 'now' ? '<p>' + sp.html + '</p>' +
        '<div class="g-btns"><button class="btn small alt g-show" id="g-show">▶ Show me this step</button>' + (sp.nocheck ? '<button class="btn small" id="g-nextstep">Next step →</button>' : '') + '</div>' +
        '<div class="demo-card hidden" id="demo-card"></div>' +
        (draw.afterDemo && draw.stage === 'board' ? '<div class="demo-done"><b>Your turn!</b> Now draw this step yourself on the board below.<button class="btn small alt" id="g-again">▶ Watch again</button></div>' : '') +
        '<div id="g-board-slot"></div>' : '') + '</li>'; }).join('') + '</ol>';
  }
  /* PROTOTYPE: "Show me this step" – draws only the current step on a separate demo board, then it disappears and the student draws it */
  /* condensed formula for the guided demo: [first part (carbon chain before the functional group), whole formula] – always real condensed notation */
  function condSteps(ans) {
    var T = String(ans).match(/\([^()]*\)\d*|C6H5|Cl|Br|[A-Z]H?\d*|[=≡]/g) || [];   // units: (CH3)2, C6H5, CH3, CH2, CH, C, O, OH, NH2, Cl, =, ≡
    var het = function (u) { return /^(\(.*[ONB].*\)|O|N|Cl|Br|F|I|OH|NH\d*|[=≡])/.test(u) && !/^\(CH\d*\)\d*$/.test(u); };
    var cut = T.length;
    for (var i = 0; i < T.length; i++) if (het(T[i])) { cut = i; if (i > 0 && /^C(H\d*)?$/.test(T[i - 1])) cut = i - 1; break; }
    if (cut === 0) cut = 1;
    if (!/C/.test(T.slice(0, cut).join(''))) cut++;   // e.g. HC≡C…: start with HC
    while (cut < T.length && /^\(/.test(T[cut - 1]) && /^C/.test(T[cut])) cut++;   // (CH3)2 hangs on the next C: (CH3)2C
    var toks = function (x) { return x.match(/C6H5|Cl|Br|[A-Z][a-z]?|\d+|./g) || []; };
    return [toks(T.slice(0, cut).join('')), toks(T.join('')), cut < T.length ? toks(T.slice(0, cut).join('')).length : 0];
  }
  function demoPlay(q, G) {
    var sp = G[draw.step], box = $('#demo-card'); if (!box) return;
    // while the demo plays, hide the "Your turn" note and the board (they come back when it ends)
    var dd = $('.demo-done'); if (dd) dd.remove();
    var bs = $('#g-board-slot'); if (bs) bs.style.display = 'none';
    var phase = sp.key === 'skel' ? 'skel' : sp.key === 'fg' ? 'fg' : 'full', inner = '', n = 0, STEP = 0.5;
    var walk = q.t === 'condensed' && DW.condWalk ? DW.condWalk(q) : null, pic = walk ? DW.demo(q.smi, 'full', false) : null;
    if (walk && pic) {   // condensed: walk along the picture carbon by carbon – circle it, write its piece, say why
      var cs0 = condSteps(q.ans), preLen = cs0[0].join('').length, acc = 0, firstNew = 0, lastNew = walk.chunks.length;
      var split = 0; walk.chunks.forEach(function (c) { acc += c.text.join('').length; if (acc <= preLen) split++; });
      split = Math.max(1, Math.min(split, walk.chunks.length - 1));
      if (sp.key === 'start') lastNew = split; else if (sp.key === 'fg') firstNew = split;
      if (/^c\d+$/.test(sp.key)) { firstNew = sp.ck; lastNew = sp.ck + 1; }   // one carbon per step
      var fmt = function (t) { return t.map(function (c) { return /^\d+$/.test(c) ? '<sub>' + c + '</sub>' : c === 'C6H5' ? 'C<sub>6</sub>H<sub>5</sub>' : c; }).join(''); };
      var picSvg = pic.svg.replace(/class="dm"/g, 'class="pic"').replace(/class="dm-t( c)?"/g, 'class="pic-t$1"');
      box.classList.remove('hidden', 'fade');
      box.innerHTML = '<div class="demo-top"><b>Watch: ' + sp.title + '</b><small>Carbon by carbon – it disappears when it finishes</small></div>' +
        '<div class="demo-stage walk-stage">' + picSvg + '</div>' +
        '<div class="walk-formula">' + walk.chunks.map(function (c, k) { return '<span class="wf' + (k < firstNew ? ' old' : '') + (k >= lastNew ? ' later' : '') + '" data-k="' + k + '">' + fmt(c.text) + '</span>'; }).join('') + '</div>' +
        '<div class="walk-why" id="walk-why">' + (firstNew ? 'Next carbon along…' : 'Start at one end of the chain…') + '</div>';
      draw.watched = true;
      var g = box.querySelector('g.walk'), k = firstNew, STEPW = 2600;
      clearTimeout(draw.demoT);
      var tick = function () {
        if (!document.body.contains(box)) return;
        if (k >= lastNew) { draw.demoT = setTimeout(finishDemo, 2500); return; }
        var c = walk.chunks[k];
        g.innerHTML = c.atoms.map(function (ai) { var P = pic.pos[ai]; return P ? '<circle class="walk-ring" cx="' + P.x.toFixed(1) + '" cy="' + P.y.toFixed(1) + '" r="15"/>' : ''; }).join('');
        var sp2 = box.querySelector('.wf[data-k="' + k + '"]'); if (sp2) sp2.classList.add('on');
        box.querySelector('#walk-why').innerHTML = c.why;
        k++; draw.demoT = setTimeout(tick, STEPW);
      };
      tick();
      return;
    }
    if (q.t === 'condensed') {   // condensed formulas have no bond lines: the demo writes text only
      var cs = condSteps(q.ans), chars = sp.key === 'start' ? cs[0] : cs[1], keep = sp.key === 'start' ? 0 : cs[2]; n = chars.length - keep; STEP = 0.16;
      inner = '<div class="demo-cond">' + chars.map(function (c, i) { return '<span class="' + (i < keep ? 'dm-old' : 'dm-t') + '" style="--d:' + Math.max(0, i - keep) + '">' + (/^\d+$/.test(c) && c !== 'C6H5' ? '<sub>' + c + '</sub>' : c === ' ' ? '&nbsp;&nbsp;&nbsp;' : c === 'C6H5' ? 'C<sub>6</sub>H<sub>5</sub>' : c) + '</span>'; }).join('') + '</div>';
    } else if (sp.key === 'final' && q.t === 'toexp' && q.aexp) {
      var k = 0; STEP = 0.22;
      var texts = q.aexp.match(/<text[^>]*>[^<]*<\/text>/g) || [], lines = q.aexp.match(/<line[^>]*\/>/g) || [];
      var head = q.aexp.slice(0, q.aexp.indexOf('<g')).replace('class="expanded"', 'class="expanded demo-svg"');
      inner = head + '<g font-family="Nunito,Arial,sans-serif" font-size="16" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="#1d2a30">' +
        texts.map(function (t) { return t.replace('<text', '<text class="dm-t" style="--d:' + (k++) + '"'); }).join('') + '</g><g stroke="#1d2a30" stroke-width="1.8" stroke-linecap="round">' +
        lines.map(function (l) { return l.replace('<line', '<line class="dm" pathLength="1" style="--d:' + (k++) + '"'); }).join('') + '</g></svg>';
      n = k;
    } else { var d = DW.demo(q.smi, phase, q.t === 'toexp' || q.t === 'condensed'); if (!d) return; inner = d.svg; n = d.n; }   // expanded / condensed questions: demo writes every C
    draw.watched = true;
    box.classList.remove('hidden'); box.style.setProperty('--step', STEP + 's');
    box.innerHTML = '<div class="demo-top"><b>Watch: ' + sp.title + '</b><small>Demo board – it disappears when it finishes</small></div><div class="demo-stage">' + inner + '</div>';
    clearTimeout(draw.demoT);
    draw.demoT = setTimeout(finishDemo, (n * STEP + 2.5) * 1000);
    function finishDemo() {
      if (!document.body.contains(box)) return;
      box.classList.add('fade');
      setTimeout(function () {
        if (!document.body.contains(box)) return;
        box.classList.remove('fade');
        // the demo board turns into the student's whiteboard, right under this step (no scrolling down)
        draw.afterDemo = true; draw.stage = 'board'; renderDraw();
        var slot = $('#g-board-slot'); if (slot) slot.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 600);
    }
  }

  function qPicture(q) {   // Guided: draw the question's picture with the same coordinates as the demos, so it is never flipped or turned
    if (drawGuided() && DW.ready && DW.ready() && DW.GUIDE_TYPES[q.t]) {
      try { var d = DW.demo(q.smi, 'full', false); if (d) return '<div class="qpic">' + d.svg.replace(/class="dm"/g, 'class="pic"').replace(/class="dm-t( c)?"/g, 'class="pic-t$1"') + '</div>'; } catch (e) { /* fall back */ }
    }
    return q.svg;
  }
  function drawQuestionHtml(q) {
    if (q.t === 'condensed') return '<h2>Draw the condensed structural formula of this compound.</h2><div class="mol-box draw-skel">' + qPicture(q) + '<small>Skeletal formula</small></div>';
    if (q.t === 'formula') return '<h2>Draw the structural formula of ' + OrgoDraw.an(OrgoDraw.label(q.series)) + ' with the formula <span class="nowrap">' + fmlHtml(q.gf) + '</span>.</h2>' +
      '<p class="draw-any">' + anyNote(q) + '</p>';
    if (q.t === 'isomer') return '<h2>Draw a <b>' + KIND_WORD[q.kind] + ' isomer</b> of</h2><div class="draw-given">' + condHtml(q.given) + '</div>';
    if (q.t === 'toskel') return '<h2>Draw the <b>skeletal</b> formula of this compound.</h2><div class="draw-given">' + condHtml(q.given) + '</div>' +
      '<p class="draw-any">Skeletal: lines only – every corner and line end is a C. Write only the other atoms (O, N, Cl, Br…) and the H on them.</p>';
    if (q.t === 'toexp') return '<h2>Draw the <b>expanded</b> structural formula of this compound.</h2><div class="mol-box draw-skel">' + qPicture(q) + '<small>Skeletal formula</small></div>' +
      '<p class="draw-any">Expanded: write every atom, including every H, and draw every bond.</p>';
    return '<h2>Draw the structure of</h2><div class="draw-given">' + q.name + '</div>';
  }
  function anyNote(q) {   // what the player is free to choose in a formula question
    var where = { alkene: 'The C=C can be in any position, and the chain can be straight or branched.', alkyne: 'The C≡C can be in any position, and the chain can be straight or branched.',
      ether: 'The O can be in any position, and the chain can be straight or branched.', alkane: 'The chain can be straight or branched.',
      ketone: 'The carbon groups on each side of the C=O can be straight or branched.', ester: 'The carbon groups on each side can be straight or branched.' }[q.series] ||
      'The ' + ({ alcohol: '–OH', haloalkane: 'halogen', amine: '–NH<sub>2</sub>' }[q.series] || 'group') + (/alcohol|haloalkane|amine/.test(q.series) ? ' can be on any carbon, and the' : ' is at the end of the chain, and the') + ' chain can be straight or branched.';
    return 'Any ' + OrgoDraw.label(q.series) + ' with this formula is right. ' + where;
  }
  var DRAW_TYPE = { condensed: 'Skeletal → condensed', toskel: 'Condensed → skeletal', toexp: 'Skeletal → expanded', formula: 'Formula → structure', isomer: 'Isomers', name: 'Name → structure' };
  function drawAnswerHtml(q) {
    if (q.t === 'condensed')   // the question asks for the condensed formula, so that is the answer
      return '<div class="draw-answer"><h3>Answer</h3><p>Condensed structural formula:</p><div class="draw-cond">' + condHtml(q.ans) + '</div></div>';
    var head = q.t === 'name' || q.t === 'toskel' || q.t === 'toexp' ? '<p><b>' + q.name + '</b></p>'
      : q.t === 'formula' ? '<p>Any ' + OrgoDraw.label(q.series) + ' with this formula is right. For example, <b>' + q.exName + '</b>:</p>'
      : '<p>Any ' + KIND_WORD[q.kind] + ' isomer is right. For example, <b>' + q.exName + '</b>:</p>';
    var why = q.t === 'formula' ? '<p>It is ' + OrgoDraw.an(OrgoDraw.label(q.series)) + ' that fits ' + fmlHtml(q.gf) + '. ' + OrgoDraw.GROUP_TIP[q.series] + '</p>'
      : q.t === 'isomer' ? '<p>It has the same formula as ' + condHtml(q.given) + ' (' + fmlHtml(q.formula) + '). ' + OrgoDraw.KIND_TIP[q.kind] + '</p>' : '';
    return '<div class="draw-answer"><h3>Answer</h3>' + head +
      '<div class="draw-forms"><div><small>Skeletal</small><div class="mol-box">' + (drawGuided() && DW.GUIDE_TYPES[q.t] ? qPicture(q) : q.askel) + '</div></div>' +
      (q.ans ? '<div><small>Condensed</small><div class="draw-cond">' + condHtml(q.ans) + '</div></div>' : '') +
      '<div><small>Expanded</small><div class="mol-box">' + q.aexp + '</div></div></div>' + why + '</div>';
  }
  function renderDraw() { renderDrawInner(); try { warmDrawDecor(); } catch (e) { /* warm-up decoration only */ } }
  function renderDrawInner() {
    var q = draw.q, box = $('#draw-body'), st = drawStore();
    if (!q) { drawNext(); return; }
    var gWait = drawGuided() && DW.GUIDE_TYPES[q.t] && !DW.ready();   // RDKit still downloading: show the question now, the steps when it is ready
    var G = drawGuided() && DW.GUIDE_TYPES[q.t] && !gWait ? DW.guide(q) : null;
    if (gWait) DW.load().then(function () { if (current === 'draw' && draw.q === q && draw.stage !== 'checking') renderDraw(); }, function () {});
    var head = (G && draw.redo ? '<div class="redo-note">↻ Practice again – a question like one you watched a demo for. Try it on your own first!</div>' : '') +
      '<div class="eyebrow">' + (G || gWait ? 'Guided · ' : 'Question ' + (st.done + 1) + ' · ') + DRAW_TYPE[q.t] + '</div>' + drawQuestionHtml(q) + (G ? guideHtml(G) :
      gWait ? '<div class="g-loading"><div class="spinner" aria-hidden="true"></div>Getting the guide steps ready…</div>' :
      !drawGuided() && DW.GUIDE_TYPES[q.t] && draw.stage !== 'checking' ? '<div class="guide-me"><button class="btn small alt" id="draw-guide">🧭 Stuck? Guide me through this one</button><small>Switches this question to Guided mode – no coins for it.</small></div>' : '') +
      (G && draw.borrowed ? '<p class="small-note borrowed">You moved this question to Guided. The next question goes back to Normal.</p>' : '');
    var tog = '<div class="seg draw-modes" id="draw-modes" role="tablist">' + [['normal', 'Normal'], ['guided', 'Guided']].map(function (m) {
      return '<button role="tab" data-dmode="' + m[0] + '" class="' + ((m[0] === 'guided') === drawGuided() ? 'on' : '') + '">' + m[1] + '</button>'; }).join('') + '</div>' +
      (drawGuided() ? '<p class="small-note draw-mode-note">Guided: step-by-step help. Practice only – no coins.</p>' : '');
    if (draw.stage === 'checking') {
      box.innerHTML = tog + '<div class="card draw-q">' + head + '</div><div class="card snap-mission snap-checking"><img class="snap-photo" src="' + draw.photo + '" alt="Your answer">' +
        '<div class="spinner" aria-hidden="true"></div><h2>Marking your answer…</h2><p>Reading your drawing</p><p class="small-note">Usually 5–10 seconds. A closer look takes a little longer.</p><button class="btn small alt" id="draw-cancel">Cancel</button></div>';
      $('#draw-cancel').addEventListener('click', function () { draw.stage = draw.res ? 'result' : drawBack(); draw.cancelled = true; renderDraw(); });
      var t0 = Date.now(), tk = $('#draw-body .snap-checking h2');
      clearInterval(draw.tick); draw.tick = setInterval(function () { if (draw.stage !== 'checking' || !document.body.contains(tk)) { clearInterval(draw.tick); return; } tk.textContent = 'Reading your drawing… ' + Math.floor((Date.now() - t0) / 1000) + ' s'; }, 500);
      return;
    }
    var html = tog + '<button class="link-btn how-top" id="draw-how">How Draw It! works</button>' + '<div class="card draw-q">' + head + '</div>';
    var r = draw.res;
    if (draw.stage === 'board') {
      box.innerHTML = html + wbHtml();
      var gslot = G && $('#g-board-slot'); if (gslot) gslot.appendChild(box.querySelector('.wb-card'));   // Guided: the board sits right under the current step
      wbSetup(); drawButtons(box);
      if (G) $('#wb-mark').innerHTML = ico('check') + (G[draw.step].nocheck ? ' Check my answer' : ' Check step ' + (draw.step + 1));
      $('#wb-paper').addEventListener('click', function () { sfx.pick(); draw.stage = 'question'; renderDraw(); });
      $('#wb-mark').addEventListener('click', function () {
        wbExport().then(function (f) { if (!f) { toast('Draw your answer on the whiteboard first'); return; } draw.src = 'board'; drawCheck(f); });
      });
      return;
    }
    function readPic(x) {   // the reading, shown in the style the student drew: condensed as text, expanded with every C and H, skeletal as lines
      return x.text ? '<div class="read-text big">' + esc(x.text).replace(/(\d+)/g, '<sub>$1</sub>') + '</div>' :
        /structural|expanded|condensed/.test(x.style || '') ? DW.svgExpanded(x.smiles, 260, 180) : DW.svg(x.smiles, 240, 150);
    }
    /* PROTOTYPE: drop readings the AI sent back as a broken structure (nothing can be drawn), so the student gets
       "We could not read your drawing" with the stronger AI, never an empty picture */
    if (draw.read && draw.read.structures && !draw.read.checked && DW.ready()) {
      draw.read.structures = draw.read.structures.filter(function (x) { if (x.text) return true; try { return !!(x.smiles && DW.svg(x.smiles, 60, 40)); } catch (e) { return false; } });
      if (!draw.read.structures.length) draw.read.readable = false;
      draw.read.checked = true;
    }
    var readHtml = draw.read && draw.read.structures && draw.read.structures.length ? draw.read.structures.map(readPic).join('') : '';
    if ((draw.stage === 'confirm' || draw.stage === 'confirmNo') && draw.read) {
      var rd = draw.read, ok = rd.readable && rd.structures.length;
      var pics = ok ? rd.structures.map(function (x) { var inf = null; try { inf = DW.info(x.smiles); } catch (e) { /* bad */ }
        // show it in the style the student drew: condensed as text, expanded with every C and H, skeletal as lines
        var pic = x.text ? '<div class="read-text big">' + esc(x.text).replace(/(\d+)/g, '<sub>$1</sub>') + '</div>' :
          /structural|expanded|condensed/.test(x.style || '') ? DW.svgExpanded(x.smiles, 260, 180) : DW.svg(x.smiles, 240, 150);
        return '<div class="mol-box">' + pic + (inf ? '<small>' + fmlHtml(inf.formula) + '</small>' : '') + '</div>'; }).join('') : '';
      if (draw.stage === 'confirm' && ok) {
        html += '<div class="card draw-confirm"><h2>' + (draw.second ? 'Second look: is this what you drew?' : 'Is this what you drew?') + '</h2>' +
          '<div class="draw-read">' + (draw.photo ? '<img class="snap-photo small" src="' + draw.photo + '" alt="Your drawing">' : '') + '<div><small>We read your drawing as</small>' + pics + '</div></div>' +
          (rd.structures.length > 1 ? '<p class="small-note">We found ' + rd.structures.length + ' structures. Send just one answer.</p>' : '') +
          (rd.timing ? '<p class="small-note timing">⏱ Read in ' + (rd.timing.total / 1000).toFixed(1) + ' s (setup ' + (rd.timing.setup / 1000).toFixed(1) + ' s) · ' + esc(rd.timing.model) + '</p>' : '') +
          '<div class="btns"><button class="btn" id="confirm-yes">Yes, mark it</button><button class="btn alt" id="confirm-no">That\'s not what I drew</button></div></div>';
      } else {
        html += '<div class="card draw-confirm unclear"><h2>' + (ok ? 'Sorry about that!' : 'We could not read your drawing') + '</h2>' +
          (draw.photo ? '<img class="snap-photo small" src="' + draw.photo + '" alt="Your drawing">' : '') +
          '<p>' + (draw.second ? 'The stronger AI could not read it either. Draw it again a little bigger and neater, with clear letters.' : 'A stronger AI can take a closer look (about 20 seconds), or you can draw it again bigger and neater.') + '</p>' +
          '<div class="btns">' + (draw.second ? '' : '<button class="btn" id="confirm-look">Look again (stronger AI)</button>') + '<button class="btn ' + (draw.second ? '' : 'alt') + '" id="confirm-redraw">Redraw</button></div></div>';
      }
    } else if (draw.stage === 'gstep' && draw.gres && G) {
      var gr = draw.gres, sp = G[draw.step], gm = gr.mine && gr.mine.smiles ? DW.svg(gr.mine.smiles, 240, 150) : '';
      if (gr.ok && sp.final) {
        html += '<div class="card draw-result right">' + bigIcon('check') + '<h2>Correct! All steps done</h2><p class="small-note">Guided practice – no coins. Try Normal mode to earn coins.</p>' +
          (draw.photo ? '<img class="snap-photo" src="' + draw.photo + '" alt="Your answer">' : '') + '<div class="btns"><button class="btn" id="draw-next">Next question</button></div></div>';
      } else if (gr.ok) {
        html += '<div class="card draw-result right">' + bigIcon('check') + '<h2>Step ' + (draw.step + 1) + ' done!</h2><p>Next: <b>' + G[draw.step + 1].title + '</b></p>' +
          '<div class="btns"><button class="btn" id="g-continue">Continue to step ' + (draw.step + 2) + '</button></div></div>';
      } else {
        html += '<div class="card draw-result ' + (gr.unclear ? 'unclear' : 'wrong') + '"><h2>' + (gr.unclear ? 'We could not read that' : 'Not yet – step ' + (draw.step + 1)) + '</h2>' +
          (gm || readHtml ? '<div class="draw-read">' + (draw.photo ? '<img class="snap-photo small" src="' + draw.photo + '" alt="Your answer">' : '') + '<div><small>We read your drawing as</small><div class="mol-box">' + (readHtml || gm) + '</div></div></div>' : '') +
          '<div class="q-why">' + gr.why.map(function (w) { return '<p>' + w + '</p>'; }).join('') + (gr.tip ? '<p><b>Tip:</b> ' + gr.tip + '</p>' : '') + '</div>' +
          (draw.shown ? drawAnswerHtml(q) : '') +
          '<div class="btns"><button class="btn" id="draw-retry">Try again</button>' + (draw.shown ? '' : '<button class="btn alt" id="draw-show">Show answer</button>') + '<button class="btn alt" id="draw-skip">Next question</button></div></div>';
      }
    } else if (draw.stage === 'result' && r) {
      if (r.result === 'right') {
        html += '<div class="card draw-result right">' + bigIcon('check') + '<h2>Correct!</h2>' +
          (draw.paid ? '<div class="coin-earned">' + coinHtml('+' + DRAW_COINS) + ' coins for your lab</div>' : '<p class="small-note">No coins this time because the answer was shown.</p>') +
          (draw.photo ? '<img class="snap-photo" src="' + draw.photo + '" alt="Your answer">' : '') +
          '<div class="btns"><button class="btn" id="draw-next">Next question</button></div></div>';
      } else {
        var mine = readHtml || (r.mine && r.mine.smiles ? DW.svg(r.mine.smiles, 240, 150) : '');
        html += '<div class="card draw-result ' + (r.result === 'unclear' ? 'unclear' : 'wrong') + '">' +
          '<h2>' + (r.result === 'unclear' ? 'We could not mark that' : 'Not quite') + '</h2>' +
          (mine ? '<div class="draw-read">' + (draw.photo ? '<img class="snap-photo small" src="' + draw.photo + '" alt="Your answer">' : '') +
            '<div><small>We read your drawing as</small><div class="mol-box">' + mine + '</div>' + (r.mine ? '<small>' + fmlHtml(r.mine.formula) + ' · ' + r.mine.series.map(OrgoDraw.label).join(', ') + '</small>' : '') + '</div></div>' : '') +
          '<div class="q-why">' + r.why.map(function (w) { return '<p>' + w + '</p>'; }).join('') + (r.tip ? '<p><b>Tip:</b> ' + r.tip + '</p>' : '') + '</div>' +
          (mine ? '<p class="small-note">' + (draw.src === 'board' ? 'Not what you drew? Try again and draw a little bigger and neater.' : 'Not what you drew? Try again with a clearer photo.') + '</p>' : '') +
          (draw.shown ? drawAnswerHtml(q) : '') +
          '<div class="btns"><button class="btn" id="draw-retry">Try again</button>' + (draw.shown ? '' : '<button class="btn alt" id="draw-show">Show answer</button>') +
          '<button class="btn alt" id="draw-skip">Next question</button></div></div>';
      }
    } else {
      html += '<div class="card snap-mission">' + (draw.shown ? drawAnswerHtml(q) : '') +
        '<p>Draw your answer on the whiteboard, or draw it on paper and send a picture of it.</p>' +
        '<div class="snap-btns"><button class="btn" id="draw-board">' + WB_ICON.pen + ' Draw on whiteboard</button></div>' +
        '<div class="snap-btns"><label class="btn alt">' + ico('camera') + ' Take photo<input type="file" accept="image/*" capture="environment" class="snap-file"></label>' +
        '<label class="btn alt">' + ico('upload') + ' Upload screenshot<input type="file" accept="image/*" class="snap-file"></label></div>' +
        '<div class="draw-row">' + (draw.shown ? '' : '<button class="btn small alt" id="draw-show">Show answer</button>') + '<button class="btn small alt" id="draw-skip">Next question</button></div>' +
        '<p class="draw-wait">' + ico('clock') + '<span><b>Reading your drawing takes about 5–10 seconds.</b> You then check what we read before it is marked – if we misread it, tap “That\'s not what I drew”.</span></p>' +
        '<p class="small-note">Your picture is sent to Google\'s Gemini AI only to read your drawing. Orgo-Go does not save your pictures.</p></div>';
    }
    box.innerHTML = html;
    box.querySelectorAll('.snap-file').forEach(function (inp) { inp.addEventListener('change', function () { var f = inp.files && inp.files[0]; if (f) { draw.src = 'photo'; drawCheck(f); } }); });
    drawButtons(box);
  }
  function drawBack() { return draw.src === 'board' ? 'board' : 'question'; }   // where "Try again" and errors go back to
  function drawButtons(box) {
    var b;
    if ((b = $('#draw-modes'))) b.addEventListener('click', function (e) {
      var t = e.target.closest('[data-dmode]'); if (!t) return;
      var g = t.getAttribute('data-dmode') === 'guided'; if (g === drawGuided()) return;
      drawStore().guided = g; draw.borrowed = false; save(); sfx.pick(); if (g && !drawStore().gIntro) { drawStore().gIntro = true; save(); drawIntro(function () {}, true); }
      drawNext(); drawTop();
    });
    if ((b = $('#draw-guide'))) b.addEventListener('click', function () {   // Normal → Guided for this question only
      sfx.pick(); drawStore().guided = true; draw.borrowed = true; draw.paid = false; if (!drawStore().gIntro) { drawStore().gIntro = true; save(); setTimeout(function () { drawIntro(function () {}, true); }, 50); }
      draw.step = 0; draw.gres = null; draw.res = null; draw.afterDemo = false; draw.stage = 'question'; WB.strokes = [];
      save(); renderDraw(); drawTop();
      var gs = $('.g-steps'); if (gs) gs.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    if ((b = $('#g-nextstep'))) b.addEventListener('click', function () { sfx.pick(); draw.step++; draw.afterDemo = false; renderDraw(); });
    if ((b = $('#g-show'))) b.addEventListener('click', function () { sfx.pick(); demoPlay(draw.q, DW.guide(draw.q)); });
    if ((b = $('#g-again'))) b.addEventListener('click', function () { sfx.pick(); draw.afterDemo = false; var d = $('.demo-done'); if (d) d.remove(); demoPlay(draw.q, DW.guide(draw.q)); });
    if ((b = $('#confirm-yes'))) b.addEventListener('click', function () { sfx.pick(); if (draw.onYes) draw.onYes(); });
    if ((b = $('#confirm-no'))) b.addEventListener('click', function () { sfx.pick(); draw.stage = 'confirmNo'; renderDraw(); });
    if ((b = $('#confirm-look'))) b.addEventListener('click', function () { sfx.pick(); if (draw.onLook) draw.onLook(); });
    if ((b = $('#confirm-redraw'))) b.addEventListener('click', function () { sfx.pick(); draw.stage = drawBack(); renderDraw(); });
    if ((b = $('#g-continue'))) b.addEventListener('click', function () { sfx.pick(); draw.step++; draw.gres = null; draw.afterDemo = false; draw.stage = drawBack(); renderDraw(); });
    if ((b = $('#draw-board'))) b.addEventListener('click', function () { sfx.pick(); draw.stage = 'board'; renderDraw(); });
    if ((b = $('#draw-next'))) b.addEventListener('click', function () { sfx.pick(); drawNext(); drawTop(); });
    if ((b = $('#draw-skip'))) b.addEventListener('click', function () { sfx.pick(); drawNext(); drawTop(); });
    if ((b = $('#draw-retry'))) b.addEventListener('click', function () { sfx.pick(); draw.stage = drawBack(); renderDraw(); });
    if ((b = $('#draw-show'))) b.addEventListener('click', function () {
      sfx.pick(); draw.shown = true; renderDraw();
    });
  }
  function markFailText(reason) {   // PROTOTYPE: say why marking failed, so it can be fixed
    var x = String(reason || '');
    if (/429|quota|exhaust|resource/i.test(x)) return 'The AI marker has hit its usage limit for now. Wait a minute and try again.';
    if (/app.?check|attest|permission|403/i.test(x)) return 'The AI marker refused the request (App Check / permission). Ask the app owner to check Firebase.';
    if (/timeout|slow|503|unavailable|overload/i.test(x)) return 'The AI marker is very busy right now and did not answer in time. Try again in a moment.';
    if (/network|fetch|offline|failed to fetch/i.test(x)) return 'No internet connection. Connect and try again.';
    return 'Marking is busy or offline. Please try again.' + (x ? ' (' + x.slice(0, 60) + ')' : '');
  }
  function drawTop() { window.scrollTo(0, 0); var sc = $('#screen-draw .scroll'); if (sc) sc.scrollTop = 0; }
  function drawCheck(f) {
    if (!/^image\//.test(f.type)) { toast('Please choose an image'); return; }
    if (!window.OrgoVision || !OrgoVision.available()) { toast('Marking needs the internet. Connect and try again.'); return; }
    if (draw.photo) URL.revokeObjectURL(draw.photo);
    draw.photo = URL.createObjectURL(f); draw.stage = 'checking'; draw.cancelled = false; sfx.pick(); renderDraw(); drawTop();
    var want = draw.q, guided = drawGuided() && DW.GUIDE_TYPES[want.t], step = draw.step || 0;
    if (guided && DW.ready()) { var GG = DW.guide(want); if (GG[step] && GG[step].nocheck) { step = GG.length - 1; draw.step = step; } }   // a hint-only step: check the whole answer
    draw.second = false;
    function readNow(careful) {
      return Promise.all([OrgoVision.readDrawing(f, { careful: careful, board: draw.src === 'board' }), DW.load()]).then(function (r) {
        if (draw.q !== want || draw.cancelled) return;
        var read = r[0];
        if (read.status !== 'ok') { draw.stage = drawBack(); renderDraw(); toast(markFailText(read.reason), 4200); return; }
        draw.read = read; draw.second = !!careful;
        draw.stage = read.readable && read.structures.length ? 'confirm' : 'confirmNo';
        sfx.pick(); renderDraw();
      }, function () {
        if (draw.q !== want || draw.cancelled) return;
        draw.stage = drawBack(); renderDraw(); toast('Could not load the marker. Check your internet.', 2600);
      });
    }
    draw.onYes = function () {   // the student agrees with the reading: mark it with RDKit straight away
      if (guided) gfinish(DW.guideCheck(want, draw.read, step)); else finish(DW.mark(want, draw.read));
    };
    draw.onLook = function () {
      draw.stage = 'checking'; renderDraw();
      $('#draw-body .snap-checking p') && ($('#draw-body .snap-checking p').textContent = 'Taking a closer look with the stronger AI…');
      readNow(true);
    };
    // PROTOTYPE: a lines-only board drawing (a carbon skeleton) is read on the phone at once – no AI, no waiting.
    // Only used when that reading is the right answer; anything else still goes to the AI as before.
    function quickRead() {
      if (draw.src !== 'board' || !DW.ready() || !DW.strokeSmiles) return false;
      var smi = null; try { smi = DW.strokeSmiles(WB.strokes); } catch (e) { smi = null; }
      if (!smi) return false;
      var read = { status: 'ok', readable: true, structures: [{ smiles: smi, style: 'skeletal' }], seen: 'carbon skeleton', timing: { total: 0, model: 'on the phone' } };
      var good = false;
      try { good = guided ? DW.guideCheck(want, read, step).ok : DW.mark(want, read).result === 'right'; } catch (e) { good = false; }
      if (!good) return false;
      draw.read = read; draw.second = false; draw.stage = 'confirm'; sfx.pick(); renderDraw();
      return true;
    }
    if (!quickRead()) readNow(false);
    function gfinish(g) {
      draw.gres = g; draw.stage = 'gstep';
      var last = DW.guide(want)[step].final;
      if (last && !g.unclear) { var dsid = null; try { dsid = (DW.info(want.smi).series || [])[0] || null; } catch (e) { /* class unknown */ } studyRec('draw', dsid, g.ok); }
      if (g.ok) { if (last) sfx.win(); else sfx.match(); } else sfx.bad();
      save(); renderDraw();
    }
    function finish(res) {
      draw.res = res; draw.stage = 'result';
      if (res.result !== 'unclear') {
        var dsid = null; try { dsid = (DW.info(want.smi).series || [])[0] || null; } catch (e) { /* class unknown */ }
        studyRec('draw', dsid, res.result === 'right');
        draw.tries++;
        var st = drawStore();
        if (res.result === 'right') {
          st.done++; st.right++;
          if (!draw.shown) { draw.paid = true; st.coins += DRAW_COINS; bank().earned += DRAW_COINS; }
          sfx.win();
        } else sfx.bad();
        save();
      }
      renderDraw();
    }
  }
  function drawIntro(then, guided) {   // PROTOTYPE: short looping demos (propan-2-ol): Normal and Guided (step by step)
    var q = DQ.filter(function (x) { return x.id === 'd140'; })[0];
    var pic = q ? q.askel.replace(/width='260px' height='150px' viewBox='0 0 260 150'/, "viewBox='86 36 88 76'") : '';
    var demo = '<div class="snap-demo draw-demo" role="img" aria-label="Demo: the question asks for propan-2-ol, you draw it on the board, the game shows how it read your drawing and you tap Yes, then it is marked correct for +' + DRAW_COINS + ' coins.">' +
      '<div class="sd-screen">' +
        '<div class="sd-s sd-1"><div class="eyebrow">Name → structure</div><small>Draw the structure of</small><b class="dd-name">propan-2-ol</b></div>' +
        '<div class="sd-s sd-2 dd-board"><svg viewBox="0 0 200 140" class="dd-ink" aria-hidden="true"><path class="dd-p1" d="M48 112 Q74 96 100 84 Q126 98 152 112"/><path class="dd-p2" d="M100 84 Q101 68 100 52"/>' +
          '<text class="dd-oh" y="44" text-anchor="middle"><tspan x="100">O</tspan><tspan x="115">H</tspan></text></svg><span class="dd-pen">' + ico('pencil') + '</span><span class="dd-mark">' + ico('check') + ' Check</span></div>' +
        '<div class="sd-s sd-3"><div class="eyebrow">Is this what you drew?</div><div class="dd-mol">' + pic + '</div><span class="dd-yes">Yes, mark it</span></div>' +
        '<div class="sd-s sd-4"><span class="dd-tick">' + ico('check') + '</span><b>Correct!</b><span class="sd-pts">+' + DRAW_COINS + ' coins</span></div>' +
      '</div>' +
      '<div class="sd-caps">' + ['Read the question', 'Draw it on the board', 'Check how it was read', 'Get it marked'].map(function (c, i) { return '<span class="sd-cap sd-c' + (i + 1) + '"><b>' + (i + 1) + '</b>' + c + '</span>'; }).join('') + '</div>' +
      '<div class="sd-dots"><i class="d1"></i><i class="d2"></i><i class="d3"></i><i class="d4"></i></div></div>';
    var chain = '<path d="M48 112 Q74 96 100 84 Q126 98 152 112"/>', ohb = '<path d="M100 84 Q101 68 100 52"/>';
    var board = function (cls, inner) { return '<svg viewBox="0 0 200 140" class="dd-ink ' + cls + '" aria-hidden="true">' + inner + '</svg>'; };
    var gdemo = '<div class="snap-demo guide-demo" role="img" aria-label="Guided demo: open step 1, Carbon skeleton, and tap Show me this step. The demo draws the 3-carbon chain and disappears. You draw it yourself and check the step. Step 2, Functional group: add the OH on carbon 2 and check it. Both steps done.">' +
      '<div class="sd-screen">' +
        '<div class="sd-s g-1"><div class="gd-step"><i>1</i><b>Carbon skeleton</b></div><small>propan-2-ol: <b>prop-</b> = 3 carbons in a chain</small><span class="gd-btn gd-show">▶ Show me this step</span></div>' +
        '<div class="sd-s g-2 dd-board gd-watch"><span class="gd-tag">Watch: how to draw the carbon skeleton</span>' + board('gd-demo', chain) + '</div>' +
        '<div class="sd-s g-3 dd-board"><span class="gd-tag mine">Step 1 · draw the carbon skeleton</span>' + board('gd-mine', chain) + '<span class="dd-pen gd-pen1">' + ico('pencil') + '</span><span class="dd-mark gd-c1">' + ico('check') + ' Check step 1</span><span class="gd-ok gd-ok1">✓</span></div>' +
        '<div class="sd-s g-4 dd-board"><span class="gd-tag mine">Step 2 · draw the functional group on it</span>' + board('gd-fg', chain + ohb + '<text class="gd-oh" y="44" text-anchor="middle"><tspan x="100">O</tspan><tspan x="115">H</tspan></text>') + '<span class="dd-pen gd-pen2">' + ico('pencil') + '</span><span class="dd-mark gd-c2">' + ico('check') + ' Check step 2</span><span class="gd-ok gd-ok2">✓</span></div>' +
        '<div class="sd-s g-5"><div class="gd-step done"><i>✓</i><b>Carbon skeleton</b></div><div class="gd-step done"><i>✓</i><b>Functional group</b></div><b class="gd-fin">All steps done!</b></div>' +
      '</div>' +
      '<div class="sd-caps">' + ['Step 1: tap “Show me this step”', 'Watch how to draw the carbon skeleton', 'Step 1: draw the carbon skeleton yourself', 'Step 2: draw the functional group on it', 'Done – both steps are right!'].map(function (c, i) { return '<span class="sd-cap g-c' + (i + 1) + '"><b>' + (i + 1) + '</b>' + c + '</span>'; }).join('') + '</div>' +
      '<div class="sd-dots"><i class="g-d1"></i><i class="g-d2"></i><i class="g-d3"></i><i class="g-d4"></i><i class="g-d5"></i></div></div>';
    openModal('<h2>How Draw It! works</h2>' +
      '<div class="seg dd-seg" role="tablist"><button role="tab" data-m="n"' + (guided ? '' : ' class="on" aria-selected="true"') + '>Normal</button><button role="tab" data-m="g"' + (guided ? ' class="on" aria-selected="true"' : '') + '>Guided</button></div>' +
      '<div class="dd-pane" data-m="n"' + (guided ? ' hidden' : '') + '>' + demo + '<p class="small-note">You can also draw on paper and take a photo. Stuck? Switch to Guided and it shows you step by step.</p></div>' +
      '<div class="dd-pane" data-m="g"' + (guided ? '' : ' hidden') + '>' + gdemo + '<p class="small-note">Guided breaks each question into steps. Watch the demo, then draw that step yourself – the demo disappears so you do the thinking. Practice only – no coins.</p></div>',
      [{ label: 'Start drawing', onClick: then }]);
    $('#modal').classList.add('wide');
    $('#modal').querySelectorAll('.dd-seg button').forEach(function (bt) {
      bt.addEventListener('click', function () {
        var m = bt.getAttribute('data-m');
        $('#modal').querySelectorAll('.dd-seg button').forEach(function (x) { var on = x === bt; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); });
        $('#modal').querySelectorAll('.dd-pane').forEach(function (pn) { pn.hidden = pn.getAttribute('data-m') !== m; if (!pn.hidden) pn.getAnimations({ subtree: true }).forEach(function (an) { an.currentTime = 0; }); });
      });
    });
  }
  function openDraw() {
    if (!openDraw.how) { openDraw.how = true; $('#draw-body').addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#draw-how')) { sfx.pick(); drawIntro(function () {}); } }); }
    if (!DQ.length) $('#draw-body').innerHTML = '<div class="card snap-mission snap-checking"><div class="spinner" aria-hidden="true"></div><p>Loading questions…</p></div>';
    DW.load().catch(function () {});   // start loading the marker (RDKit) while the player draws
    loadDrawBank().then(function () {
      if (current !== 'draw') return;
      if (!warmDrawPick()) { if (!draw.q) drawNext(); else renderDraw(); }
      var dst = drawStore(); if (!dst.intro) { dst.intro = true; save(); drawIntro(function () {}); }
    }, function () { $('#draw-body').innerHTML = '<div class="card snap-mission"><h2>Could not load Draw It!</h2><p>Check your internet, then open it again.</p><div class="btns"><button class="btn" id="draw-reload">Try again</button></div></div>';
      $('#draw-reload').addEventListener('click', openDraw); });
    if (window.OrgoVision && OrgoVision.warm) OrgoVision.warm();   // and get the AI connection ready, so the first marking is quicker
  }

  /* ---------------- Battle (1 vs 1, online) ----------------
     Both players get the same 7-series board (same seed and layout). Fastest to clear it wins
     BATTLE_WIN_PTS points. Filling your tray, or leaving, loses. No boss, no ? blocks. */
  var BATTLE_WIN_PTS = 50, BATTLE_WAIT_MS = 60000, BATTLE_LEFT_MS = 30000;
  var BT = null;   // the current battle
  function battleStore() { var s = load(); s.battle = s.battle || { wins: 0, losses: 0, points: 0 }; return s.battle; }
  function renderBattleLobby() {   // the Battle tab
    var b = battleStore(), lv = load().botLevel || 'normal';
    var tab = load().battleTab === 'bot' ? 'bot' : 'online';
    $('#battle-body').innerHTML = '<div class="seg bt-pick" id="bt-pick" role="tablist">' + [['online', ico('swords') + ' Online match'], ['bot', BOT_FACE + ' Play with bot']].map(function (x) {
        return '<button role="tab" data-bt="' + x[0] + '" class="' + (tab === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="card bt-wait bt-choice bt-online' + (tab === 'online' ? '' : ' hidden') + '">' + bigIcon('swords') + '<h2>Race another student</h2>' +
      '<p>You and your opponent get the same board of 7 classes. Fastest to clear it wins <b>+' + BATTLE_WIN_PTS + ' points</b>. A full tray or leaving loses.</p>' +
      '<div class="result-grid"><div><small>Won</small><b>' + b.wins + '</b></div><div><small>Lost</small><b>' + b.losses + '</b></div><div><small>Battle points</small><b>' + b.points + '</b></div><div><small>Needs</small><b>Online · signed in</b></div></div>' +
      '<div class="btns"><button class="btn" id="btn-battle">Find an opponent</button></div></div>' +
      '<div class="card bt-wait bt-choice bt-bot' + (tab === 'bot' ? '' : ' hidden') + '">' + '<div class="bot-face" aria-hidden="true">' + BOT_FACE + '</div><h2>Race a bot</h2>' +
      '<p>No one online? Battle a lab bot on the same kind of board. Works offline, any time. Bot battles are practice: they don\'t count for the Battle ranking.</p>' +
      '<div class="seg bot-seg" id="bot-seg">' + Object.keys(BOTS).map(function (k) { return '<button data-bot="' + k + '" class="' + (k === lv ? 'on' : '') + '">' + BOTS[k].label + '</button>'; }).join('') + '</div>' +
      '<p class="bot-note" id="bot-note"></p>' +
      '<div class="result-grid"><div><small>Bot wins</small><b>' + (b.botWins || 0) + '</b></div><div><small>Bot losses</small><b>' + (b.botLosses || 0) + '</b></div></div>' +
      '<div class="btns"><button class="btn" id="btn-bot">Battle the bot</button></div></div>';
    $('#btn-battle').addEventListener('click', openBattle);
    $('#bt-pick').addEventListener('click', function (e) {
      var t = e.target.closest('[data-bt]'); if (!t) return;
      load().battleTab = t.getAttribute('data-bt'); save(); sfx.pick(); renderBattleLobby();
    });
    function note(k) { var x = BOTS[k]; $('#bot-note').innerHTML = '<b>' + x.name + '</b> · ' + x.desc; }
    note(lv);
    $('#bot-seg').addEventListener('click', function (e) {
      var t = e.target.closest('[data-bot]'); if (!t) return;
      var k = t.getAttribute('data-bot'); load().botLevel = k; save(); sfx.pick();
      $('#bot-seg').querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === t); }); note(k);
    });
    $('#btn-bot').addEventListener('click', function () { openBotBattle(load().botLevel || 'normal'); });
  }
  /* ---------------- PROTOTYPE: Battle a bot (offline) ----------------
     Same 7-class board as an online battle. The bot clears one set every few seconds (its speed depends on the level);
     the player wins by clearing the board first. Practice only: no battle points and no ranking. */
  var BOTS = {
    easy: { label: 'Easy', name: 'Bunsen Bot', secs: [24, 34], desc: 'slow and steady – about 3 to 4 minutes for the board' },
    normal: { label: 'Normal', name: 'Beaker Bot', secs: [15, 22], desc: 'a fair race – about 2 to 2½ minutes' },
    hard: { label: 'Hard', name: 'Catalyst Bot', secs: [9, 13], desc: 'very fast – about 1 to 1½ minutes' }
  };
  var BOT_FACE = '<svg viewBox="0 0 64 64" width="64" height="64"><rect x="12" y="18" width="40" height="32" rx="9" fill="#D9EBDD" stroke="#1F4035" stroke-width="3"/>' +
    '<circle cx="25" cy="33" r="5" fill="#1F4035"/><circle cx="39" cy="33" r="5" fill="#1F4035"/><circle cx="26.5" cy="31.5" r="1.6" fill="#fff"/><circle cx="40.5" cy="31.5" r="1.6" fill="#fff"/>' +
    '<path d="M26 43h12" stroke="#1F4035" stroke-width="3" stroke-linecap="round"/><path d="M32 18v-7" stroke="#1F4035" stroke-width="3"/><circle cx="32" cy="9" r="4" fill="#D8B65D" stroke="#1F4035" stroke-width="2.5"/>' +
    '<rect x="6" y="28" width="6" height="12" rx="3" fill="#B7D0B2" stroke="#1F4035" stroke-width="2.5"/><rect x="52" y="28" width="6" height="12" rx="3" fill="#B7D0B2" stroke="#1F4035" stroke-width="2.5"/></svg>';
  var BOT = null;
  function openBotBattle(level) {
    var x = BOTS[level] || BOTS.normal, m = { name: (load().profile || {}).username || 'You', cls: (load().profile || {}).className || '' };
    BOT = { level: level, name: x.name, secs: x.secs, prog: 0, at: [], over: false };
    show('battle');
    var n = 3;
    $('#battle-body').innerHTML = '<div class="card bt-vs"><div class="eyebrow">Bot battle · ' + x.label + '</div><div class="vs-row">' +
      '<div class="vs-p"><b>' + esc(m.name) + '</b><small>' + esc(m.cls) + '</small><span>You</span></div><div class="vs-x">VS</div>' +
      '<div class="vs-p"><div class="bot-face small">' + BOT_FACE + '</div><b>' + x.name + '</b><span>Bot</span></div></div>' +
      '<p>Same kind of board as an online battle: 7 classes. Clear it before ' + x.name + ' does!</p><div class="vs-count" id="vs-count">3</div></div>';
    sfx.hint();
    var tm = setInterval(function () {
      n--; var c = $('#vs-count');
      if (n > 0) { if (c) c.textContent = n; sfx.pick(); return; }
      clearInterval(tm);
      if (!BOT || BOT.over) return;
      startGame('battle', { bot: true });
      var t = 0; for (var i = 0; i < G.totalSets; i++) { t += (x.secs[0] + Math.random() * (x.secs[1] - x.secs[0])) * 1000; BOT.at.push(t); }
      BOT.tick = setInterval(botTick, 250);
      renderOpp();
    }, 900);
  }
  function botTick() {
    if (!BOT || BOT.over || !G || G.status !== 'playing') return;
    var e = elapsed(), n = BOT.at.filter(function (t) { return t <= e; }).length;
    if (n !== BOT.prog) { BOT.prog = n; renderOpp(); bump('#hud-opp'); }
    if (BOT.prog >= G.totalSets) { G.status = 'lost'; stopTimer(); botEnd(false, BOT.name + ' cleared the board first.'); }
  }
  function botEnd(won, why) {
    if (!BOT || BOT.over) return;
    BOT.over = true; clearInterval(BOT.tick); stopTimer();
    var b = battleStore(); if (won) b.botWins = (b.botWins || 0) + 1; else b.botLosses = (b.botLosses || 0) + 1;
    var bCoins = earnCoins(G ? G.score : 0, 'battle');
    var s = load(); s.history.push({ mode: 'bot', won: won, time: Math.round(elapsed()), score: G ? G.score : 0, date: Date.now() });
    if (s.history.length > 50) s.history = s.history.slice(-50);
    save();
    if (won) sfx.win(); else sfx.lose();
    var lv = BOT.level, name = BOT.name, prog = BOT.prog, harder = lv === 'easy' ? 'normal' : lv === 'normal' ? 'hard' : null;
    var grid = '<div class="result-grid"><div><small>You</small><b>' + (won ? fmtTime(elapsed()) : (G ? G.setsCleared : 0) + '/' + (G ? G.totalSets : 7) + ' sets') + '</b></div>' +
      '<div><small>' + name + '</small><b>' + prog + '/' + (G ? G.totalSets : 7) + ' sets</b></div></div>';
    $('#hud-opp').classList.add('hidden');
    BOT = null;
    openModal(bigIcon(won ? 'trophy' : 'swords', !won) + '<h2>' + (won ? 'You beat the bot!' : 'The bot wins') + '</h2><p>' + why + '</p>' + grid + '<div class="coin-earned">' + coinHtml('+' + bCoins) + ' coins for your lab</div>', [
      won && harder ? { label: 'Try ' + BOTS[harder].label + ' bot', onClick: function () { load().botLevel = harder; save(); openBotBattle(harder); } } : null,
      { label: 'Rematch', cls: won && harder ? 'alt' : '', onClick: function () { openBotBattle(lv); } },
      { label: 'Home', cls: 'alt', onClick: function () { show('home'); } }
    ]);
  }
  function me() { var u = C.user(), pf = load().profile || {}; return { uid: u.uid, name: pf.username || firstName(), cls: pf.className || '' }; }
  function openBattle() {
    if (!navigator.onLine) { toast('Battle needs an internet connection', 2400); return; }
    if (!C || !C.user()) {
      openModal(bigIcon('swords') + '<h2>Sign in to Battle</h2><p>Battle matches you with another student online, so you need to be signed in with Google. ' +
        'Your opponent sees your username and class, and your battle points are saved to your account.</p>', [
        location.protocol === 'file:' ? null : { label: GOOGLE_G + ' Sign in with Google', onClick: doSignIn },
        { label: 'Not now', cls: 'alt' }]);
      return;
    }
    if (!(load().profile && load().profile.username)) { askProfile(); return; }
    BT = { id: null, role: null, opp: null, unsub: null, beat: null, started: false, over: false, t0: Date.now(), lastOppSeen: 0, oppSeenVal: null, data: null };
    show('battle'); renderBattleWait('Finding an opponent…');
    C.findBattle(me()).then(function (r) {
      if (!BT || BT.over) { if (r.role === 'p1') C.cancelBattle(r.id); return; }
      BT.id = r.id; BT.role = r.role;
      BT.unsub = C.watchBattle(r.id, onBattle, function (e) { battleError(e); });
      BT.beat = setInterval(battleBeat, 8000);
    }).catch(battleError);
    BT.waitTimer = setInterval(function () {
      var s = Math.round((Date.now() - BT.t0) / 1000), t = $('#bt-wait-s'); if (t) t.textContent = s + ' s';
      if (BT && !BT.started && Date.now() - BT.t0 > BATTLE_WAIT_MS) battleNoOne();
    }, 1000);
  }
  function battleError(e) { battleCleanup(); openModal(bigIcon('swords', true) + '<h2>Battle unavailable</h2><p>' + C.explain(e) + '</p>', [{ label: 'OK', onClick: function () { show('battle'); } }]); }
  function renderBattleWait(msg) {
    $('#battle-body').innerHTML = '<div class="card bt-wait"><div class="spinner" aria-hidden="true"></div><h2>' + msg + '</h2>' +
      '<p>Waiting for another student to tap Battle… <b id="bt-wait-s">0 s</b></p><p class="small-note">Tip: ask a classmate to tap Battle at the same time.</p>' +
      '<button class="btn alt" id="bt-cancel">Cancel</button></div>';
    $('#bt-cancel').addEventListener('click', function () { leaveWaiting(); renderBattleLobby(); });
  }
  function leaveWaiting() { if (BT && BT.id && !BT.started) C.cancelBattle(BT.id).catch(function () {}); battleCleanup(); }
  function battleNoOne() {
    var id = BT && BT.id; leaveWaiting();
    $('#battle-body').innerHTML = '<div class="card bt-wait"><h2>No opponent found</h2><p>Nobody else is looking for a battle right now. Try again in a moment, or ask a classmate to tap Battle at the same time.</p>' +
      '<div class="btns"><button class="btn" id="bt-retry">Try again</button><button class="btn alt" id="bt-home">Back</button></div></div>';
    $('#bt-retry').addEventListener('click', openBattle); $('#bt-home').addEventListener('click', renderBattleLobby);
  }
  function battleCleanup() {
    if (!BT) return;
    if (BT.unsub) BT.unsub(); clearInterval(BT.beat); clearInterval(BT.waitTimer); clearInterval(BT.leftTimer);
    BT.over = true; BT = null; $('#hud-opp').classList.add('hidden');
  }
  function battleBeat() {   // heartbeat: tells the opponent we're still here (and keeps a waiting battle joinable)
    if (!BT || !BT.id || !C.user()) return;
    var up = {}; up['seen.' + C.user().uid] = Date.now();
    if (!BT.started && BT.role === 'p1') up.t = Date.now();
    C.updateBattle(BT.id, up).catch(function () {});
  }
  function onBattle(x) {
    if (!BT || !x) return;
    BT.data = x;
    var uid = C.user().uid;
    if (x.status === 'cancelled') return;
    if (!BT.started && x.status === 'playing' && x.p2) {
      BT.started = true; clearInterval(BT.waitTimer);
      BT.opp = x.p1.uid === uid ? x.p2 : x.p1;
      BT.lastOppSeen = Date.now();
      battleCountdown(x);
      return;
    }
    if (!BT.started || !BT.opp) return;
    // opponent heartbeat (compare changes, not clocks)
    var os = (x.seen || {})[BT.opp.uid];
    if (os !== BT.oppSeenVal) { BT.oppSeenVal = os; BT.lastOppSeen = Date.now(); }
    renderOpp();
    if (x.winner && !BT.ended) battleEnd(x);
  }
  function battleCountdown(x) {
    var n = 3, o = BT.opp, m = me();
    $('#battle-body').innerHTML = '<div class="card bt-vs"><div class="eyebrow">Opponent found!</div><div class="vs-row">' +
      '<div class="vs-p"><b>' + esc(m.name) + '</b><small>' + esc(m.cls) + '</small><span>You</span></div><div class="vs-x">VS</div>' +
      '<div class="vs-p"><b>' + esc(o.name) + '</b><small>' + esc(o.cls) + '</small><span>Opponent</span></div></div>' +
      '<p>Same board, 7 classes. Fastest to clear it wins <b>+' + BATTLE_WIN_PTS + ' points</b>. A full tray or leaving loses.</p><div class="vs-count" id="vs-count">3</div></div>';
    sfx.hint();
    var tm = setInterval(function () {
      n--; var c = $('#vs-count');
      if (n > 0) { if (c) c.textContent = n; sfx.pick(); return; }
      clearInterval(tm);
      if (!BT || BT.over) return;
      startGame('battle', { seed: x.seed, cols: x.cols, aspect: x.aspect, fitRows: x.fitRows || 5, battle: true });   // same layout for both players
      BT.leftTimer = setInterval(function () {
        if (BT && !BT.ended && Date.now() - BT.lastOppSeen > BATTLE_LEFT_MS) battleFinish({ time: Math.round(elapsed()), left: true });
      }, 5000);
      renderOpp();
    }, 900);
  }
  function esc(t) { return String(t || '').replace(/[<&]/g, function (c) { return c === '<' ? '&lt;' : '&amp;'; }); }
  /* PROTOTYPE: Battle tug-of-war bar – your icon (blue) vs your opponent's (red), sets cleared, two boxing gloves meeting where the race stands */
  var GLOVE = function (c, d) { return '<svg viewBox="0 0 40 32" class="glove" aria-hidden="true"' + (d ? ' style="transform:scaleX(-1)"' : '') + '><path d="M4 9q0-5 6-5h10q6 0 9 3l6 5q3 3 0 7l-6 5q-3 3-9 3H10q-6 0-6-5z" fill="' + c + '" stroke="#1b2430" stroke-width="2"/><path d="M20 6v20M27 9v14" stroke="#1b2430" stroke-width="1.6" opacity=".45"/><path d="M8 8q3-2 7 0" stroke="#fff" stroke-width="2" opacity=".5" fill="none"/></svg>'; };
  function renderOpp() {
    if (!G || G.mode !== 'battle') return;
    var oppName, oppIcon, n;
    if (BOT) { oppName = BOT.name + ' (bot)'; oppIcon = '<span class="tug-av bot">' + BOT_FACE + '</span>'; n = BOT.prog; }
    else if (BT && BT.opp) { var x = BT.data || {}; oppName = BT.opp.name + (BT.opp.cls ? ' · ' + BT.opp.cls : ''); oppIcon = avatar(BT.opp.name || '?'); n = (x.prog || {})[BT.opp.uid] || 0; }
    else return;
    var s = load(), meName = ((s.profile || {}).username || firstName() || 'You'), mine = G.setsCleared || 0, tot = G.totalSets || 1;
    var meIcon = (ME && ME.avatarHtml && ME.avatarHtml()) ? '<span class="tug-av mine">' + ME.avatarHtml() + '</span>' : avatar(meName);
    var share = mine + n ? mine / (mine + n) : 0.5, pos = Math.round(12 + share * 76);   // where the gloves meet (12%–88%)
    var el = $('#hud-opp'); el.classList.remove('hidden'); el.classList.add('tug-wrap');
    el.innerHTML = '<div class="tug">' +
      '<div class="tug-p me">' + meIcon + '<small>' + esc(meName) + '</small></div>' +
      '<div class="tug-mid"><div class="tug-bar"><i class="tug-blue" style="width:' + pos + '%"></i><i class="tug-red" style="left:' + pos + '%"></i>' +
        '<span class="tug-gloves" style="left:' + pos + '%">' + GLOVE('#2f6fdb') + GLOVE('#d8402f', true) + '</span></div>' +
        '<div class="tug-nums"><b class="me">' + mine + '<small>/' + tot + ' sets</small></b><b class="op">' + n + '<small>/' + tot + ' sets</small></b></div></div>' +
      '<div class="tug-p op">' + oppIcon + '<small>' + esc(oppName) + '</small></div></div>';
  }
  function battleProgress() { if (BOT) return; if (BT && BT.id && G) { var up = {}; up['prog.' + C.user().uid] = G.setsCleared; C.updateBattle(BT.id, up).catch(function () {}); } }
  /* my round ended (cleared, tray full or left) */
  function battleFinish(res) {
    if (!BT || BT.ended || BT.finishing) return;
    BT.finishing = true; stopTimer();
    var uid = C.user().uid;
    var send = { time: res.time, lost: !!res.lost };
    if (res.quit) send.quit = true;
    if (res.left) { send = { time: res.time, lost: false, oppLeft: true }; G.status = 'won'; }
    C.finishBattle(BT.id, uid, BT.opp.uid, send).then(function () { /* the snapshot shows the winner */ })
      .catch(function () { battleEnd({ winner: res.lost ? BT.opp.uid : uid, result: {} }); });
  }
  function battleEnd(x) {
    if (!BT || BT.ended) return;
    BT.ended = true; stopTimer(); clearInterval(BT.leftTimer); clearInterval(BT.beat);
    var uid = C.user().uid, won = x.winner === uid, b = battleStore(), r = x.result || {};
    var mine = r[uid], theirs = r[BT.opp.uid], opp = BT.opp;
    if (G && G.status === 'playing') G.status = won ? 'won' : 'lost';
    if (won) { b.wins++; b.points += BATTLE_WIN_PTS; load().xp += BATTLE_WIN_PTS; } else b.losses++;
    var bCoins = earnCoins(G ? G.score : 0, 'battle');
    if (won && mine && !mine.lost && !mine.oppLeft && G && G.status === 'won') queueRank('battle', G.score, mine.time, G.picks || 0, G.setsCleared * G.types.length);
    if (STUDY) setTimeout(function () { STUDY.roundDone(); }, 0);
    var s = load(); s.history.push({ mode: 'battle', won: won, time: Math.round(mine ? mine.time : elapsed()), score: G ? G.score : 0, date: Date.now() });
    if (s.history.length > 50) s.history = s.history.slice(-50);
    save();
    var why = won ? (theirs && theirs.quit ? esc(opp.name) + ' left the battle.' : theirs && theirs.lost ? esc(opp.name) + '\'s tray filled up.' : mine && mine.oppLeft ? esc(opp.name) + ' left the battle (lost connection).' : 'You cleared the board first!')
      : (mine && mine.quit ? 'You left the battle.' : mine && mine.lost ? 'Your tray filled up.' : esc(opp.name) + ' cleared the board first.');
    var grid = '<div class="result-grid"><div><small>You</small><b>' + (mine && !mine.lost ? fmtTime(mine.time) : won ? fmtTime(elapsed()) : '–') + '</b></div>' +
      '<div><small>' + esc(opp.name) + '</small><b>' + (theirs && !theirs.lost ? fmtTime(theirs.time) : '–') + '</b></div>' +
      '<div><small>Your sets</small><b>' + (G ? G.setsCleared : 0) + '/' + (G ? G.totalSets : 7) + '</b></div><div><small>Battle points</small><b>' + b.points + (won ? ' (+' + BATTLE_WIN_PTS + ')' : '') + '</b></div></div>';
    if (won) sfx.win(); else sfx.lose();
    var id = BT.id; battleCleanup();
    openModal(bigIcon(won ? 'trophy' : 'swords', !won) + '<h2>' + (won ? 'You win!' : 'You lose') + '</h2><p>' + why + '</p>' + grid + '<div class="coin-earned">' + coinHtml('+' + bCoins) + ' coins for your lab</div>', [
      { label: 'Battle again', onClick: openBattle },
      { label: 'Home', cls: 'alt', onClick: function () { show('home'); } }
    ]);
  }

  /* ---------------- Coins, My Lab and power-ups ----------------
     Every round (except Beginner) pays coins = 5% of its final score. Coins renovate the dusty lab (10 jobs), then buy
     apparatus, decorations and upgrades, and coin-only power-ups (no time or score penalty). */
  var LB = window.Lab, LP = window.LabPlay;   // LabPlay: taps, arranging, plushies and experiments in the lab (js/labplay.js)
  function bank() { return load().bank; }
  /* accounts that used to have unlimited coins (stored as SHA-256 of the sign-in email, so the emails aren't published).
     Since Dec 2026 they get a one-time 2000 coins instead (bank.cap2000 marks it as done) and spend them like everyone else. */
  var UNLIMITED = ['74f09e55df57782ce4a6a654a16010f5da48ea0670111b7ce216a503fe6b6f18', '5e13ae7cdc4c91a85c77c64645c0bad0473ea2c3b22ccf8d8be89ec25a81c2aa', 'ad1978cfb4fef059c7f36cecaeb2c83b32d3fdf36d5cff817f4aba3409f4e34d'];
  var tester = false;
  var TESTERS = ['74f09e55df57782ce4a6a654a16010f5da48ea0670111b7ce216a503fe6b6f18', 'ad1978cfb4fef059c7f36cecaeb2c83b32d3fdf36d5cff817f4aba3409f4e34d'];   // every mode unlocked, for testing
  /* One-time coin gifts for one account each (SHA-256 of the normalised email, so no email is in the code).
     Kept in bank.gifts and added on top of earned coins, so syncing between devices never loses or repeats them. */
  var GIFTS = [{ h: '3445d4038af9bf97f6ee7b2aa44b2fd375c48d667bb47c465f9d1a2bc76bcce7', id: 'gift-2026-12-13', coins: 3000 },
                { h: '3445d4038af9bf97f6ee7b2aa44b2fd375c48d667bb47c465f9d1a2bc76bcce7', id: 'gift-2026-12-13b', coins: 650 },
                { h: '3445d4038af9bf97f6ee7b2aa44b2fd375c48d667bb47c465f9d1a2bc76bcce7', id: 'gift-2026-12-13c', coins: 500 }];
  function checkUnlimited(u) {
    tester = false;
    if (!u || !u.email || !window.crypto || !crypto.subtle || !window.TextEncoder) return;
    var em = u.email.trim().toLowerCase(), at = em.lastIndexOf('@'), local = em.slice(0, at), dom = em.slice(at + 1);
    if (dom === 'gmail.com' || dom === 'googlemail.com') { em = local.split('+')[0].replace(/\./g, '') + '@gmail.com'; }   // Gmail ignores dots and +tags
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(em)).then(function (buf) {
      var hex = Array.from(new Uint8Array(buf)).map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      var lim = UNLIMITED.indexOf(hex) >= 0; tester = TESTERS.indexOf(hex) >= 0;
      var gift = 0;
      GIFTS.forEach(function (g) { if (g.h !== hex) return; var gb = bank(); gb.gifts = gb.gifts || {}; if (!gb.gifts[g.id]) { gb.gifts[g.id] = g.coins; gift += g.coins; } });
      if (gift) { save(); toast('You received ' + gift + ' coins for your lab!', 3200); if (current === 'home') renderHome(); if (current === 'lab') renderLab(); }
      if (lim) { var b = bank(); if (!b.cap2000) { b.earned = LB.priceOf(b) + 2000; b.cap2000 = true; save(); } }   // exactly 2000 coins left to spend, once
      if (lim || tester) { if (current === 'home') renderHome(); if (current === 'lab') renderLab(); }
    }).catch(function () {});
  }
  function coinsNow() { return LB.coins(bank()); }
  function coinHtml(n) { return '<span class="coin">' + ICON.coin + '<b>' + (n === Infinity ? '∞' : n) + '</b></span>'; }
  function earnCoins(score, mode) {
    if (mode === 'beginner') return 0;   // no coins from Beginner rounds
    var n = Math.max(0, Math.floor((score || 0) * LB.COIN_RATE));
    bank().earned += n; save();
    return n;
  }
  function labSky(w, h) { return S.skySvg(S.skyFor(new Date(), weatherCache()).sky, w, h); }
  function spend(cost, apply) {
    if (coinsNow() < cost) { sfx.bad(); toast('Not enough coins – you need ' + (cost - coinsNow()) + ' more. Play a round to earn some!', 2600); return false; }
    apply(); save(); sfx.match();
    return true;
  }

  /* PROTOTYPE: the lab opens at Level 3 (Lab Technician). Players who already started their lab keep it. */
  var LAB_LEVEL = 3;
  function labOpen() {
    var s = load(); if (s.labOpen) return true;
    var b = bank(); if (rankInfo(s.xp).level >= LAB_LEVEL || LB.fixedCount(b) > 0 || Object.keys(b.deco || {}).length || Object.keys(b.up || {}).length || Object.keys(b.buys || {}).length) { s.labOpen = true; save(); return true; }
    return false;
  }
  function labLockedInfo() { var s = load(), need = RANKS[LAB_LEVEL - 1][0]; return { need: need, left: Math.max(0, need - (s.xp || 0)), name: RANKS[LAB_LEVEL - 1][1], pct: Math.min(100, Math.round((s.xp || 0) / need * 100)) }; }
  function labLockedModal() {
    var li = labLockedInfo();
    openModal(bigIcon('lock') + '<h2>Your lab opens at Level ' + LAB_LEVEL + '</h2><p>Reach <b>' + li.name + '</b> to open your lab and its shop. You need <b>' + li.left + ' more XP</b>.</p>' +
      '<div class="lab-lock-bar"><i style="width:' + li.pct + '%"></i></div><p class="small-note">Win rounds from Easy up to earn XP. Keep the coins you win – you can spend them as soon as the lab opens.</p>', [{ label: 'OK' }]);
  }
  /* --- home banner: your own lab --- */
  function renderLabChip() {}   // PROTOTYPE: the lab itself is the button now (see tapLab)

  /* small picture of each shop item (power-ups use their own icons) */
  var ITEM_ICO = {
    trash: ICON.broom,
    boxes: '<path d="M3 8l9-4 9 4v9l-9 4-9-4z"/><path d="M3 8l9 4 9-4M12 12v9"/>',
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    benches: '<rect x="3" y="11" width="13" height="8" rx="2"/><path d="M6 11V9a2 2 0 0 1 2-2h3M19 3v4M17 5h4M20 11v3M18.5 12.5h3"/>',
    stools: '<rect x="4" y="4" width="16" height="3" rx="1"/><path d="M7 7l-2 14M17 7l2 14M8 14h8"/>',
    cabinet: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M12 3v18M10 11v2M14 11v2"/>',
    rack: '<path d="M5 3v18M19 3v18M5 7h14M5 12h14M5 17h14"/>',
    taps: '<path d="M4 8h8a3 3 0 0 1 3 3v2M8 8V5M5 5h6"/><path d="M15 16c-1 1.5-1.5 2.3-1.5 3a1.5 1.5 0 0 0 3 0c0-.7-.5-1.5-1.5-3z"/>',
    window: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M12 3v18M4 12h16"/>',
    walls: ICON.paint,
    plant: '<path d="M7 14h10l-1.5 7h-7z"/><path d="M12 14V8M12 9c0-3 2-5 5-5 0 3-2 5-5 5zM12 11c0-2.5-1.8-4-4.5-4 0 2.5 1.8 4 4.5 4z"/>',
    safety: '<path d="M2 10a2.5 2.5 0 0 1 2.5-2.5h15A2.5 2.5 0 0 1 22 10v3a3 3 0 0 1-3 3h-2.5l-2-2h-5l-2 2H5a3 3 0 0 1-3-3z"/><path d="M12 9.5v3"/>',
    clock: ICON.clock,
    poster: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M6 8h2M16 8h2M6 11h12M6 14h12M8 17h8"/>',
    beakers: '<path d="M5 3h9M6 3v16a2 2 0 0 0 2 2h3a2 2 0 0 0 2-2V3M6 12h7M16 9h3v10a2 2 0 0 1-2 2h-1"/>',
    model: '<circle cx="6" cy="7" r="2.5"/><circle cx="18" cy="7" r="2.5"/><circle cx="12" cy="17" r="3"/><path d="M8 8.5l2.5 6M16 8.5l-2.5 6M8.5 7h7"/>',
    burner: '<path d="M12 3c2 3 4 4.5 4 7a4 4 0 0 1-8 0c0-1.5 1-2.5 1.5-3.5.5 1.5 1.5 2 2.5 2 0-2-1-3.5 0-5.5z"/><path d="M10 14v4M14 14v4M6 21h12M8 18h8"/>',
    microscope: '<path d="M6 21h12M9 21v-2h6M13 19a6 6 0 0 0 5-6"/><path d="M8 3l4 1.2-2.6 8.2-4-1.2z"/><path d="M10 12.5l.8 3"/>',
    distill: '<circle cx="7" cy="15" r="5"/><path d="M7 10V5M5 5h4M8.5 7.5L21 13M19 12l-1 2.5M5 15h4"/>',
    'up-bench': '<path d="M2 9h20v3H2zM4 12v9M20 12v9M4 16h16"/>',
    'up-light': '<rect x="4" y="3" width="16" height="5" rx="1"/><path d="M12 8v2M7 12l-1.5 3M12 12v3.5M17 12l1.5 3"/>',
    'up-floor': '<rect x="3" y="3" width="18" height="18"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>'
  };
  /* PROTOTYPE: shop icons for apparatus/decorations = the item exactly as it is drawn in the lab (cut out of a lab drawing) */
  var DECO_PIC = {};
  function decoIcon(id) {
    if (DECO_PIC[id] != null) return DECO_PIC[id];
    var pic = '';
    try {
      var all = {}; LB.RENO.forEach(function (r) { all[r.id] = 1; });
      var only = {}; only[id] = 1;
      var tmp = document.createElement('div'); tmp.style.cssText = 'position:absolute;left:-9999px;top:0;width:400px;height:250px;visibility:hidden';
      tmp.innerHTML = LB.svg({ fix: all, deco: only, up: {} }, function () { return ''; }, {});
      document.body.appendChild(tmp);
      var g = tmp.querySelector('[data-li="' + id + '"] .li-in') || tmp.querySelector('[data-li="' + id + '"]');
      if (g) {
        var bb = g.getBBox(), pad = 2, side = Math.max(bb.width, bb.height) + pad * 2;
        var x = bb.x + bb.width / 2 - side / 2, y = bb.y + bb.height / 2 - side / 2;
        pic = '<svg viewBox="' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + side.toFixed(1) + ' ' + side.toFixed(1) + '" aria-hidden="true">' + g.innerHTML + '</svg>';
      }
      tmp.remove();
    } catch (e) { pic = ''; }
    DECO_PIC[id] = pic;
    return pic;
  }
  function itemIco(id) {
    if (LB.DECO.some(function (r) { return r.id === id; })) { var pic = decoIcon(id); if (pic) return '<span class="sr-pu sr-item sr-real">' + pic + '</span>'; }
    var d = ITEM_ICO[id]; if (!d) return '';
    return '<span class="sr-pu sr-item">' + (d.indexOf('<svg') === 0 ? d : svgI(d)) + '</span>';
  }

  /* --- the Lab screen --- */
  var labTab = null, labPart = null;   // labPart: 'act' (Lab activities) or 'shop' (Lab shop) – one at a time, so no long scrolling
  function renderLab(flash) {
    var b = bank(), done = LB.renovated(b), n = LB.fixedCount(b);
    var view = $('#lab-view');
    var spots = done ? '' : LB.RENO.filter(function (r) { return !b.fix[r.id]; }).map(function (r) {
      return '<button class="lab-spot" data-fix="' + r.id + '" style="left:' + r.at[0] + '%;top:' + r.at[1] + '%" aria-label="' + r.name + ', ' + r.cost + ' coins">' +
        '<span class="ls-ic ' + (r.icon === 'broom' ? 'warm' : '') + '">' + ICON[r.icon] + '</span><span class="ls-cost">' + r.cost + '</span></button>';
    }).join('');
    view.innerHTML = LB.svg(b, labSky, { sparkle: done, label: 'Your lab, ' + n + ' of ' + LB.RENO.length + ' jobs done', extra: LP ? LP.plushLayer() : '' }) + spots;
    if (LP) LP.attach(view);
    $('#lab-head').innerHTML = '<button class="lab-back" data-go="home" aria-label="Back">' + ICON.back + '</button><div class="lab-h"><b>My lab</b><small>' +
      (done ? 'Renovated! Decorate it in the shop' : n + '/' + LB.RENO.length + ' renovated · tap a job to fix it') + '</small></div><span class="lab-pill coins">' + coinHtml(coinsNow()) + '</span>';
    if (flash) { view.classList.remove('flash'); void view.offsetWidth; view.classList.add('flash'); }
    if (!labTab) labTab = done ? 'deco' : 'reno';
    var tabs = [['reno', 'Renovate'], ['deco', 'Decorate'], ['up', 'Upgrades'], ['power', 'Power-ups']];
    var html = '<div class="seg lab-tabs">' + tabs.map(function (t) { return '<button class="' + (labTab === t[0] ? 'on' : '') + '" data-labtab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
    var rows = [];
    function row(id, title, sub, cost, ownedTxt, act, locked) {
      var can = coinsNow() >= cost;
      rows.push('<div class="shop-row' + (ownedTxt === true ? ' done' : '') + '"><div class="sr-txt"><b>' + title + '</b><small>' + sub + '</small></div>' +
        (ownedTxt === true ? '<span class="sr-owned">' + ICON.check + 'Done</span>' : locked ? '<span class="sr-lock">' + ICON.lock + '</span>' :
          '<button class="sr-buy' + (can ? '' : ' poor') + '" data-buy="' + act + '" data-id="' + id + '">' + coinHtml(cost) + '</button>') +
        (typeof ownedTxt === 'string' ? '<span class="sr-have">' + ownedTxt + '</span>' : '') + '</div>');
    }
    if (labTab === 'reno') {
      LB.RENO.forEach(function (r) { row(r.id, itemIco(r.id) + r.name, 'Basic renovation', r.cost, b.fix[r.id] ? true : null, 'fix'); });
    } else if (labTab === 'deco') {
      if (!done) rows.push('<p class="shop-note">' + ICON.lock + ' Finish the basic renovation first (' + n + '/' + LB.RENO.length + ' jobs done). Then the shop opens for apparatus and decorations.</p>');
      LB.DECO.forEach(function (r) { row(r.id, itemIco(r.id) + r.name, r.kind, r.cost, b.deco[r.id] ? true : null, 'deco', !done); });
    } else if (labTab === 'up') {
      if (!done) rows.push('<p class="shop-note">' + ICON.lock + ' Upgrades open after the basic renovation.</p>');
      LB.UP.forEach(function (r) {
        var lv = b.up[r.id] || 0;
        if (lv >= r.levels.length) row(r.id, itemIco('up-' + r.id) + r.levels[lv - 1].name, r.name + ' · max level', 0, true, 'up');
        else row(r.id, itemIco('up-' + r.id) + r.levels[lv].name, r.name + ' · level ' + (lv + 1) + ' of ' + r.levels.length, r.levels[lv].cost, null, 'up', !done);
      });
    } else {
      rows.push('<p class="shop-note">Power-ups are bought with coins only and never add time or take away points. You can hold up to ' + POWER_MAX + ' of each. Use them from the bar above Undo, Hint and Shuffle (not in Battle).</p>');
      LB.POWER.forEach(function (p) {
        var have = LB.owned(b, p.id), title = '<span class="sr-pu">' + ICON[p.icon] + '</span>' + p.name;
        if (have >= POWER_MAX) rows.push('<div class="shop-row"><div class="sr-txt"><b>' + title + '</b><small>' + p.desc + '</small></div><span class="sr-owned">Max</span><span class="sr-have">Have ' + have + ' / ' + POWER_MAX + '</span></div>');
        else row(p.id, title, p.desc, p.cost, 'Have ' + have + ' / ' + POWER_MAX, 'power');
      });
    }
    if (!labPart) labPart = done && LP ? 'act' : 'shop';
    var partBar = LP ? '<div class="seg lab-parts">' + [['act', ICON.flask + ' Lab activities'], ['shop', ICON.shop + ' Lab shop']].map(function (t) { return '<button class="' + (labPart === t[0] ? 'on' : '') + '" data-labpart="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' : '';
    $('#lab-body').innerHTML = partBar + (LP && labPart === 'act' ? LP.card() : '') + (LP && labPart === 'act' ? '' : '<div class="card shop-card"><div class="card-head"><h3>' + ICON.shop + ' Lab shop</h3><span>' + coinHtml(coinsNow()) + '</span></div>' + html + '<div class="shop-list">' + rows.join('') + '</div>' +
      '<p class="small-note">You earn coins after every round from Easy upwards (and Battle): 5% of your score. Beginner rounds don\'t earn coins.</p></div>');
  }
  function buyFix(id) {
    var r = LB.RENO.filter(function (x) { return x.id === id; })[0], b = bank();
    if (!r || b.fix[id]) return;
    openModal('<div class="big-icon">' + ICON[r.icon] + '</div><h2>' + r.name + '?</h2><p>This costs ' + coinHtml(r.cost) + '. You have ' + coinHtml(coinsNow()) + '.</p>', [
      { label: 'Do it', onClick: function () {
        if (!spend(r.cost, function () { b.fix[id] = 1; })) return;
        renderLab(true); renderLabChip();
        if (LB.renovated(b)) setTimeout(function () {
          labTab = 'deco';
          openModal(bigIcon('star') + '<h2>Your lab is renovated!</h2><p>Every job is done. The shop is now open: buy apparatus and decorations, and upgrade your benches, lights and floor.</p>', [{ label: 'Open the shop', onClick: function () { renderLab(); } }]);
        }, 500);
      } },
      { label: 'Not now', cls: 'alt' }]);
  }
  document.addEventListener('click', function (e) {
    var sp = e.target.closest('.lab-spot'); if (sp) { buyFix(sp.getAttribute('data-fix')); return; }
    if (LP && e.target.closest('#lab-body [data-lp]')) { LP.onCardClick(e, function () { renderLab(); }); return; }
    var tb = e.target.closest('[data-labtab]'); if (tb) { labTab = tb.getAttribute('data-labtab'); renderLab(); return; }
    var lpb = e.target.closest('[data-labpart]'); if (lpb) { labPart = lpb.getAttribute('data-labpart'); if (labPart === 'shop' && LP) LP.state.arranging = false; renderLab(); return; }
    var bu = e.target.closest('[data-buy]'); if (!bu) return;
    var kind = bu.getAttribute('data-buy'), id = bu.getAttribute('data-id'), b = bank();
    if (kind === 'fix') { buyFix(id); return; }
    if (kind === 'deco') { var d = LB.DECO.filter(function (x) { return x.id === id; })[0]; if (spend(d.cost, function () { b.deco[id] = 1; })) { toast(d.name + ' added to your lab!'); renderLab(true); renderLabChip(); } return; }
    if (kind === 'up') { var u = LB.UP.filter(function (x) { return x.id === id; })[0], lv = b.up[id] || 0; if (spend(u.levels[lv].cost, function () { b.up[id] = lv + 1; })) { toast(u.levels[lv].name + ' installed!'); renderLab(true); renderLabChip(); } return; }
    if (kind === 'power') { var p = LB.POWER.filter(function (x) { return x.id === id; })[0]; if (LB.owned(b, id) >= POWER_MAX) { toast('You can hold at most ' + POWER_MAX + ' ' + p.name + ' – use one first'); renderLab(); return; } if (spend(p.cost, function () { if (b.powerSpent == null) b.powerSpent = LB.legacyPowerSpent(b); b.buys[id] = (b.buys[id] || 0) + 1; b.powerSpent += p.cost; })) { toast('Bought 1 ' + p.name + ' · you have ' + LB.owned(b, id)); renderLab(); renderLabChip(); } }
  });

  /* --- the power-up bar in a round --- */
  function powerAllowed(mode, opts) { return mode !== 'battle' && !(opts && opts.noHelp); }
  function setPowerBar(mode, opts) {
    clearInterval(ui.pwTick); ui.pw = { on: powerAllowed(mode, opts), shield: false, freeze: 0, catalyst: 0 };
    $('#power-bar').classList.toggle('hidden', !ui.pw.on);
    renderPowerBar();
    ui.pwTick = setInterval(powerTick, 100);
  }
  function renderPowerBar() {
    if (!ui.pw || !ui.pw.on) return;
    var b = bank();
    $('#power-bar').innerHTML = LB.POWER.map(function (p) {
      var n = LB.owned(b, p.id), active = (p.id === 'shield' && ui.pw.shield) || (p.id === 'freeze' && ui.pw.freeze > 0) || (p.id === 'catalyst' && ui.pw.catalyst > 0);
      var badge = active ? (p.id === 'shield' ? 'ON' : Math.ceil((p.id === 'freeze' ? ui.pw.freeze : ui.pw.catalyst) / 1000) + 's') : n;
      return '<button class="pu' + (n || active ? '' : ' empty') + (active ? ' active' : '') + '" data-pu="' + p.id + '" aria-label="' + p.name + ', you have ' + n + '">' +
        '<i class="ico">' + ICON[p.icon] + '</i><span>' + p.short + '</span><em>' + badge + '</em></button>';
    }).join('');
  }
  function usePower(id) {
    var b = bank(), p = LB.POWER.filter(function (x) { return x.id === id; })[0];
    if (!G || G.status !== 'playing' || !ui.pw || !ui.pw.on) return false;
    if (LB.owned(b, id) <= 0) { sfx.bad(); toast('No ' + p.name + ' left – buy more with coins in your lab shop', 2400); return false; }
    function consume() { b.used[id] = (b.used[id] || 0) + 1; save(); }
    if (id === 'scanner') {
      if (!G.tray.length) { toast('Your tray is empty – nothing to scan'); return false; }
      flushPending(); disarm(); clearHint();
      var r = E.useScanner(G); if (!r.ok) return false;
      consume(); sfx.undo(); render();
      r.ids.forEach(function (tid) { var t = $('#board .tile[data-id="' + tid + '"]'); if (t) t.classList.add('returning'); });
      toast('50/50 Scanner: ' + r.ids.length + ' unlikely card' + (r.ids.length > 1 ? 's' : '') + ' sent back to the board');
    } else if (id === 'shield') {
      if (ui.pw.shield) { toast('Safety Shield is already on'); return false; }
      ui.pw.shield = true; sfx.hint(); toast('Safety Shield on: if your tray fills up, the last card goes back to the board', 2600);
    } else if (id === 'freeze') {
      if (ui.pw.freeze > 0) { toast('Time is already frozen'); return false; }
      consume(); ui.pw.freeze = 20000; stopTimer(); sfx.hint();
      $('.g-stats').classList.add('frozen');
    } else if (id === 'catalyst') {
      if (ui.pw.catalyst > 0) { toast('Catalyst Boost is already running'); return false; }
      consume(); ui.pw.catalyst = 60000; sfx.hint(); toast('Catalyst Boost: double points for 1 minute!');
      $('.g-stats').classList.add('boosted');
    } else if (id === 'peeker') {
      consume(); openPeek();
    }
    renderPowerBar(); renderPowerMeter();
    return true;
  }
  $('#power-bar').addEventListener('click', function (e) { var bt = e.target.closest('[data-pu]'); if (bt) usePower(bt.getAttribute('data-pu')); });
  /* freeze and catalyst count down only while the round is really being played */
  function powerTick() {
    if (!G || !ui.pw || current !== 'game' || G.status !== 'playing' || document.hidden) return;
    var peeking = ui.peek;
    if (modalOpen() && !peeking) return;
    var changed = false;
    if (ui.pw.freeze > 0) { ui.pw.freeze -= 100; changed = true; if (ui.pw.freeze <= 0) { ui.pw.freeze = 0; $('.g-stats').classList.remove('frozen'); if (!modalOpen() || peeking) startTimer(); toast('Time Freeze over – the clock is running again'); } }
    if (ui.pw.catalyst > 0) { ui.pw.catalyst -= 100; changed = true; if (ui.pw.catalyst <= 0) { ui.pw.catalyst = 0; $('.g-stats').classList.remove('boosted'); toast('Catalyst Boost over'); } }
    if (changed) { renderPowerMeter(); if (ui.pw.freeze % 1000 === 0 || ui.pw.catalyst % 1000 === 0) renderPowerBar(); }
  }
  function renderPowerMeter() {
    var m = $('#power-meter');
    var parts = [];
    if (ui.pw.freeze > 0) parts.push('<div class="pm freeze"><span>' + ICON.freeze + 'Time frozen</span><i style="width:' + (ui.pw.freeze / 200) + '%"></i><b>' + Math.ceil(ui.pw.freeze / 1000) + 's</b></div>');
    if (ui.pw.catalyst > 0) parts.push('<div class="pm boost"><span>' + ICON.catalyst + 'Double points</span><i style="width:' + (ui.pw.catalyst / 600) + '%"></i><b>' + Math.ceil(ui.pw.catalyst / 1000) + 's</b></div>');
    m.innerHTML = parts.join(''); m.classList.toggle('hidden', !parts.length);
  }
  function endPowers() { clearInterval(ui.pwTick); if (ui.pw) { ui.pw.freeze = 0; ui.pw.catalyst = 0; ui.pw.shield = false; } $('.g-stats').classList.remove('frozen', 'boosted'); $('#power-meter').classList.add('hidden'); }
  /* The Peeker: this board's notes for 15 seconds (the clock keeps running) */
  function openPeek() {
    var left = 15;
    var rows = G.seriesIds.map(function (sid) { var sr = SERIES_BY_ID[sid]; return '<tr><th>' + sr.name + '</th><td>' + D.fmt(sr.fg) + '</td><td>' + D.fmt(sr.gf) + '</td><td>' + sr.ex.map(function (x) { return D.fmt(x[0]); }).join(', ') + '</td></tr>'; }).join('');
    var m = openModal('<div class="peek-head">' + ICON.peeker + '<h2>The Peeker</h2><b id="peek-left">15</b></div><div class="peek-bar"><i id="peek-bar"></i></div>' +
      '<div class="peek-wrap"><table class="peek"><thead><tr><th>Series</th><th>Functional group</th><th>General formula</th><th>Examples</th></tr></thead><tbody>' + rows + '</tbody></table></div>', [{ label: 'Back to the board', onClick: endPeek }]);
    m.classList.add('peek-modal'); ui.peek = true;
    ui.peekTimer = setInterval(function () {
      left -= 0.1; var lb = $('#peek-left'), bar = $('#peek-bar');
      if (lb) lb.textContent = Math.ceil(left); if (bar) bar.style.width = (left / 15 * 100) + '%';
      if (left <= 0) { closeModal(); endPeek(); }
    }, 100);
  }
  function endPeek() { clearInterval(ui.peekTimer); ui.peek = false; }

  /* ---------------- Settings (sound, real weather, install) ---------------- */
  function weatherDesc() {
    var w = load().weather;
    if (!w.on) return 'Off · the window follows the clock';
    return 'On · ' + (w.city || 'your location') + (w.cache ? ' · ' + S.skyFor(new Date(), w.cache).label : '');
  }
  function openSettings() {
    var s = load(), inst = window.OrgoInstall && window.OrgoInstall.available();
    var u = C && C.user();
    var pf = load().profile;
    var acct = u ? '<div class="set-row">' + ico('learn') + '<div><b>Signed in as ' + (u.displayName || '').replace(/</g, '') + '</b><small>' +
        (pf && pf.username ? 'Username ' + pf.username.replace(/</g, '') + ' · Class ' + pf.className.replace(/</g, '') + '<br>' : '') + (u.email || '').replace(/</g, '') +
        (cloudError ? ' · ' + cloudError : ' · progress saved to your account') + '</small></div></div><button class="btn small alt" id="btn-signout">Sign out</button>'
      : location.protocol === 'file:' ? '<div class="set-row">' + ico('learn') + '<div><b>Guest' + (pf && pf.username ? ': ' + pf.username.replace(/</g, '') + ' · Class ' + pf.className.replace(/</g, '') : '') + '</b><small>Progress is saved on this device only. Google sign-in works on the online version (the GitHub Pages link).</small></div></div>'
      : '<div class="set-row">' + ico('learn') + '<div><b>Guest' + (pf && pf.username ? ': ' + pf.username.replace(/</g, '') + ' · Class ' + pf.className.replace(/</g, '') : '') + '</b><small>Progress is saved on this device only. Sign in to keep it on every device.</small></div></div>' +
        '<button class="btn small" id="btn-signin">' + GOOGLE_G + ' Sign in with Google</button>';
    var m = openModal(bigIcon('gear') + '<h2>Settings</h2><div class="set-list">' + acct +
      '<div class="set-row">' + ico('sound') + '<div><b>Sound</b><small>Game sound effects</small></div><button class="switch' + (s.muted ? '' : ' on') + '" id="sw-sound" aria-label="Sound"></button></div>' +
      '<div class="set-row">' + ico('sound') + '<div><b>Music</b><small>Background music</small></div><button class="switch' + (s.musicOff ? '' : ' on') + '" id="sw-music" aria-label="Music"></button></div>' +
      '<div class="set-row">' + ico('sun') + '<div><b>Real weather in the window</b><small id="wx-desc">' + weatherDesc() + '</small></div><button class="switch' + (s.weather.on ? ' on' : '') + '" id="sw-wx" aria-label="Real weather"></button></div>' +
      (s.weather.on ? '<button class="btn small alt" id="wx-city">' + ico('pin') + ' Change location</button>' : '') +
      (inst ? '<button class="btn small" id="btn-install">Install app on this phone</button>' : '') +
      (ME ? '<div class="set-row">' + ico('learn') + '<div><b>Help centre</b><small>How to play, sign-in problems, coins and the lab</small></div><button class="btn small alt" id="btn-help">Open</button></div>' +
        '<div class="set-row">' + ico('pencil') + '<div><b>Feedback centre</b><small>Report a bug or share an idea</small></div><button class="btn small alt" id="btn-feedback">Open</button></div>' : '') +
      '<div class="share-qr"><img src="icons/share-qr.svg" alt="QR code for the Orgo-Go! game" width="168" height="168"><p>Share the game to your friends!</p></div>' +
      '</div>', [{ label: 'Done' }]);
    if (ME) { $('#btn-help', m).addEventListener('click', function () { ME.openHelp(); }); $('#btn-feedback', m).addEventListener('click', function () { ME.openFeedback(); }); }
    $('#sw-sound', m).addEventListener('click', function () { s.muted = !s.muted; save(); this.classList.toggle('on', !s.muted); sfx.pick(); });
    $('#sw-music', m).addEventListener('click', function () { s.musicOff = !s.musicOff; save(); this.classList.toggle('on', !s.musicOff); musicUpdate(); });
    $('#sw-wx', m).addEventListener('click', function () {
      if (s.weather.on) { s.weather.on = false; save(); paintScenes(); openSettings(); toast('Window follows the clock again'); }
      else askWeather();
    });
    var c = $('#wx-city', m); if (c) c.addEventListener('click', askCity);
    var si = $('#btn-signin', m); if (si) si.addEventListener('click', function () { closeModal(); doSignIn(); });
    var so = $('#btn-signout', m); if (so) so.addEventListener('click', function () {
      openModal(bigIcon('learn') + '<h2>Sign out?</h2><p>Your progress is saved in your Google account. This device will start fresh until someone signs in again.</p>', [
        { label: 'Sign out', onClick: doSignOut }, { label: 'Cancel', cls: 'alt', onClick: openSettings }]);
    });
    var ib = $('#btn-install', m); if (ib) ib.addEventListener('click', function () { closeModal(); window.OrgoInstall.prompt(); });
  }
  $('#btn-settings').addEventListener('click', openSettings);

  function weatherOn(pos) {
    var w = load().weather;
    w.on = true; w.lat = pos.lat; w.lon = pos.lon; w.city = pos.city; w.cache = null; save();
    toast('Fetching the weather…');
    refreshWeather(true).then(function (ok) {
      toast(ok ? 'Real weather on: ' + S.skyFor(new Date(), load().weather.cache).label : 'Weather is on. It will show when you are online.', 2400);
      if (current !== 'game' && modalOpen()) openSettings();
    });
  }
  function askWeather() {
    openModal(bigIcon('sun') + '<h2>Show real weather?</h2><p>Orgo-Go! uses your location <b>only</b> to look up the weather for the window. ' +
      'It is rounded to about 1 km, kept on this phone, and sent only to Open-Meteo, a free weather service. You can switch it off any time.</p>', [
      { label: 'Use my location', onClick: function () {
        toast('Waiting for permission…', 3000);
        S.getPosition().then(weatherOn).catch(function () { askCity('Location was not allowed or not available. You can type your city instead.'); });
      } },
      { label: 'Type a city instead', cls: 'alt', onClick: function () { askCity(); } },
      { label: 'Not now', cls: 'alt', onClick: openSettings }
    ]);
  }
  function askCity(msg) {
    var m = openModal(bigIcon('pin') + '<h2>Your city</h2><p>' + (typeof msg === 'string' ? msg : 'No location permission needed.') + '</p>' +
      '<div class="city-row"><input id="city-in" type="text" placeholder="e.g. Puchong" autocomplete="off" enterkeyhint="search"></div>', [
      { label: 'Use this city', keepOpen: true, onClick: go },
      { label: 'Cancel', cls: 'alt', onClick: openSettings }
    ]);
    var inp = $('#city-in', m); inp.focus();
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    function go() {
      var v = inp.value.trim(); if (!v) { inp.focus(); return; }
      toast('Looking up ' + v + '…');
      S.findCity(v).then(function (p) { closeModal(); weatherOn(p); })
        .catch(function (e) { toast(e && e.message === 'notfound' ? 'City not found – try another spelling' : 'Could not reach the weather service', 2400); });
    }
  }

  /* ---------------- Notes ---------------- */
  var notesDone = false;
  var KIND_LABEL = { skeletal: 'Skeletal formula', structural: 'Structural formula', condensed: 'Condensed formula' };
  function notePics(sr) {   // structure pictures with the functional group highlighted (js/notespics.js)
    var pics = (window.NOTES_PICS || {})[sr.id] || [];
    if (!pics.length) return '';
    return '<div class="note-pics">' + pics.map(function (p) {
      return '<figure class="npic"><div class="npic-img"><img src="' + p.f + '" alt="' + KIND_LABEL[p.k] + ' of ' + p.n + ' with the ' + p.g + ' highlighted" loading="lazy"></div>' +
        '<figcaption><span class="npic-kind">' + KIND_LABEL[p.k] + '</span><span class="npic-fg"><i></i>' + p.g + ' <small>(' + sr.name.toLowerCase() + ')</small></span>' +
        '<span class="npic-name">Example: <b>' + p.n + '</b></span></figcaption></figure>';
    }).join('') + '</div>';
  }
  /* ---------- Summary notes, grouped into pools of related series, each with a memory trick (💬) and a small doodle ---------- */
  function dd(inner) { return '<svg class="doodle" viewBox="0 0 96 60" aria-hidden="true">' + inner + '</svg>'; }
  var DT = 'font-family="Lilita One, Nunito, sans-serif" fill="#294C3C"';
  var DOODLE = {
    hydro: dd('<g ' + DT + ' font-size="13"><text x="4" y="15">a</text><text x="4" y="34">e</text><text x="4" y="53">y</text></g>' +
      '<g stroke="#1F4035" stroke-width="2.4" stroke-linecap="round"><path d="M20 11h38"/><path d="M20 28h38M20 33h38"/><path d="M20 44h38M20 49h38M20 54h38"/></g>' +
      '<g ' + DT + ' font-size="13" fill="#A68836"><text x="68" y="15">1</text><text x="68" y="34">2</text><text x="68" y="53">3</text></g>'),
    alcohol: dd('<text x="4" y="38" ' + DT + ' font-size="20">alc</text><ellipse cx="54" cy="31" rx="15" ry="13" fill="#F5EDCF" stroke="#D8B65D" stroke-width="2.4"/>' +
      '<text x="42" y="38" font-family="Lilita One, sans-serif" font-size="20" fill="#d6271c">OH</text><text x="72" y="38" ' + DT + ' font-size="20">ol</text>'),
    ether: dd('<path d="M14 48h68" stroke="#1F4035" stroke-width="2.6" stroke-linecap="round"/><path d="M48 48l-8 10h16z" fill="#D8B65D"/>' +
      '<g ' + DT + ' font-size="17"><text x="10" y="42">C</text><text x="74" y="42">C</text></g><text x="41" y="30" font-family="Lilita One, sans-serif" font-size="19" fill="#d6271c">O</text>' +
      '<path d="M24 37l14-8M58 29l14 8" stroke="#1F4035" stroke-width="2.2" stroke-linecap="round"/>'),
    ketone: dd('<text x="2" y="40" ' + DT + ' font-size="19">ket</text><rect x="34" y="20" width="44" height="26" rx="6" fill="#F5EDCF" stroke="#D8B65D" stroke-width="2.4"/>' +
      '<text x="38" y="40" ' + DT + ' font-size="19">ONE</text><text x="82" y="22" font-family="Lilita One, sans-serif" font-size="14" fill="#A68836">1</text>'),
    aldehyde: dd('<text x="12" y="48" ' + DT + ' font-size="20">C</text><path d="M18 30V18M24 30V18" stroke="#1F4035" stroke-width="2.4" stroke-linecap="round"/>' +
      '<text x="14" y="15" font-family="Lilita One, sans-serif" font-size="14" fill="#d6271c">O</text><path d="M30 41h22" stroke="#1F4035" stroke-width="2.4" stroke-linecap="round"/>' +
      '<circle cx="66" cy="40" r="14" fill="#F5EDCF" stroke="#D8B65D" stroke-width="2.4"/><text x="59" y="48" ' + DT + ' font-size="20">H</text>'),
    carboxylic: dd('<g ' + DT + ' font-size="17"><text x="2" y="26">C b o</text></g><path d="M18 34l8 10 8-10" fill="none" stroke="#A68836" stroke-width="2.4" stroke-linecap="round"/>' +
      '<text x="6" y="58" font-family="Lilita One, sans-serif" font-size="17" fill="#d6271c">COOH</text><text x="60" y="26" font-family="Lilita One, sans-serif" font-size="14" fill="#A68836">acid</text>' +
      '<text x="60" y="44" font-family="Lilita One, sans-serif" font-size="14" fill="#A68836">= H⁺</text>'),
    ester: dd('<g ' + DT + ' font-size="17"><text x="2" y="40">C</text><text x="82" y="40">C</text></g>' +
      '<ellipse cx="35" cy="33" rx="10" ry="13" fill="#EAC8B8" stroke="#8A4A2E" stroke-width="2"/><ellipse cx="61" cy="33" rx="10" ry="13" fill="#DCD1E8" stroke="#4F4170" stroke-width="2"/>' +
      '<path d="M26 31q4-4 9 0t9 0M52 35q4-4 9 0t9 0" fill="none" stroke="#fff" stroke-width="2"/><g font-family="Lilita One, sans-serif" font-size="11" fill="#d6271c"><text x="31" y="56">O</text><text x="57" y="56">O</text></g>'),
    acylchloride: dd('<text x="4" y="38" font-family="Lilita One, sans-serif" font-size="19" fill="#d6271c">–OH</text><path d="M14 30l18 10M32 30l-18 10" stroke="#A68836" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M44 33h18m-6-6l6 6-6 6" fill="none" stroke="#1F4035" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><text x="68" y="40" font-family="Lilita One, sans-serif" font-size="20" fill="#1d8a2c">Cl</text>'),
    anhydride: dd('<g font-family="Lilita One, sans-serif" font-size="12" fill="#294C3C"><text x="0" y="22">acid</text><text x="62" y="22">acid</text></g>' +
      '<path d="M30 18q18 14 32 0" fill="none" stroke="#1F4035" stroke-width="2.4" stroke-linecap="round"/><path d="M46 30c-5 7-7 10-7 13a7 7 0 0 0 14 0c0-3-2-6-7-13z" fill="#9BC7E8" stroke="#2453c9" stroke-width="2"/>' +
      '<path d="M60 44l12 8" stroke="#2453c9" stroke-width="2" stroke-linecap="round" stroke-dasharray="3 4"/><text x="68" y="58" font-family="Lilita One, sans-serif" font-size="11" fill="#2453c9">bye!</text>'),
    amide: dd('<text x="4" y="40" ' + DT + ' font-size="20">ami</text><text x="40" y="40" font-family="Lilita One, sans-serif" font-size="22" fill="#A68836">d</text>' +
      '<path d="M54 30q8-8 14 0" fill="none" stroke="#1F4035" stroke-width="2.2" stroke-linecap="round"/><path d="M66 25l3 6-6 1" fill="none" stroke="#1F4035" stroke-width="2.2" stroke-linecap="round"/>' +
      '<circle cx="78" cy="34" r="9" fill="#F5EDCF" stroke="#d6271c" stroke-width="2.6"/>'),
    haloalkane: dd('<ellipse cx="48" cy="14" rx="20" ry="6" fill="none" stroke="#D8B65D" stroke-width="3"/><text x="38" y="50" font-family="Lilita One, sans-serif" font-size="28" fill="#1d8a2c">X</text>' +
      '<g font-family="Nunito, sans-serif" font-weight="800" font-size="10" fill="#294C3C"><text x="2" y="40">F Cl</text><text x="70" y="40">Br I</text></g>'),
    /* phenyl (ring) + -ol (OH) = phenol, drawn as a little equation */
    phenol: '<svg class="doodle wide" viewBox="0 0 160 64" aria-hidden="true">' +
      '<path d="M20.0 23.0L31.3 29.5L31.3 42.5L20.0 49.0L8.7 42.5L8.7 29.5Z" fill="#F5EDCF" stroke="#1F4035" stroke-width="2.6" stroke-linejoin="round"/><circle cx="20" cy="36" r="6.5" fill="none" stroke="#A68836" stroke-width="2.2"/>' +
      '<text x="46" y="42" font-family="Lilita One, sans-serif" font-size="18" fill="#294C3C" text-anchor="middle">+</text>' +
      '<text x="68" y="42" font-family="Lilita One, sans-serif" font-size="16" fill="#d6271c" text-anchor="middle">OH</text>' +
      '<text x="90" y="42" font-family="Lilita One, sans-serif" font-size="18" fill="#294C3C" text-anchor="middle">=</text>' +
      '<path d="M126.0 23.0L137.3 29.5L137.3 42.5L126.0 49.0L114.7 42.5L114.7 29.5Z" fill="#F5EDCF" stroke="#1F4035" stroke-width="2.6" stroke-linejoin="round"/><circle cx="126" cy="36" r="6.5" fill="none" stroke="#A68836" stroke-width="2.2"/>' +
      '<path d="M126 23V16" stroke="#1F4035" stroke-width="2.4" stroke-linecap="round"/><text x="126" y="13" font-family="Lilita One, sans-serif" font-size="12" fill="#d6271c" text-anchor="middle">OH</text>' +
      '<g font-family="Lilita One, sans-serif" font-size="12.5" fill="#A68836" text-anchor="middle"><text x="20" y="62">phenyl</text><text x="68" y="62">-ol</text><text x="126" y="62">phenol</text></g></svg>',
    arene: dd('<path d="M48 8l20 11v22L48 52 28 41V19z" fill="#F5EDCF" stroke="#1F4035" stroke-width="2.6" stroke-linejoin="round"/><circle cx="48" cy="30" r="10" fill="none" stroke="#A68836" stroke-width="2.4"/>' +
      '<text x="64" y="58" font-family="Lilita One, sans-serif" font-size="11" fill="#294C3C">a ring!</text>'),
    amine: dd('<text x="4" y="40" ' + DT + ' font-size="20">ami</text><rect x="38" y="20" width="20" height="26" rx="5" fill="#F5EDCF" stroke="#2453c9" stroke-width="2.4"/>' +
      '<text x="41" y="40" font-family="Lilita One, sans-serif" font-size="20" fill="#2453c9">n</text><text x="62" y="40" ' + DT + ' font-size="20">e</text><text x="74" y="56" font-family="Lilita One, sans-serif" font-size="12" fill="#2453c9">= N</text>'),
    nitrile: dd('<text x="2" y="20" font-family="Lilita One, sans-serif" font-size="15" fill="#294C3C">Ni-<tspan fill="#A68836">tri</tspan>-le</text>' +
      '<text x="10" y="50" ' + DT + ' font-size="18">C</text><g stroke="#1F4035" stroke-width="2.4" stroke-linecap="round"><path d="M26 38h34M26 44h34M26 50h34"/></g>' +
      '<text x="66" y="50" font-family="Lilita One, sans-serif" font-size="18" fill="#2453c9">N</text>')
  };
  var POOLS = [
    { t: 'Pure hydrocarbons', ids: ['alkane', 'alkene', 'alkyne'], key: 'hydro',
      trick: 'Follow the alphabet: <b>a → e → y</b> means <b>1 → 2 → 3</b> bonds between the carbons. Each extra bond drops 2 H: <b>C_{n}H_{2n+2} → C_{n}H_{2n} → C_{n}H_{2n−2}</b>.' },
    { t: 'Single-bonded C–O', ids: ['alcohol', 'ether'] },
    { t: 'Carbonyls: C=O', ids: ['ketone', 'aldehyde'] },
    { t: 'C=O + an extra atom', ids: ['carboxylic', 'ester', 'acylchloride', 'anhydride'] },
    { t: 'Carbon + a different atom', ids: ['amine', 'amide', 'nitrile', 'haloalkane'] },
    { t: 'Benzene rings', ids: ['arene', 'phenol'] }
  ];
  var TRICK = {
    alcohol: 'alc<b>OH</b>ol – the “oh” in the middle of the word is its group: <b>–OH</b>.',
    ether: 'Ether sounds like <b>“either”</b>: the O sits in the middle with a carbon on either side, <b>C–O–C</b>.',
    ketone: 'ket<b>ONE</b>: just ONE oxygen, double-bonded to carbon: <b>C=O</b>.',
    aldehyde: 'alde<b>H</b>yde has an <b>H</b>: take C=O and add an H to the carbon → <b>–C(=O)–H</b>.',
    carboxylic: '<b>C</b>ar<b>bo</b>xylic: C, b, o look like C-O-O, and “acid” means H⁺ → <b>–COOH</b>.',
    ester: 'Ester sounds like <b>Easter</b>: picture the two O as Easter eggs cooked between two carbon groups → <b>–C(=O)–O–C</b>.',
    acylchloride: '<b>Acyl</b> sounds like <b>acid</b> (–COOH), and <b>chloride</b> swaps its –OH for Cl → <b>–COCl</b>.',
    anhydride: '<b>An-hydr-ide</b> = “no water”: two acids hold hands, water lets go → <b>–C(=O)–O–C(=O)–</b>.',
    amide: 'Ami<b>d</b>e vs amine: the <b>d</b> looks like an <b>o</b>, so amide has an extra O → <b>–C(=O)–N</b>.',
    haloalkane: '<b>Halo</b> = a halogen (F, Cl, Br, I); <b>alkane</b> = an alkane with one H swapped for that halogen.',
    phenol: '<b>Phen-ol</b> = <b>phen</b>yl + <b>-ol</b>: a phenyl group (C_{6}H_{5}–, the benzene ring) + an <b>–OH</b> group (the “-ol”) → <b>C_{6}H_{5}OH</b>.',
    arene: 'Arene sounds like <b>“a ring”</b>: its group is the special one that forms a ring – the benzene ring.',
    amine: 'The <b>n</b> in ami<b>n</b>e is for <b>n</b>itrogen, its only other element → <b>–C–N–</b>.',
    nitrile: '<b>Ni-tri</b>-le: <b>N</b> for nitrogen, <b>tri</b> for a triple bond → <b>–C≡N</b>.'
  };
  function bubbleHtml(html, key, cls) {
    var txt = html.replace(/_\{([^}]*)\}/g, '<sub>$1</sub>');   // the trick text is our own HTML: only turn _{…} into subscripts
    return '<div class="trick ' + (cls || '') + '"><div class="trick-txt"><span class="trick-tag">💬 Memory trick</span><p>' + txt + '</p></div>' + (DOODLE[key] || '') + '</div>';
  }
  /* Notes page = 3 tabs: the summary notes (as before), memory tricks (pools), flashcards */
  var notesTab = 'notes', tricksDone = false;   // PROTOTYPE: the tricks tab is merged into Notes
  /* Notes page: the functional group with its name in brackets, as in the user's SK025 notes (Sir Haikal). Alkane has none: "–". */
  var FG_NAME = { alkene: 'carbon–carbon double bond', alkyne: 'carbon–carbon triple bond', alcohol: 'hydroxyl', carboxylic: 'carboxyl',
    ester: 'carboalkoxy', haloalkane: 'halogen', aldehyde: 'carbonyl', ketone: 'carbonyl', ether: 'alkoxy', acylchloride: 'acyl chloride',
    amide: 'carboxamide', amine: 'amino', nitrile: 'cyano', anhydride: 'anhydride', arene: 'benzene ring / phenyl group', phenol: 'phenol' };
  function noteFg(s) { return s.id === 'alkane' ? '–' : D.fmt(s.fg) + ' <small class="fg-name">(' + FG_NAME[s.id] + ')</small>'; }
  function renderNotes() {
    var tabs = $('#notes-tabs');
    if (!tabs.dataset.ready) {
      tabs.dataset.ready = 1;
      var LBL = { notes: [ico('notes'), 'Notes & tricks'], tricks: [ico('hint'), 'Memory tricks'], cards: [ico('cards'), 'Flashcards'] };
      var tb = tabs.querySelector('[data-ntab="tricks"]'); if (tb) tb.remove();
      tabs.querySelectorAll('[data-ntab]').forEach(function (b) {
        var k = b.getAttribute('data-ntab'); b.innerHTML = LBL[k][0] + '<span>' + LBL[k][1] + '</span>';
        b.addEventListener('click', function () { setNotesTab(k); });
      });
    }
    if (notesTab === 'tricks') notesTab = 'notes';
    setNotesTab(notesTab, true);
    if (notesDone) return; notesDone = true;
    /* PROTOTYPE: notes + memory tricks in one place – pools of related classes, 2 cards per row */
    var list = $('#notes-list'), num = {};
    D.SERIES.forEach(function (x, i) { num[x.id] = i + 1; });
    POOLS.forEach(function (pl, pi) {
      var html = '<section class="pool npool"><div class="pool-head"><span>Pool ' + (pi + 1) + '</span>' + pl.t + '</div>';
      if (pl.trick) html += bubbleHtml(pl.trick, pl.key, 'shared');
      html += '<div class="ngrid">' + pl.ids.map(function (id) { return noteCard(SERIES_BY_ID[id], num[id]); }).join('') + '</div></section>';
      list.appendChild(el(html));
    });
    list.querySelectorAll('.nc-more').forEach(function (b) {
      b.addEventListener('click', function () { var c = b.closest('.ncard'), open = c.classList.toggle('open'); b.setAttribute('aria-expanded', open); b.firstChild.textContent = open ? 'Less ' : 'More examples '; });
    });
  }
  var OWN_TRICK = { alkane: 'Alk-<b>A</b>NE: <b>a</b> is the 1st vowel → <b>1</b> bond, C–C.', alkene: 'Alk-<b>E</b>NE: <b>e</b> is the 2nd → <b>2</b> bonds, C=C.', alkyne: 'Alk-<b>Y</b>NE: <b>y</b> is the 3rd → <b>3</b> bonds, C≡C.' };
  function noteCard(sr, n) {
    var pics = (window.NOTES_PICS || {})[sr.id] || [], p0 = pics[0];
    var trick = TRICK[sr.id] || OWN_TRICK[sr.id];
    var ex = sr.ex.map(function (e) { return '<li><b>' + D.fmt(e[0]) + '</b> <span class="exname">(' + e[1] + ')</span></li>'; }).join('');
    return '<div class="note ncard" id="note-' + sr.id + '"><h3>' + n + '. ' + sr.name + '</h3>' +
      '<div class="nc-line t-fg"><span>Functional group</span><b>' + noteFg(sr) + '</b></div>' +
      '<div class="nc-line t-gf"><span>General formula</span><b>' + (sr.id === 'phenol' ? 'None <small class="fg-name">(phenol: C<sub>6</sub>H<sub>5</sub>OH)</small>' : D.fmt(sr.gf)) + '</b></div>' +
      (p0 ? '<figure class="nc-pic"><img src="' + p0.f + '" alt="' + KIND_LABEL[p0.k] + ' of ' + p0.n + ' with the ' + p0.g + ' highlighted" loading="lazy"><figcaption>' + p0.n + '</figcaption></figure>' : '') +
      (trick ? '<div class="nc-trick"><p>' + trick.replace(/_\{([^}]*)\}/g, '<sub>$1</sub>') + '</p>' + (DOODLE[sr.id] || '') + '</div>' : '') +
      '<button class="nc-more" aria-expanded="false">More examples <span aria-hidden="true">▾</span></button>' +
      '<div class="nc-extra"><ul class="nc-ex">' + ex + '</ul>' + notePics(sr) + '</div></div>';
  }
  function setNotesTab(k, quiet) {
    notesTab = k;
    document.querySelectorAll('#notes-tabs [data-ntab]').forEach(function (b) { var on = b.getAttribute('data-ntab') === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    ['notes', 'tricks', 'cards'].forEach(function (t) { $('#ntab-' + t).classList.toggle('hidden', t !== k); });
    if (k === 'tricks') renderTricks();
    if (k === 'cards' && !quiet) openCards();
    if (k === 'cards' && quiet && !$('#cards-body').innerHTML) openCards();
    var panel = $('#ntab-' + k); if (!quiet && panel) { panel.classList.remove('tab-in'); void panel.offsetWidth; panel.classList.add('tab-in'); }
    if (!quiet) { var sc = $('#screen-notes .scroll'), t = $('#notes-tabs'); if (sc && t && sc.scrollTop > t.offsetTop) sc.scrollTop = t.offsetTop - 8; }
  }
  function renderTricks() {
    if (tricksDone) return; tricksDone = true;
    var list = $('#tricks-list');
    POOLS.forEach(function (p, pi) {
      var html = '<section class="pool"><div class="pool-head"><span>Pool ' + (pi + 1) + '</span>' + p.t + '</div>';
      if (p.trick) html += bubbleHtml(p.trick, p.key, 'shared');
      html += '<div class="pool-grid n' + Math.min(p.ids.length, 3) + '">' + p.ids.map(function (id) {
        var s = SERIES_BY_ID[id];
        return '<div class="pool-item" id="trick-' + id + '"><div class="tk-series"><b>' + s.name + '</b><span class="tk-chip t-fg">' + D.fmt(s.fg) + '</span><span class="tk-chip t-gf">' + D.fmt(s.gf) + '</span></div>' +
          (TRICK[id] ? bubbleHtml(TRICK[id], id, 'own') : '') + '</div>';
      }).join('') + '</div></section>';
      list.appendChild(el(html));
    });
  }

  /* ---------------- Flashcards ----------------
     Direct questions about the 17 classes covering all 4 components (name, functional group, general formula, examples).
     The player sets how many cards (1–50) with − / +, then flips through them. */
  var FC = { n: 10, deck: null, i: 0, flipped: false, picsLoading: null };
  var FC_MIN = 1, FC_MAX = 50;
  function loadFlashPics() {
    if (window.FLASHPICS) return Promise.resolve();
    if (!FC.picsLoading) FC.picsLoading = new Promise(function (res, rej) {
      var sc = document.createElement('script'); sc.src = 'js/flashpics.js';
      sc.onload = function () { res(); }; sc.onerror = function () { FC.picsLoading = null; sc.remove(); rej(); };
      document.head.appendChild(sc);
    });
    return FC.picsLoading;
  }
  function gfWord(s) { return s.id === 'phenol' ? 'molecular formula' : 'general formula'; }   // phenol has no general formula
  function fcName(s) { return s.name + (s.aka ? ' <small>(' + s.aka + ')</small>' : ''); }
  var FC_TYPES = [   // comp = the component the question starts from; ans = what the player has to give
    { comp: 'ex', ans: 'name', pic: true, q: function () { return 'What is the class of compound of this structure?'; }, a: function (s) { return fcName(s); } },
    { comp: 'fg', ans: 'fg', q: function (s) { return 'What is the functional group of <b>' + s.name.toLowerCase() + '</b>?'; }, a: function (s) { return D.fmt(s.fg); }, big: true },
    { comp: 'gf', ans: 'name', q: function (s) { return '<b>' + D.fmt(s.gf) + '</b> is the ' + gfWord(s) + ' of which class of compound?'; }, a: function (s) { return fcName(s); } },
    { comp: 'ex', ans: 'name', q: function (s) { return '<b>' + D.fmt(s.ex[0][0]) + '</b> (' + s.ex[0][1] + ') belongs to which class of compound?'; }, a: function (s) { return fcName(s); } },
    { comp: 'gf', ans: 'gf', q: function (s) { return 'What is the ' + gfWord(s) + ' of <b>' + s.name.toLowerCase() + '</b>?'; }, a: function (s) { return D.fmt(s.gf); }, big: true },
    { comp: 'fg', ans: 'name', q: function (s) { return '<b class="fc-fg">' + D.fmt(s.fg) + '</b> is the functional group of which class of compound?'; }, a: function (s) { return fcName(s); } },
    { comp: 'name', ans: 'ex', q: function (s) { return 'Give an example of <b>' + s.name.toLowerCase() + '</b>.'; },
      a: function (s) { return s.ex.map(function (e) { return D.fmt(e[0]) + ' <small>(' + e[1] + ')</small>'; }).join('<br>'); } }
  ];
  var FC_LABEL = { name: 'Class of compound', fg: 'Functional group', gf: 'General formula', ex: 'Example' };
  function fcLabel(c) { return c.t.ans === 'gf' && c.s.id === 'phenol' ? 'Molecular formula' : FC_LABEL[c.t.ans]; }
  function shuffled(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function buildDeck(n) {
    // every (series, question type) pair once, shuffled, then taken so the four components come round in turn
    var byComp = { ex: [], fg: [], gf: [], name: [] };
    D.SERIES.forEach(function (s) { FC_TYPES.forEach(function (t, ti) { byComp[t.comp].push({ s: s, t: t, ti: ti }); }); });
    Object.keys(byComp).forEach(function (k) { byComp[k] = shuffled(byComp[k]); });
    var order = shuffled(['ex', 'fg', 'gf', 'name']), deck = [], k = 0, used = {};
    while (deck.length < n) {
      var c = byComp[order[k++ % 4]], card = c.shift();
      if (!card) continue;
      var key = card.s.id + card.ti; if (used[key]) continue; used[key] = 1;
      if (card.t.pic) { var pics = (window.FLASHPICS || {})[card.s.id] || []; card.pic = pics[Math.floor(Math.random() * pics.length)]; }
      deck.push(card);
    }
    return shuffled(deck);
  }
  /* --- answers for Quiz me: the right one plus 3 wrong ones, taken first from look-alike series --- */
  var LOOKALIKE = {
    alkane: ['alkene', 'alkyne', 'haloalkane', 'arene'], alkene: ['alkane', 'alkyne', 'arene'], alkyne: ['alkane', 'alkene', 'nitrile'],
    alcohol: ['phenol', 'ether', 'carboxylic', 'aldehyde'], ether: ['alcohol', 'ester', 'ketone'], phenol: ['alcohol', 'arene', 'ether'],
    ketone: ['aldehyde', 'ester', 'carboxylic'], aldehyde: ['ketone', 'carboxylic', 'alcohol'],
    carboxylic: ['ester', 'acylchloride', 'anhydride', 'aldehyde'], ester: ['carboxylic', 'anhydride', 'ether', 'ketone'],
    acylchloride: ['carboxylic', 'haloalkane', 'anhydride', 'amide'], anhydride: ['ester', 'carboxylic', 'acylchloride'],
    amide: ['amine', 'nitrile', 'acylchloride', 'carboxylic'], amine: ['amide', 'nitrile', 'alcohol'],
    haloalkane: ['acylchloride', 'alkane', 'amine'], arene: ['phenol', 'alkene', 'alkane', 'alkyne'], nitrile: ['amine', 'amide', 'alkyne']
  };
  /* --- Quiz me: one-line key feature of each series, used to explain a wrong answer --- */
  var FC_WHY = {
    alkane: 'only C–C single bonds (saturated), general formula C_{n}H_{2n+2}',
    alkene: 'at least one C=C double bond (unsaturated), general formula C_{n}H_{2n}',
    alkyne: 'a C≡C triple bond, general formula C_{n}H_{2n−2}',
    alcohol: '–OH joined to a chain carbon (not a C=O carbon and not a benzene ring)',
    carboxylic: '–COOH: the C=O and the –OH are on the same carbon, at the end of the chain',
    ester: '–COO– with a carbon on both sides (made from a carboxylic acid and an alcohol)',
    haloalkane: 'a halogen (F, Cl, Br or I) joined to a carbon of an alkyl chain',
    aldehyde: 'C=O at the end of the chain, so that carbon also holds an H (–CHO)',
    ketone: 'C=O inside the chain, with a carbon on both sides',
    ether: 'an O between two carbons (C–O–C), with no C=O',
    acylchloride: '–COCl: the Cl is joined straight to the C=O carbon',
    amide: '–CONH_2: the N is joined straight to the C=O carbon',
    amine: '–NH_2 joined to a carbon that has no C=O',
    nitrile: '–C≡N: a carbon triple-bonded to nitrogen',
    anhydride: 'two R–C=O groups joined through one O: (RCO)_2O',
    arene: 'a benzene ring, general formula C_{n}H_{2n−6}',
    phenol: '–OH joined straight onto a benzene ring; no general formula (phenol itself is C_6H_5OH)'
  };
  function fcWhy(id) { var x = SERIES_BY_ID[id]; return '<b>' + x.name + '</b>: ' + D.fmt(FC_WHY[id]) + '.'; }
  function answerText(s, kind) {
    if (kind === 'name') return s.name;
    if (kind === 'fg') return D.fmt(s.fg);
    if (kind === 'gf') return D.fmt(s.gf);
    return D.fmt(s.ex[0][0]) + ' <small>(' + s.ex[0][1] + ')</small>';
  }
  function quizOptions(card) {
    var s = card.s, kind = card.t.ans, ids = [s.id];
    shuffled(LOOKALIKE[s.id] || []).forEach(function (id) { if (ids.length < 4) ids.push(id); });
    shuffled(D.SERIES.map(function (x) { return x.id; })).forEach(function (id) { if (ids.length < 4 && ids.indexOf(id) < 0) ids.push(id); });
    return shuffled(ids.map(function (id) { return { id: id, html: answerText(SERIES_BY_ID[id], kind) }; }));
  }

  function renderCardsSetup() {
    var box = $('#cards-body');
    box.innerHTML = '<div class="card fc-setup"><div class="eyebrow">Flashcards</div><h3>How many cards?</h3>' +
      '<p class="small-note">Questions on all 4 parts of the 16 series: name, functional group, general formula and examples.</p>' +
      '<div class="fc-count"><button class="fc-step" id="fc-minus" aria-label="Fewer cards">−</button><output id="fc-n">' + FC.n + '</output>' +
      '<button class="fc-step" id="fc-plus" aria-label="More cards">+</button></div><small class="fc-range">' + FC_MIN + ' – ' + FC_MAX + ' cards</small>' +
      '<h3 class="fc-how">How do you want to answer?</h3>' +
      '<div class="fc-modes" role="radiogroup">' +
        '<button role="radio" data-fcmode="flip"><b>' + ico('cards') + ' Flip cards</b><small>Think of the answer, flip, then say if you knew it</small></button>' +
        '<button role="radio" data-fcmode="quiz"><b>' + ico('check') + ' Quiz me</b><small>Pick the right answer from 4 choices</small></button></div>' +
      '<button class="btn-main" id="fc-start">Start</button></div>';
    function set(v) { FC.n = Math.max(FC_MIN, Math.min(FC_MAX, v)); $('#fc-n').textContent = FC.n; $('#fc-minus').disabled = FC.n <= FC_MIN; $('#fc-plus').disabled = FC.n >= FC_MAX; }
    function holdable(btn, d) {   // tap = ±1, hold = keeps going
      var t1, t2;
      function stop() { clearTimeout(t1); clearInterval(t2); }
      btn.addEventListener('pointerdown', function () { set(FC.n + d); t1 = setTimeout(function () { t2 = setInterval(function () { set(FC.n + d); }, 90); }, 420); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { btn.addEventListener(ev, stop); });
      btn.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(FC.n + d); } });
    }
    holdable($('#fc-minus'), -1); holdable($('#fc-plus'), 1); set(FC.n);
    function mode(m) { FC.mode = m; box.querySelectorAll('[data-fcmode]').forEach(function (b) { var on = b.getAttribute('data-fcmode') === m; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); }
    box.querySelectorAll('[data-fcmode]').forEach(function (b) { b.addEventListener('click', function () { mode(b.getAttribute('data-fcmode')); }); });
    mode(FC.mode || 'flip');
    $('#fc-start').addEventListener('click', function () {
      var b = this; b.disabled = true;
      loadFlashPics().then(go, go);
      function go() { startDeck(); }
    });
  }
  /* a deck is a queue: a card you did not know goes to the back and comes round again until you know it */
  function startDeck() {
    FC.deck = buildDeck(FC.n); FC.queue = FC.deck.slice(); FC.i = 0; FC.flipped = false;
    FC.deck.forEach(function (c) { c.rated = false; c.firstKnown = false; c.missed = false; c.opts = null; c.picked = null; });
    renderCard();
  }
  function rate(card, knew) {
    if (!card.rated) { card.rated = true; card.firstKnown = knew; }
    if (!knew) { card.missed = true; FC.queue.push(card); }
    FC.i++; FC.flipped = false;
    if (FC.i >= FC.queue.length) renderCardsDone(); else renderCard();
  }
  function renderCard() {
    var box = $('#cards-body'), c = FC.queue[FC.i], s = c.s, quiz = FC.mode === 'quiz';
    var total = FC.deck.length, repeat = FC.i >= total, extra = FC.queue.length - total;
    if (quiz && !c.opts) c.opts = quizOptions(c);
    if (quiz) c.picked = null;
    var front = '<span class="fc-tag t-' + c.t.ans + '">Answer: ' + fcLabel(c) + '</span>' + (repeat ? '<span class="fc-again">Again</span>' : '') +
      '<p class="fc-q">' + c.t.q(s) + '</p>' + (c.pic ? '<div class="fc-pic">' + c.pic.svg + '</div>' : '');
    var html = '<div class="fc-top"><button class="btn small alt" id="fc-back">' + ico('back') + ' Cards: ' + total + '</button>' +
      '<div class="fc-prog"><b>' + (FC.i + 1) + '</b> / ' + FC.queue.length + (extra > 0 ? '<small class="fc-rev">+' + extra + ' to review</small>' : '') + '</div></div>' +
      '<div class="fc-bar"><i style="width:' + (FC.i / FC.queue.length * 100) + '%"></i></div>';
    if (quiz) {
      html += '<div class="fc-quiz" data-s="' + s.id + '"><div class="fc-face-q">' + front + '</div><div class="fc-opts">' +
        c.opts.map(function (o, k) { return '<button class="fc-opt" data-k="' + k + '" data-id="' + o.id + '"><span class="fc-letter">' + 'ABCD'.charAt(k) + '</span><span>' + o.html + '</span></button>'; }).join('') +
        '</div><div class="fc-feedback" id="fc-fb" aria-live="polite"></div></div>' +
        '<div class="fc-nav one"><button class="btn" id="fc-next" disabled>Next ' + ico('play') + '</button></div>';
    } else {
      html += '<div class="fc-wrap"><div class="fc' + (FC.flipped ? ' flipped' : '') + '" id="fc" role="button" tabindex="0" aria-label="Flashcard: tap to flip">' +
        '<div class="fc-face fc-front">' + front + '<small class="fc-hint">Think of your answer, then tap to flip</small></div>' +
        '<div class="fc-face fc-back"><span class="fc-tag t-' + c.t.ans + '">' + fcLabel(c) + '</span><div class="fc-a' + (c.t.big ? ' big' : '') + '">' + c.t.a(s) + '</div>' +
          (c.pic ? '<small class="fc-sub">The structure is ' + c.pic.name + '.</small>' : '') + '<small class="fc-hint">Did you know it?</small></div>' +
        '</div></div>' +
        '<div class="fc-nav rate' + (FC.flipped ? ' show' : '') + '" id="fc-rate"><button class="btn fc-no" id="fc-no">' + ico('close') + ' Not yet</button>' +
        '<button class="btn fc-yes" id="fc-yes">' + ico('check') + ' I knew it</button></div>' +
        '<p class="fc-flip-note' + (FC.flipped ? ' hide' : '') + '" id="fc-note">Flip the card to check your answer</p>';
    }
    box.innerHTML = html;
    $('#fc-back').addEventListener('click', renderCardsSetup);
    if (quiz) {
      box.querySelectorAll('.fc-opt').forEach(function (b) {
        b.addEventListener('click', function () {
          if (c.picked != null) return;
          var k = +b.getAttribute('data-k'), right = c.opts[k].id === s.id; c.picked = k;
          studyRec('fc', s.id, right);
          box.querySelectorAll('.fc-opt').forEach(function (x, j) { x.disabled = true; if (c.opts[j].id === s.id) x.classList.add('right'); });
          if (!right) b.classList.add('wrong');
          (right ? sfx.match : sfx.bad)();
          $('#fc-fb').innerHTML = right ? '<b class="ok">Correct!</b>' + (c.pic ? ' It is ' + c.pic.name + '.' : '')
            : '<b class="no">Not quite.</b> The answer is <b>' + answerText(s, c.t.ans) + '</b>' + (c.t.ans === 'name' ? '' : ' (' + s.name.toLowerCase() + ')') + '.' +
              '<span class="fc-why">' + fcWhy(s.id) + '<br>Your pick ' + (c.t.ans === 'name' ? 'is ' : 'belongs to ') + fcWhy(c.opts[k].id) + '</span>This card will come back.';
          var nx = $('#fc-next'); nx.disabled = false; nx.focus();
          nx.onclick = function () { rate(c, right); };
        });
      });
    } else {
      var card = $('#fc');
      function flip() {
        FC.flipped = !FC.flipped; card.classList.toggle('flipped', FC.flipped);
        if (FC.flipped) { $('#fc-rate').classList.add('show'); $('#fc-note').classList.add('hide'); }
      }
      card.addEventListener('click', flip);
      card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
      $('#fc-yes').addEventListener('click', function () { rate(c, true); });
      $('#fc-no').addEventListener('click', function () { rate(c, false); });
    }
  }
  function renderCardsDone() {
    var total = FC.deck.length, known = FC.deck.filter(function (c) { return c.firstKnown; }).length;
    var miss = [], seen = {};
    FC.deck.forEach(function (c) { if (!c.firstKnown && !seen[c.s.id]) { seen[c.s.id] = 1; miss.push(c.s); } });
    var pct = Math.round(known / total * 100);
    $('#cards-body').innerHTML = '<div class="card fc-setup fc-done">' + bigIcon(pct >= 80 ? 'check' : 'learn') +
      '<h3>' + (pct === 100 ? 'Perfect set!' : pct >= 80 ? 'Great job!' : pct >= 50 ? 'Good effort!' : 'Keep practising!') + '</h3>' +
      '<div class="fc-score"><span><b>' + known + '</b> / ' + total + '</span><small>known first time</small></div>' +
      '<div class="fc-bar big"><i style="width:' + pct + '%"></i></div>' +
      (miss.length ? '<div class="fc-review"><h4>Review these classes</h4>' + miss.map(function (s) {
        return '<div class="fc-rev-row"><b>' + s.name + '</b><span><button class="chip small" data-goto="note" data-id="' + s.id + '">' + ico('notes') + ' Notes & trick</button></span></div>';
      }).join('') + '</div>' : '<p>You knew every card on the first try.</p>') +
      '<div class="btns"><button class="btn" id="fc-again">New set of ' + total + '</button><button class="btn alt" id="fc-change">Change settings</button></div></div>';
    $('#fc-again').addEventListener('click', startDeck);
    $('#fc-change').addEventListener('click', renderCardsSetup);
    document.querySelectorAll('#cards-body [data-goto]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-id'), toTrick = b.getAttribute('data-goto') === 'trick';
        setNotesTab('notes');
        var target = $('#note-' + id);
        if (target) setTimeout(function () { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); target.classList.remove('flash-hl'); void target.offsetWidth; target.classList.add('flash-hl'); }, 60);
      });
    });
  }
  function openCards() { renderCardsSetup(); loadFlashPics().catch(function () {}); }

  /* ---------------- Tutorial ---------------- */
  function miniCard(type, text, short) {
    return '<div class="tcard static t-' + type + '"><div class="tc-lbl">' + (short ? SHORT_LABEL : FULL_LABEL)[type] + '</div><div class="tc-txt' + (String(text).length > 10 ? ' long' : '') + '"><span class="tw">' + D.fmt(text) + '</span></div></div>';   // wrapped like the board tiles, so subscripts sit below the line
  }
  var alc = SERIES_BY_ID.alcohol;
  var TUT = [
    { t: 'The goal', h: '<p>Clear the board by collecting <b>4 matching cards</b> from the same class of compound – one of each type:</p>' +
      '<div class="tut-row">' + miniCard('name', alc.name) + miniCard('fg', alc.fg) + miniCard('gf', alc.gf) + miniCard('ex', alc.ex[0][0]) + '</div>' +
      '<p>When all 4 are in your tray, they disappear and you score points.</p>' },
    { t: 'Card colours', h: '<p>Each card type has its own colour and label, so you always know what you still need:</p>' +
      '<div class="tut-row">' + miniCard('name', 'Class of compound') + miniCard('fg', 'Functional group') + miniCard('gf', 'General formula') + miniCard('ex', 'Example') + '</div>' +
      '<p>The colour never tells you the class – you need your chemistry for that!</p>' },
    { t: 'Layers', h: '<div id="tut-layers" class="tut-demo"></div><p>Cards are stacked in layers. You can always <b>read</b> covered cards, but they are dimmed with a small lock ' +
      'and <b>cannot be picked</b> until every card on top of them is gone. Plan ahead!</p>' },
    { t: 'The tray', h: '<p>Tapping a free card moves it into the tray at the bottom. The tray holds <b>7 cards</b>.</p>' +
      '<ul><li>A complete set of 4 clears automatically.</li><li>If the tray fills up with 7 cards and no set – <b>you lose</b>.</li></ul>' },
    { t: 'Undo, Hint, Shuffle', h: '<ul><li><b>Undo (unlimited):</b> tap a tray card twice, or press Undo, to send it back to its exact spot on the board. ' +
      'Each undo adds <b>+20 seconds</b> to your time and takes away <b>10 points</b>.</li>' +
      '<li><b>Hint (3 per round):</b> highlights a good card to pick next.</li><li><b>Shuffle (1 per round):</b> re-deals the cards still on the board.</li></ul>' },
    { t: 'Boss and ? blocks', h: (function () {   // PROTOTYPE: pictures instead of long text
      var chip = function (cls, t) { return '<span class="tv-chip ' + cls + '">' + t + '</span>'; };
      return '<div class="tv-grid">' +
        '<div class="tv-panel"><div class="tv-head"><span class="tv-ico boss">' + ico('trophy') + '</span><div><b>Boss</b><small>Medium · Hard · Extreme</small></div></div>' +
          '<ol class="tv-flow"><li>Clear the board</li><li>A real molecule appears</li><li>Tick <b>every</b> functional group</li><li>Submit</li></ol>' +
          '<div class="tv-chips">' + chip('ok', 'Faster = bigger bonus') + chip('', '5 tries') + chip('bad', '5 wrong = round lost') + '</div></div>' +
        '<div class="tv-panel"><div class="tv-head"><span class="tv-ico q">?</span><div><b>? blocks</b><small>Extreme</small></div></div>' +
          '<ol class="tv-flow"><li>Tap a free ? block</li><li>Answer an SK025 question</li></ol>' +
          '<div class="tv-res"><span class="ok">' + ico('check') + ' Right</span>Block disappears, cards under it are free</div>' +
          '<div class="tv-res"><span class="bad">' + ico('close') + ' Wrong or 2 min</span>+30 s, new question next time</div>' +
          '<div class="tv-chips">' + chip('bad', '4 wrong = round over') + '</div></div>' +
        '</div>';
    })() },
    { t: 'Modes, rank and streak', h: (function () {
      var sets = function (n) { var t = ['name', 'fg', 'gf', 'ex'], o = ''; for (var i = 0; i < 4; i++) if (n === 4 || t[i] !== 'gf') o += '<i class="t-' + t[i] + '"></i>'; return '<span class="tv-set">' + o + '</span>'; };
      var row = function (m, n, cards, unlock) { return '<div class="tv-mode"><b>' + m + '</b><span class="tv-cls">' + n + '</span>' + sets(cards) + '<small>' + unlock + '</small></div>'; };
      return '<div class="tv-ladder">' + row('Beginner', '3 classes', 3, 'Start here') + row('Easy', '6 classes', 4, ico('lock') + ' 3 Beginner wins') +
          row('Medium', '9 classes', 4, ico('lock') + ' 3 Easy wins') + row('Hard', '13 classes', 4, ico('lock') + ' 3 Medium wins') + row('Extreme', '17 + ? blocks', 4, ico('lock') + ' 3 Hard wins') + '</div>' +
        '<p class="tv-key"><span><i class="t-name"></i>Class</span><span><i class="t-fg"></i>Functional group</span><span><i class="t-gf"></i>General formula</span><span><i class="t-ex"></i>Example</span><br>Beginner sets have no General formula card</p>' +
        '<div class="tv-grid four">' +
          '<div class="tv-tile">' + ico('flask') + '<b>XP & rank</b><small>Easy and up</small></div>' +
          '<div class="tv-tile">' + ico('flame') + '<b>Streak</b><small>Play every day</small></div>' +
          '<div class="tv-tile">' + ico('star') + '<b>Daily mission</b><small>Daily twist, +' + DAILY_BONUS + ' pts</small></div>' +
          '<div class="tv-tile">' + ico('tubes') + '<b>Plushies</b><small>Free them, they walk in your lab</small></div>' +
        '</div>' +
        '<div class="btns" style="margin-top:14px"><button class="btn" id="tut-practice">Try a practice round</button></div>';
    })() }
  ];
  var tutIdx = 0;
  function renderTutorial() {
    if (!$('#tut-guided')) {
      var gb = el('<div class="card tut-guided" id="tut-guided"><div class="tg-ico">' + BEE_MINI.replace('width="40" height="40"', 'width="56" height="56"') + '</div><div><b>Guided tutorial round</b><p>Play a real board while I show you what to do, step by step.</p></div><button class="btn small" id="btn-tut-round">Start</button></div>');
      var stk = $('#tut-card').parentNode; stk.insertBefore(gb, stk.firstChild);
      $('#btn-tut-round').addEventListener('click', tutStart);
      /* PROTOTYPE: the full app tour lives here too, as step 1 before the guided round */
      var tb = el('<div class="card tut-guided tut-tour" id="tut-tour"><div class="tg-ico"><svg viewBox="4 8 92 92" width="56" height="56" aria-hidden="true">' + Plush.plush(guidePlush()) + '</svg></div>' +
        '<div><b>App tour</b><p>A quick walk around the home screen: what each button does and where to find things.</p></div><button class="btn small" id="btn-tut-tour">Start</button></div>');
      stk.insertBefore(tb, gb);
      stk.insertBefore(el('<div class="tut-start-h">Start here</div>'), tb);
      stk.insertBefore(el('<div class="tut-start-h">The rules</div>'), $('#tut-card'));
      $('#btn-tut-tour').addEventListener('click', function () { sfx.pick(); tourStart(null); });
    }
    var s = TUT[tutIdx];
    $('#tut-card').innerHTML = '<h3>' + s.t + '</h3>' + s.h;
    $('#tut-dots').innerHTML = TUT.map(function (_, i) { return '<i class="' + (i === tutIdx ? 'on' : '') + '"></i>'; }).join('');
    $('#tut-prev').disabled = tutIdx === 0;
    $('#tut-next').textContent = tutIdx === TUT.length - 1 ? 'Done ✓' : 'Next ›';
    var demo = $('#tut-layers');
    if (demo) { // static two-layer demo
      var lay = { gridW: 6, gridH: 6, halfW: 46, halfH: 37, unitH: 18.5 };
      demo.style.width = lay.gridW * lay.halfW + 'px'; demo.style.height = lay.gridH * lay.unitH + 6 + 'px';
      var demoTiles = [
        { x: 0, y: 0, layer: 0, type: 'gf', text: alc.gf, covered: true },
        { x: 2, y: 0, layer: 0, type: 'name', text: 'Ketone', covered: true },
        { x: 4, y: 0, layer: 0, type: 'ex', text: 'CH_3CHO', covered: false },
        { x: 1, y: 2, layer: 1, type: 'fg', text: '–OH', covered: false }
      ];
      demo.innerHTML = demoTiles.map(function (t, i) { return tileHtml({ id: 'd' + i, card: { type: t.type, text: t.text }, slot: t }, !t.covered, lay); }).join('');
      fitText(demo.querySelectorAll('.tile-top, .tile-bottom'));
    }
    var pr = $('#tut-practice');
    if (pr) pr.addEventListener('click', function () { startGame('practice', { shape: 'pyramid' }); });
  }
  $('#tut-prev').addEventListener('click', function () { if (tutIdx > 0) { tutIdx--; renderTutorial(); } });
  $('#tut-next').addEventListener('click', function () { if (tutIdx < TUT.length - 1) { tutIdx++; renderTutorial(); } else { tutIdx = 0; show('home'); } });

  /* ---------------- PROTOTYPE: guided tutorial round ----------------
     A real Beginner-style board (3 classes, 3 cards each). Speech bubbles and a bouncing arrow walk the player
     through their first set; then they clear the rest on their own. */
  var TUT_TYPES = ['name', 'fg', 'ex'];
  function tutGood(g) {
    var free = function (t) { return t.where === 'board' && E.isFree(g, t.id); };
    var full = g.seriesIds.filter(function (sid) { return g.tiles.filter(function (t) { return t.card.series === sid; }).every(free); });
    return full.length > 0 && g.tiles.some(function (t) { return !E.isFree(g, t.id); });
  }
  function aOrAn(w) { return /^[aeiou]/i.test(w) ? 'an' : 'a'; }
  function tutTile(sel) { return $('#board .tile[data-id="' + sel + '"]'); }
  function coachEl() {
    var c = $('#coach');
    if (!c) {
      c = el('<div id="coach" class="coach hidden"><div class="coach-dim"></div><div class="coach-ring"></div><div class="coach-arrow">' +
        '<svg viewBox="0 0 40 56" width="40" height="56"><path d="M20 4v38M6 30l14 16 14-16" fill="none" stroke="#D8B65D" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M20 4v38M6 30l14 16 14-16" fill="none" stroke="#1F4035" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
        '<div class="coach-bubble"><div class="coach-who">' + BEE_MINI + '</div><div class="coach-txt"></div><div class="coach-btns"></div></div></div>');
      document.body.appendChild(c);
      window.addEventListener('resize', function () { if (ui.tut && ui.tut.step) coachPlace(); });
    }
    return c;
  }
  var BEE_MINI = '<img src="icons/icon-192.png" alt="" width="40" height="40">';
  /* PROTOTYPE: a random plushie from the shelf guides each tutorial */
  function guidePlush() { var ids = Object.keys(Plush.ANIMALS); return ids[Math.floor(Math.random() * ids.length)]; }
  /* step = { target: element or selector function, text, btn, only (tile id the player must tap), dim } */
  function coach(step) {
    var c = coachEl(); ui.tut.step = step;
    ui.tut.only = step.only != null ? step.only : null;
    ui.tut.wait = !!step.btn;
    $('.coach-txt', c).innerHTML = step.text;
    var bb = $('.coach-btns', c); bb.innerHTML = '';
    // PROTOTYPE: "tap anywhere to continue" instead of a Next button (choice steps keep real buttons)
    var go = function () { sfx.pick(); var f = step.next; step.next = null; if (f) f(); };
    c.onclick = null; c.classList.remove('tapnext');
    if (step.choices) step.choices.forEach(function (ch) { var b = el('<button class="btn small' + (ch.alt ? ' alt' : '') + '">' + ch.label + '</button>'); b.addEventListener('click', function (e) { e.stopPropagation(); sfx.pick(); step.next = null; ch.go(); }); bb.appendChild(b); });
    else if (step.btn) {
      bb.appendChild(el('<span class="coach-tap">Tap anywhere to continue</span>'));
      var shown = Date.now(); c.classList.add('tapnext');
      c.onclick = function (e) { if (e.target.closest && e.target.closest('.coach-skip')) return; if (Date.now() - shown < 350) return; c.onclick = null; c.classList.remove('tapnext'); go(); };
    }
    if (step.skip !== false) { var sk = el('<button class="link-btn coach-skip">' + (ui.tut && ui.tut.kind === 'tour' ? 'Skip tour' : 'Skip tutorial') + '</button>'); sk.addEventListener('click', function (e) { e.stopPropagation(); tutSkip(); }); bb.appendChild(sk); }
    if (!ui.tut.guide) ui.tut.guide = guidePlush();
    $('.coach-who', c).innerHTML = '<svg viewBox="4 8 92 92" role="img" aria-label="' + Plush.ANIMALS[ui.tut.guide].name + ' plushie">' + Plush.plush(ui.tut.guide) + '</svg>';
    c.classList.remove('hidden'); c.classList.toggle('no-dim', !step.dim); c.classList.toggle('tour', !!(ui.tut && ui.tut.kind === 'tour'));
    c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
    coachPlace();
  }
  function coachPlace() {
    var c = $('#coach'), step = ui.tut && ui.tut.step; if (!c || !step) return;
    var t = typeof step.target === 'function' ? step.target() : step.target ? $(step.target) : null;
    var ring = $('.coach-ring', c), arrow = $('.coach-arrow', c), bub = $('.coach-bubble', c);
    var W = window.innerWidth, H = window.innerHeight;
    if (!t) { ring.style.display = 'none'; arrow.style.display = 'none'; bub.style.left = Math.max(12, (W - Math.min(W - 24, 420)) / 2) + 'px'; bub.style.top = Math.round(H * 0.32) + 'px'; return; }
    var r = t.getBoundingClientRect(), pad = 6;
    ring.style.display = ''; ring.style.left = r.left - pad + 'px'; ring.style.top = r.top - pad + 'px'; ring.style.width = r.width + pad * 2 + 'px'; ring.style.height = r.height + pad * 2 + 'px';
    ring.classList.toggle('tight', !!step.only || r.width < 200);
    var bw = Math.min(W - 24, 420); bub.style.width = bw + 'px';
    var bh = bub.offsetHeight, below = r.bottom + 70 + bh < H - 10, above = r.top - 70 - bh > 10;
    var useBelow = step.place === 'below' ? true : step.place === 'above' ? false : (r.top + r.height / 2 < H / 2 ? below || !above : !above && below);
    var bx = Math.max(12, Math.min(W - bw - 12, r.left + r.width / 2 - bw / 2));
    var by = useBelow ? Math.min(H - bh - 10, r.bottom + 64) : Math.max(10, r.top - 64 - bh);
    if (r.height > H * 0.55) by = Math.max(10, Math.min(H - bh - 10, r.top + 16));   // a very tall target (the board): sit on top of it
    bub.style.left = bx + 'px'; bub.style.top = by + 'px';
    var showArrow = r.height <= H * 0.55;
    arrow.style.display = showArrow ? '' : 'none';
    arrow.style.left = r.left + r.width / 2 - 20 + 'px';
    arrow.style.top = (useBelow ? r.bottom + 6 : r.top - 62) + 'px';
    arrow.classList.toggle('up', useBelow);
  }
  function coachHide() { var c = $('#coach'); if (c) { c.classList.add('hidden'); c.classList.remove('tapnext'); c.onclick = null; } if (ui.tut) { ui.tut.step = null; ui.tut.only = null; ui.tut.wait = false; } }
  function tutStart() {
    var s = load(); s.tutAsked = true; save();
    var pool = shuffled(['alcohol', 'alkene', 'carboxylic', 'ketone', 'aldehyde', 'amine', 'ester', 'alkane', 'haloalkane']);
    if (s.warm === 'game') { pool = ['carboxylic'].concat(pool.filter(function (x) { return x !== 'carboxylic'; })); s.warm = 'done'; save(); }
    startGame('practice', { tutorial: true, types: TUT_TYPES, shape: 'pyramid', seriesIds: pool.slice(0, 3) });
  }
  function tutBegin() {
    ui.tut = { kind: 'basic', picks: 0, warned: false };
    $('#hud-mode').textContent = 'Tutorial round'; $('#hud-theme').textContent = 'Guided · 3 classes';
    var g = G, free = function (t) { return t.where === 'board' && E.isFree(g, t.id); };
    var sid = g.seriesIds.filter(function (x) { return g.tiles.filter(function (t) { return t.card.series === x; }).every(free); })[0];
    var cards = TUT_TYPES.map(function (ty) { return g.tiles.filter(function (t) { return t.card.series === sid && t.card.type === ty; })[0]; });
    ui.tut.sid = sid; ui.tut.cards = cards.map(function (t) { return t.id; });
    var cov = g.tiles.filter(function (t) { return !E.isFree(g, t.id); })[0];
    var sr = SERIES_BY_ID[sid];
    var steps = [
      { target: null, dim: true, btn: 'Let\'s go!', text: '<b>Welcome to your tutorial round!</b><br>I\'ll show you how to play. Your goal: <b>clear every card</b> from the board.' },
      { target: '#board', btn: 'Next', text: 'This is the <b>board</b>. Each card is a <b>Class of compound</b>, a <b>Functional group</b> or an <b>Example</b>. The coloured label on each card tells you which.' },
      cov ? { target: function () { return tutTile(cov.id); }, btn: 'Next', text: 'See the dimmed card with a lock? It is <b>covered</b>. You can read it, but you can\'t pick it until the cards on top of it are gone.' } : null,
      { target: function () { return tutTile(cards[0].id); }, only: cards[0].id, text: 'Let\'s make a set! Tap <b>' + D.fmt(cards[0].card.text) + '</b>. It is a <b>Class of compound</b>.' }
    ].filter(Boolean);
    var i = 0;
    function run() { var st = steps[i++]; if (!st) return; if (st.btn) st.next = run; coach(st); }
    ui.tut.run = run;
    run();
  }
  var TYPE_SAY = { name: function (c) { return 'Tap <b>' + D.fmt(c.text) + '</b> – the <b>Class of compound</b>.'; },
    fg: function (c, sr) { return 'Now its <b>functional group</b>: tap <b>' + D.fmt(c.text) + '</b>.'; },
    gf: function (c, sr) { return '<b>New card!</b> Tap the <b>general formula</b> of ' + sr.name.toLowerCase() + 's: <b>' + D.fmt(c.text) + '</b>.'; },
    ex: function (c, sr) { return 'Last one: the <b>example</b> <b>' + D.fmt(c.text) + '</b>' + (c.exName ? ' (' + c.exName + ')' : '') + '. It is ' + aOrAn(sr.name) + ' ' + sr.name.toLowerCase() + '.'; } };
  function tutAfterPick(id, res) {
    var t = ui.tut, cards = t.cards, sr = SERIES_BY_ID[t.sid];
    t.picks++;
    if (t.phase === 'free') {
      if (!t.warned && G.status === 'playing' && G.tray.length >= 5) {
        t.warned = true;
        coach({ target: '#tray', btn: 'Got it', place: 'above', text: '<b>Careful!</b> Your tray holds <b>7 cards</b>. If it fills up before you finish a set, the round is lost. Use <b>Undo</b> to send a card back.' });
        ui.tut.step.next = function () { coachHide(); };
      }
      return;
    }
    var k = cards.indexOf(id);
    if (k < 0) return;
    if (k < cards.length - 1) {
      var nextCard = G.tiles[cards[k + 1]].card;
      var say = function () { coach({ target: function () { return tutTile(cards[k + 1]); }, only: cards[k + 1], text: TYPE_SAY[nextCard.type](nextCard, sr) }); };
      setTimeout(function () {
        if (k === 0 && t.kind === 'basic') {
          coach({ target: '#tray', place: 'above', btn: 'Next', text: 'It moved into your <b>tray</b>. When all <b>3 cards of the same class</b> are in the tray, they clear and you score points.' });
          ui.tut.step.next = say;
        } else say();
      }, 350);
    } else if (res.matched) {
      coachHide(); ui.tut.wait = true;
      setTimeout(function () {
        if (t.kind === 'easy') {
          coach({ target: '#match-list', place: 'below', btn: 'Let\'s go!', text: '<b>A full set of 4!</b> You matched ' + sr.name + ' (+' + res.gained + '). Now clear the rest. The tray still holds <b>7 cards</b>, so plan for sets of 4.' });
          ui.tut.step.next = function () { easyDone(); };
          return;
        }
        coach({ target: '#match-list', place: 'below', btn: 'Next', text: '<b>You matched ' + sr.name + '!</b> The set cleared and you scored <b>+' + res.gained + '</b>. Every class you finish gets a tick here.' });
        ui.tut.step.next = function () {
          coach({ target: '#btn-hint', place: 'above', btn: 'I\'ll try!', text: 'Now <b>clear the rest yourself</b>. Find the 3 cards of each class. Stuck? Press <b>Hint</b> and I\'ll highlight a good card.' });
          ui.tut.step.next = function () { coachHide(); ui.tut.phase = 'free'; startTimer(); };
        };
      }, 900);
    }
  }
  /* PROTOTYPE: first Easy round = a short guided set of 4 cards (General formula is new) */
  function easyBegin() {
    var g = G, free = function (t) { return t.where === 'board' && E.isFree(g, t.id); };
    var sid = g.seriesIds.filter(function (x) { return g.tiles.filter(function (t) { return t.card.series === x; }).every(free); })[0];
    ui.tut = { kind: 'easy', picks: 0, warned: true };
    var gfTile = g.tiles.filter(function (t) { return t.card.type === 'gf' && free(t); })[0] || g.tiles.filter(function (t) { return t.card.type === 'gf'; })[0];
    var steps = [{ target: null, dim: true, btn: 'Show me', text: '<b>Easy mode unlocked!</b> From now on every set has <b>4 cards</b>:' +
      '<div class="tut-row coach-row">' + miniCard('name', 'Class') + miniCard('fg', 'Functional group') + miniCard('gf', 'General formula') + miniCard('ex', 'Example') + '</div>' }];
    if (gfTile) steps.push({ target: function () { return tutTile(gfTile.id); }, btn: 'Next', text: 'This is the new <b>General formula</b> card (orange label). It is the formula for the whole class – like <b>' + D.fmt(SERIES_BY_ID.alcohol.gf) + '</b> for alcohols.' });
    if (sid) {
      var order = ['name', 'fg', 'gf', 'ex'];
      var cards = order.map(function (ty) { return g.tiles.filter(function (t) { return t.card.series === sid && t.card.type === ty; })[0]; });
      ui.tut.sid = sid; ui.tut.cards = cards.map(function (t) { return t.id; });
      steps.push({ target: function () { return tutTile(cards[0].id); }, only: cards[0].id, text: 'Let\'s make a set of 4. ' + TYPE_SAY.name(cards[0].card) });
    } else steps.push({ target: '#board', btn: 'Let\'s go!', text: 'Find all 4 cards of a class to clear a set. Good luck!', last: true });
    var i = 0;
    function run() { var st = steps[i++]; if (!st) return; if (st.btn) st.next = st.last ? easyDone : run; coach(st); }
    run();
  }
  function easyDone() { coachHide(); ui.tut = null; var s = load(); s.easyTut = true; save(); startTimer(); }
  function tutSkip() {
    if (ui.tut && ui.tut.kind === 'tour') { tourEnd(false); return; }
    if (ui.tut && ui.tut.kind === 'lab') { coachHide(); ui.tut = null; return; }
    if (ui.tut && ui.tut.kind === 'easy') { easyDone(); return; }
    coachHide(); var s = load(); s.tutAsked = true; save();
    if (ui.tut && G && G.status === 'playing') { ui.tut.phase = 'free'; startTimer(); toast('Tutorial tips off – clear the board your way', 2200); }
  }
  function tutEnd(won) {
    coachHide(); stopTimer();
    var s = load(); if (won) { s.tutDone = true; s.xp += 20; } save();
    ui.tut = null;
    if (won) { sfx.win(); openModal(bigIcon('trophy') + '<h2>Tutorial complete!</h2><p>You cleared your first board. You\'re ready for <b>Beginner</b> mode: 3 classes, 3 cards each. Win 3 Beginner rounds to unlock Easy.</p><div class="badge-new">+20 XP</div>', [
      { label: 'Play Beginner', onClick: function () { startGame('beginner'); } },
      { label: 'Home', cls: 'alt', onClick: function () { show('home'); } }]); }
    else { sfx.lose(); openModal(bigIcon('tubes', true) + '<h2>Tray full!</h2><p>No worries – that happens. Try the tutorial round again: pick cards that belong to the same class, and use Undo if your tray gets crowded.</p>', [
      { label: 'Try again', onClick: tutStart }, { label: 'Home', cls: 'alt', onClick: function () { show('home'); } }]); }
  }
  /* first time the game opens (new players only) */
  function offerTutorial() {
    var s = load();
    if (s.tutAsked || s.tutDone || (s.history || []).length) return false;
    s.tutAsked = true; save();
    openModal('<div class="tut-offer">' + BEE_MINI.replace('width="40" height="40"', 'width="88" height="88"') + '</div><h2>New to Orgo-Go!?</h2><p>Try a quick <b>tutorial round</b>. I\'ll guide you step by step with tips and arrows – it takes about 2 minutes.</p>', [
      { label: 'Start tutorial round', onClick: tutStart },
      { label: 'Maybe later', cls: 'alt', onClick: function () { toast('You can start it any time from the Tutorial tab', 2600); } }
    ]);
    return true;
  }

  /* PROTOTYPE: app tour for new players – shows where everything is, then offers the tutorial round */
  function tourSteps() {   // PROTOTYPE: short tour – where things are; the warm-up comes right after
    var lab = labOpen() ? '<b>My lab and the shop</b><br>Spend the coins you win on renovations and decorations for your lab.'
      : '<b>Your lab</b> 🔒<br>Opens at <b>Level ' + LAB_LEVEL + '</b> (' + RANKS[LAB_LEVEL - 1][1] + '). Keep the coins you win – you\'ll spend them on renovations and decorations.';
    return [
      { target: null, dim: true, btn: 'Show me around', text: '<b>Welcome to Orgo-Go!</b><br>Here\'s a quick look at where everything is.' },
      { target: '#snapcard', text: '<b>Orgo-Snap!</b><br>Find chemistry in everyday things at home: snap a photo and discover the compound inside.' },
      { target: '#drawcard', text: '<b>Draw It!</b><br>Draw structures and get them marked. Stuck? <b>Guided</b> shows you step by step.' },
      { target: '#sec-play', text: '<b>The main game</b><br>Match cards of the same class of compound to clear the board. Tap <b>Beginner ▾</b> to change the mode.' },
      { target: '#btn-plush', text: '<b>Plushies</b><br>Clear a class\'s set 3 times in games to free its plushie. Freed plushies walk around in your lab.' },
      { target: '#lb-lab', scroll: 'top', text: lab + '<br>Tap <b>anywhere on the lab</b> to go in.' },
      { target: function () { return $('#tabbar'); }, place: 'above', text: '<b>Down here</b><br>Tutorial, Notes & memory tricks, Battle, Ranks and Settings. You can replay this tour from <b>Tutorial</b>.' },
      { target: null, dim: true, last: true, skip: false, text: '<b>Let\'s warm up!</b><br>Before your first game: snap something from home, draw it, then play a board with it. About 5 minutes.' }
    ];
  }
  function tourStart(done) {
    if (G && G.status === 'playing') return false;
    closeModal(); show('home');
    var steps = tourSteps(), i = 0, total = steps.length;
    if (!done) { var lastStep = steps[steps.length - 1]; lastStep.btn = 'Done'; lastStep.text = '<b>That\'s everything!</b><br>Orgo-Snap! and Draw It! each have their own short how-to the first time you open them.'; }
    else steps[steps.length - 1].btn = 'Start warm-up';
    ui.tut = { kind: 'tour', done: done };
    var scH = $('#screen-home .scroll');
    if (scH && !tourStart.bound) { tourStart.bound = true; scH.addEventListener('scroll', function () { if (ui.tut && ui.tut.kind === 'tour' && ui.tut.step) coachPlace(); }, { passive: true }); }
    function run() {
      var st = steps[i++]; if (!st) { tourEnd(false); return; }
      if (!st.btn) st.btn = 'Next';
      st.next = st.last ? function () { tourEnd(true); } : run;
      if (st.last && done) st.choices = [{ label: 'Start warm-up', go: function () { tourEnd(true); } }, { label: 'Skip warm-up', alt: true, go: function () { var s0 = load(); s0.warm = 'done'; save(); tourEnd(false); } }];
      if (i > 1) st.text += '<div class="tour-count">' + (i - 1) + ' / ' + (total - 1) + '</div>';
      var t = typeof st.target === 'function' ? st.target() : st.target ? $(st.target) : null;
      var sc = $('#screen-home .scroll');
      if (t && sc && sc.contains(t)) {
        if (st.scroll === 'top') sc.scrollTop = 0;
        else { var r = t.getBoundingClientRect(), sr = sc.getBoundingClientRect(); sc.scrollTop = sc.scrollTop + r.top - sr.top - Math.max(16, (sr.height - r.height) / 2); }
        requestAnimationFrame(function () { requestAnimationFrame(function () { if (ui.tut && ui.tut.kind === 'tour') coach(st); }); });
      } else coach(st);
    }
    run();
    return true;
  }
  /* PROTOTYPE: short lab tutorial, shown once when the lab opens */
  function labTour() {
    var s = load(); if (!s.labTutPending || current !== 'lab') return; s.labTutPending = false; save();
    var steps = [
      { target: '#lab-view', text: '<b>Welcome to your lab!</b><br>It starts out messy. Each marker is a job – tap one to fix it with your coins.' },
      { target: '.lab-tabs', text: '<b>The shop</b><br><b>Renovate</b> the basics first. Then <b>Decorate</b> it, buy <b>Upgrades</b>, and stock up on <b>Power-ups</b> for your games.' },
      { target: '#lab-head .lab-pill', text: '<b>Your coins</b><br>Win rounds from Easy up to earn more. Your freed plushies come and live here too.' }
    ], i = 0;
    ui.tut = { kind: 'lab' };
    (function run() { var st = steps[i++]; if (!st) { coachHide(); ui.tut = null; return; } st.btn = 'Next'; st.next = run; coach(st); })();
  }
  function tourEnd(play) {
    var done = ui.tut && ui.tut.kind === 'tour' ? ui.tut.done : null;
    coachHide(); var c = $('#coach'); if (c) c.classList.remove('tour');
    ui.tut = null; var s = load(); s.tourDone = true; if (done) s.tutAsked = true; save();
    var sc = $('#screen-home .scroll'); if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' });
    if (play === true && done) setTimeout(done, 300);   // only "Let's play!" goes on to the tutorial round
  }
  /* PROTOTYPE: warm-up for new players – one compound all the way: Orgo-Snap! (vinegar) → Draw It! (ethanoic acid) → tutorial round with carboxylic acid */
  var WARM_ITEM = 'Vinegar', WARM_DRAW = 'd148';
  function warmNow() { return load().warm || ''; }
  function warmSet(v) { var s = load(); s.warm = v; save(); }
  function warmStart() {
    warmSet('snap');
    var it = SNAP.filter(function (x) { return x.item === WARM_ITEM; })[0];
    var st = snapStore(); st.mode = 'missions'; st.tutorial = true; save();
    snap.mode = 'missions'; snap.item = it; snap.stage = 'mission'; snap.verdict = null; snap.picked = {}; if (snap.photo) URL.revokeObjectURL(snap.photo); snap.photo = null;
    show('snap');
    setTimeout(function () { snapTutorial(function () {}); }, 300);
  }
  function warmBar(n, txt) {
    return '<div class="warm-bar"><span class="wb-step">Warm-up ' + n + ' of 3</span><span class="wb-txt">' + txt + '</span><button class="link-btn" id="warm-skip">Skip warm-up</button></div>';
  }
  function warmBind() { var b = $('#warm-skip'); if (b) b.addEventListener('click', function () { warmSet('done'); toast('Warm-up skipped – the main game is on the home page', 2600); show('home'); }); }
  var SAMPLE_VINEGAR = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#e9e3d2"/><rect y="150" width="200" height="50" fill="#b9a07a"/>' +
    '<rect x="86" y="20" width="28" height="20" rx="4" fill="#c2412d"/><path d="M88 40h24v22l18 24v86a10 10 0 0 1-10 10H80a10 10 0 0 1-10-10V86l18-24z" fill="#f5edcf" stroke="#1f4035" stroke-width="4"/>' +
    '<rect x="70" y="102" width="60" height="50" fill="#fbfaef" stroke="#1f4035" stroke-width="3"/><text x="100" y="124" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="12" fill="#1f4035">VINEGAR</text><text x="100" y="140" text-anchor="middle" font-family="sans-serif" font-size="8" fill="#1f4035">5% acidity</text></svg>');
  function warmSnapDecor() {
    if (warmNow() !== 'snap' || current !== 'snap' || snap.mode !== 'missions' || !snap.item || snap.item.item !== WARM_ITEM) return;
    var box = $('#snap-body'); if (!box || box.querySelector('.warm-bar')) return;
    var msg = snap.stage === 'mission' ? 'Find some vinegar at home and snap it. No vinegar nearby? Use our sample photo.'
      : snap.stage === 'quiz' ? 'Vinegar contains <b>ethanoic acid</b>. Tick its functional group – look for <b>–COOH</b>.'
      : snap.stage === 'result' ? 'Nice! Next, draw ethanoic acid yourself.' : 'Checking your photo…';
    box.insertAdjacentHTML('afterbegin', warmBar(1, msg));
    if (snap.stage === 'mission') {
      var skip = $('#snap-skip'); if (skip) skip.remove();
      var btns = box.querySelector('.snap-btns');
      if (btns) { btns.insertAdjacentHTML('afterend', '<button class="btn alt warm-sample" id="warm-sample">' + ico('upload') + ' Use a sample photo</button>');
        $('#warm-sample').addEventListener('click', function () { sfx.pick(); snap.photo = SAMPLE_VINEGAR; snap.verdict = { status: 'match' }; snap.stage = 'quiz'; renderSnap(); }); }
    }
    if (snap.stage === 'result') {
      var nx = $('#snap-next'); if (nx) nx.remove();
      box.insertAdjacentHTML('beforeend', '<div class="btns"><button class="btn" id="warm-to-draw">Next: Draw It! ▶</button></div>');
      $('#warm-to-draw').addEventListener('click', function () {
        sfx.pick(); warmSet('draw');
        var d = drawStore(); d.guided = true; d.intro = true; save();
        draw.q = null; show('draw');
      });
    }
    warmBind();
  }
  function warmDrawPick() {   // Draw It! during the warm-up: the guided ethanoic acid question
    if (warmNow() !== 'draw') return false;
    var q = DQ.filter(function (x) { return x.id === WARM_DRAW; })[0]; if (!q) return false;
    var d = drawStore(); d.guided = true; save();
    draw.q = q; if (draw.photo) URL.revokeObjectURL(draw.photo);
    draw.photo = null; draw.stage = 'question'; draw.res = null; draw.shown = false; draw.paid = false; draw.tries = 0; draw.step = 0; draw.gres = null; draw.afterDemo = false;
    WB.strokes = []; WB.tool = 'pen'; renderDraw(); return true;
  }
  function warmDrawDecor() {
    if (warmNow() !== 'draw' || current !== 'draw' || !draw.q || draw.q.id !== WARM_DRAW) return;
    var box = $('#draw-body'); if (!box || box.querySelector('.warm-bar')) return;
    var doneG = draw.stage === 'gstep' && draw.gres && draw.gres.ok && (DW.guide(draw.q)[draw.step] || {}).final;
    var doneN = draw.stage === 'result' && draw.res && draw.res.result === 'right';
    box.insertAdjacentHTML('afterbegin', warmBar(2, doneG || doneN ? 'Well done! Now play your first board – ethanoic acid\'s class is in it.' : 'Draw <b>ethanoic acid</b> step by step. Tap <b>Show me this step</b> if you\'re not sure.'));
    if (doneG || doneN) {
      box.insertAdjacentHTML('beforeend', '<div class="btns"><button class="btn" id="warm-to-game">Next: your first game ▶</button></div>');
      $('#warm-to-game').addEventListener('click', function () { sfx.pick(); warmSet('game'); tutStart(); });
    } else box.insertAdjacentHTML('beforeend', '<div class="btns"><button class="btn small alt" id="warm-to-game2">Skip to the game ▶</button></div>'),
      $('#warm-to-game2').addEventListener('click', function () { sfx.pick(); warmSet('game'); tutStart(); });
    warmBind();
  }
  /* new players: the app tour first, then the tutorial-round offer */
  function firstRun() {
    var s = load();
    if (!s.tourDone && !(s.history || []).length && s.profile && s.profile.username) { tourStart(function () { warmStart(); }); return true; }
    return offerTutorial();
  }

  /* ---------------- Records ---------------- */
  /* =====================================================================
     RANKS: My Records · Individual Ranking · Class Ranking (online, Firestore 'ranks')
     ===================================================================== */
  var RK = { cat: 'mine', comp: 'normal', mode: null, cache: {} };
  var RK_TTL = 60000;
  function rkMode() {
    if (RK.comp === 'battle') return 'battle';
    if (RK.cat === 'cls') return 'overall';   // class ranking for normal games: every difficulty added together
    return RK.mode || (MODE_ORDER.indexOf(load().lastMode) >= 0 ? load().lastMode : 'easy');
  }
  function me2() { var u = C && C.user(), pf = load().profile || {}; return { uid: u ? u.uid : null, cls: (pf.className || '').toUpperCase(), name: pf.username || '' }; }
  function renderRecords() {
    var box = $('#records'); box.innerHTML = '';
    if (STUDY) box.appendChild(el('<button class="card progress-link" data-go="progress">' + ico('chart') + '<span><b>My progress</b><small>Check-up scores and accuracy for each class of compound</small></span>' + ico('arrow') + '</button>'));
    box.appendChild(el('<div class="seg rk-cat" role="tablist">' + [['mine', 'My Records'], ['ind', 'Individual'], ['cls', 'Class']].map(function (c) {
      return '<button role="tab" class="' + (RK.cat === c[0] ? 'on' : '') + '" data-rkcat="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>'));
    if (RK.cat === 'mine') { renderMyRecords(box); return; }
    var mode = rkMode();
    var sel = '<div class="rk-sel"><div class="seg rk-comp">' + [['normal', 'Normal game'], ['battle', 'Real-Time Battle']].map(function (c) {
      return '<button class="' + (RK.comp === c[0] ? 'on' : '') + '" data-rkcomp="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>' +
      (RK.comp === 'normal' && RK.cat === 'ind' ? '<div class="rk-modes" role="tablist">' + MODE_ORDER.map(function (m) {
        return '<button role="tab" class="' + (mode === m ? 'on' : '') + '" data-rkmode="' + m + '">' + E.MODES[m].label + '</button>'; }).join('') + '</div>' : '') + '</div>';
    box.appendChild(el(sel));
    var area = el('<div class="rec-card rk-board" id="rk-board"></div>'); box.appendChild(area);
    loadBoard(mode, false);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-rkcat]'), b = e.target.closest('[data-rkcomp]'), c = e.target.closest('[data-rkmode]'), r = e.target.closest('[data-rkretry]');
    if (a) { RK.cat = a.getAttribute('data-rkcat'); renderRecords(); }
    else if (b) { RK.comp = b.getAttribute('data-rkcomp'); renderRecords(); }
    else if (c) { RK.mode = c.getAttribute('data-rkmode'); renderRecords(); }
    else if (r) loadBoard(rkMode(), true);
  });
  /* test accounts (class that isn't a real chemistry class, e.g. ADADA) stay off the rankings */
  function realClassRows(rows) { return (rows || []).filter(function (x) { return !x.cls || !!validClass(x.cls); }); }
  function loadBoard(mode, force) {
    var area = $('#rk-board'); if (!area) return;
    var hit = RK.cache[mode];
    if (hit && !force && Date.now() - hit.at < RK_TTL) { drawBoard(mode, hit.rows, hit.at); return; }
    if (hit) drawBoard(mode, hit.rows, hit.at, true); else area.innerHTML = '<div class="rk-state"><div class="spinner"></div><p>Loading the ' + boardName(mode) + ' ranking…</p></div>';
    if (!C || location.protocol === 'file:') { area.innerHTML = rkError('Online rankings only work on the online version of the game.'); return; }
    if (!navigator.onLine) { if (!hit) area.innerHTML = rkError('You\'re offline. Connect to the internet to see the rankings.'); return; }
    (mode === 'overall' ? Promise.all(MODE_ORDER.map(function (m) {   // all five difficulties together
      var h = RK.cache[m]; return h && !force && Date.now() - h.at < RK_TTL ? h.rows : C.fetchRanks(m).then(function (r) { r = realClassRows(r); RK.cache[m] = { rows: r, at: Date.now() }; return r; });
    })).then(function (lists) { return [].concat.apply([], lists); }) : C.fetchRanks(mode)).then(function (rows) {
      rows = realClassRows(rows);
      RK.cache[mode] = { rows: rows, at: Date.now() };
      if (rkMode() === mode && current === 'records') drawBoard(mode, rows, Date.now());
    }).catch(function (e) { if (rkMode() === mode && $('#rk-board')) $('#rk-board').innerHTML = rkError(C.explain(e)); });
  }
  function rkError(msg) { return '<div class="rk-state">' + bigIcon('trophy', true) + '<p>' + msg + '</p><button class="btn alt" data-rkretry="1">Try again</button></div>'; }
  function boardName(mode) { return mode === 'battle' ? 'Real-Time Battle' : mode === 'overall' ? 'All modes' : E.MODES[mode].label; }
  function avatar(name) {
    var h = 0; for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
    return '<span class="rk-av" style="background:hsl(' + h + ',55%,86%);color:hsl(' + h + ',45%,30%)">' + esc((name || '?').charAt(0).toUpperCase()) + '</span>';
  }
  function medal(i) { return i < 3 ? '<span class="rk-medal m' + (i + 1) + '">' + (i + 1) + '</span>' : '<span class="rk-num">' + (i + 1) + '</span>'; }

  /* Individual: normal modes = 50% best score + 50% best time (each compared with the best in that ranking);
     Real-Time Battle = fastest finishing time (score breaks ties). */
  function rankPlayers(mode, rows) {
    rows = rows.filter(function (r) { return r.rounds > 0 && r.bestTime >= 0 && r.name; });   // a 0 s round (Time Freeze) still counts
    if (mode === 'battle') return rows.sort(function (a, b) { return a.bestTime - b.bestTime || b.bestScore - a.bestScore; });
    var T = function (r) { return Math.max(r.bestTime, 100); };   // times under 0.1 s count as 0.1 s, so nothing divides by 0
    var maxS = Math.max.apply(null, rows.map(function (r) { return r.bestScore; }).concat([1])), minT = Math.min.apply(null, rows.map(T).concat([Infinity]));
    rows.forEach(function (r) { r.perf = 0.5 * (r.bestScore / maxS) + 0.5 * (minT / T(r)); });
    return rows.sort(function (a, b) { return b.perf - a.perf || a.bestTime - b.bestTime; });
  }
  /* Class: each class needs 3+ ranked students. Average score = total score of all finished rounds ÷ students;
     average time = mean of each student's average round time; accuracy = cards that made a set ÷ cards picked.
     Combined = 70% score + 30% time, each compared with the best class in that ranking. */
  var CLASS_MIN = 1;   // every class with at least one ranked student appears
  function rankClasses(rows) {
    var g = {};
    rows.forEach(function (r) {
      var k = (r.cls || '').toUpperCase(); if (!k || !(r.rounds > 0)) return;
      var c = g[k] || (g[k] = { cls: k, n: 0, score: 0, time: 0, picks: 0, good: 0 });
      c.n++; c.score += r.totalScore; c.time += r.totalTime / r.rounds; c.picks += r.picks || 0; c.good += r.good || 0;
    });
    var all = Object.keys(g).map(function (k) { var c = g[k]; c.avgScore = c.score / c.n; c.avgTime = c.time / c.n; c.acc = c.picks ? c.good / c.picks * 100 : null; return c; });
    var ok = all.filter(function (c) { return c.n >= CLASS_MIN; });
    var CT = function (c) { return Math.max(c.avgTime, 100); };
    var maxS = Math.max.apply(null, ok.map(function (c) { return c.avgScore; }).concat([1])), minT = Math.min.apply(null, ok.map(CT).concat([Infinity]));
    ok.forEach(function (c) { c.perf = 0.7 * (c.avgScore / maxS) + 0.3 * (minT / CT(c)); });
    ok.sort(function (a, b) { return b.perf - a.perf || a.avgTime - b.avgTime; });
    return { ranked: ok, waiting: all.length - ok.length, all: g };
  }
  function drawBoard(mode, rows, at, refreshing) {
    var area = $('#rk-board'); if (!area) return;
    var who = me2(), signedIn = !!who.uid, html = '';
    var head = '<div class="card-head"><h3>' + ico(RK.cat === 'ind' ? 'trophy' : 'learn') + (RK.cat === 'ind' ? 'Top 50 players' : 'Top 20 classes') + ' · ' + boardName(mode) + '</h3>' +
      '<button class="rk-refresh" data-rkretry="1" aria-label="Refresh">' + (refreshing ? '<span class="spinner sm"></span>' : '↻') + '</button></div>';
    if (RK.cat === 'ind') {
      var list = rankPlayers(mode, rows.slice());
      if (!list.length) html = '<div class="rk-state">' + bigIcon('trophy') + '<p>No one has finished ' + (mode === 'battle' ? 'a Real-Time Battle' : 'a ' + boardName(mode) + ' round') + ' online yet.' + (signedIn ? ' Be the first!' : '') + '</p></div>';
      else {
        var mine = -1; list.forEach(function (r, i) { if (r.uid === who.uid) mine = i; });
        function row(r, i) {
          return '<tr class="' + (r.uid === who.uid ? 'me' : '') + '"><td>' + medal(i) + '</td><td><div class="rk-who">' + avatar(r.name) + '<div><b>' + esc(r.name) + (r.uid === who.uid ? ' <em>you</em>' : '') + '</b><small>' + esc(r.cls || '') + '</small></div></div></td>' +
            '<td>' + fmtTime(r.bestTime) + '</td><td>' + r.bestScore + '</td></tr>';
        }
        html = '<table class="rk-table"><thead><tr><th>#</th><th>Player</th><th>Best time</th><th>Best score</th></tr></thead><tbody>' +
          list.slice(0, 50).map(row).join('') + (mine >= 50 ? '<tr class="rk-gap"><td colspan="4">⋯</td></tr>' + row(list[mine], mine) : '') + '</tbody></table>';
        if (signedIn && mine < 0) html += '<p class="rk-note">You\'re not on this ranking yet – finish ' + (mode === 'battle' ? 'a Real-Time Battle by clearing the board first' : 'a ' + boardName(mode) + ' round') + ' while signed in.</p>';
        html += '<p class="rk-note">' + (mode === 'battle' ? 'Ranked by the fastest time to clear a battle board (best score breaks ties).' : 'Ranked 50/50 on best time and best score: each player\'s best time and best score are compared with the top ones here. They can come from different rounds.') + '</p>';
      }
    } else if (mode === 'overall') {
      /* Class ranking (normal games): total score of every finished round by the class, all five difficulties added together */
      var tc = {}, mc = who.cls;
      rows.forEach(function (r) {
        var k = (r.cls || '').toUpperCase(); if (!k || !(r.rounds > 0)) return;
        var c = tc[k] || (tc[k] = { cls: k, score: 0, rounds: 0, uids: {} });
        c.score += r.totalScore || 0; c.rounds += r.rounds; c.uids[r.uid] = 1;
      });
      var tl = Object.keys(tc).map(function (k) { var c = tc[k]; c.n = Object.keys(c.uids).length; return c; })
        .sort(function (a, b) { return b.score - a.score || a.cls.localeCompare(b.cls); });
      if (!tl.length) html = '<div class="rk-state">' + bigIcon('learn') + '<p>No class is on the ranking yet.</p></div>';
      else html = '<table class="rk-table cls"><thead><tr><th>#</th><th>Class</th><th>Total score</th><th>Rounds</th></tr></thead><tbody>' +
        tl.slice(0, 20).map(function (c, i) {
          return '<tr class="' + (c.cls === mc ? 'me' : '') + '"><td>' + medal(i) + '</td><td><b>' + esc(c.cls) + (c.cls === mc ? ' <em>yours</em>' : '') + '</b><small>' + c.n + ' student' + (c.n > 1 ? 's' : '') + '</small></td>' +
            '<td>' + c.score.toLocaleString() + '</td><td>' + c.rounds + '</td></tr>';
        }).join('') + '</tbody></table>';
      var myPos = -1; tl.forEach(function (c, i) { if (c.cls === mc) myPos = i; });
      if (mc && myPos >= 20) html += '<p class="rk-note">Your class <b>' + esc(mc) + '</b> is #' + (myPos + 1) + ' with ' + tl[myPos].score.toLocaleString() + ' points.</p>';
      else if (mc && myPos < 0) html += '<p class="rk-note">Your class <b>' + esc(mc) + '</b> has no finished rounds on the ranking yet.</p>';
      html += '<details class="rk-how"><summary>How are classes ranked?</summary><ul>' +
        '<li>Every finished round by every student in the class counts, in all five modes (Beginner to Extreme), all-time.</li>' +
        '<li><b>Total score</b> = all those round scores added together. The class with the highest total is #1.</li></ul></details>';
    } else {
      var rc = rankClasses(rows), top = rc.ranked.slice(0, 20), mineCls = who.cls;
      if (!top.length) html = '<div class="rk-state">' + bigIcon('learn') + '<p>No class is on the ' + boardName(mode) + ' ranking yet.</p></div>';
      else {
        html = '<table class="rk-table cls"><thead><tr><th>#</th><th>Class</th><th>Avg score</th><th>Avg time</th><th>Accuracy</th></tr></thead><tbody>' +
          top.map(function (c, i) {
            return '<tr class="' + (c.cls === mineCls ? 'me' : '') + '"><td>' + medal(i) + '</td><td><b>' + esc(c.cls) + (c.cls === mineCls ? ' <em>yours</em>' : '') + '</b><small>' + c.n + ' student' + (c.n > 1 ? 's' : '') + '</small></td>' +
              '<td>' + Math.round(c.avgScore) + '</td><td>' + fmtTime(c.avgTime) + '</td><td>' + (c.acc == null ? '–' : c.acc.toFixed(0) + '%') + '</td></tr>';
          }).join('') + '</tbody></table>';
      }
      var myC = mineCls && rc.all[mineCls];
      if (mineCls && !top.some(function (c) { return c.cls === mineCls; })) html += '<p class="rk-note">Your class <b>' + esc(mineCls) + '</b>: ' + (myC ? myC.n + ' student' + (myC.n > 1 ? 's' : '') + ' on this ranking' + (myC.n < CLASS_MIN ? ' (needs ' + CLASS_MIN + ' to be ranked)' : ', not in the top 20 yet') : 'no one on this ranking yet') + '.</p>';
      html += '<details class="rk-how"><summary>How are classes ranked?</summary><ul>' +
        '<li>Only finished rounds count' + (mode === 'battle' ? ' (battles you won by clearing the board)' : '') + ', all-time. Every class with at least one student on this ranking is included.</li>' +
        '<li><b>Average score</b> = total score of every finished round by the class ÷ number of students.</li>' +
        '<li><b>Average time</b> = each student\'s average finishing time, averaged across the class.</li>' +
        '<li><b>Accuracy</b> = cards that ended up in a completed set ÷ all cards picked.</li>' +
        '<li>Order: 70% average score + 30% average time, each compared with the best class here, so big and small classes compete fairly. Accuracy is shown but not counted.</li></ul></details>';
    }
    if (!signedIn) html += '<div class="rk-join">' + ico('learn') + '<span>Sign in with Google to put your results on the rankings.</span><button class="btn" id="rk-signin">Sign in</button></div>';
    html += '<p class="rk-upd">Updated ' + new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '</p>';
    area.innerHTML = head + html;
    var si = $('#rk-signin'); if (si) si.addEventListener('click', function () { if (load().profile && load().profile.username) doSignIn(); else askProfile(); });
  }
  function renderMyRecords(box) {
    var s = load(), r = rankInfo(s.xp);
    box.appendChild(el('<div class="rec-card"><h3>' + ico('flask') + 'Lab ID</h3><div class="rec-stats">' +
      '<div><small>Rank</small><b>Lv ' + r.level + '</b></div><div><small>XP</small><b>' + s.xp + '</b></div><div><small>Streak</small><b>' + streakNow() + ' d</b></div></div></div>'));
    // all five difficulties in one table, so they are easy to compare
    box.appendChild(el('<div class="rec-card"><h3>' + ico('trophy') + 'Normal game</h3><table class="rec-table rec-modes"><tr><th>Mode</th><th>Wins</th><th>Best time</th><th>Best score</th></tr>' +
      MODE_ORDER.map(function (m) {
        var b = s.best[m], open = isUnlocked(m);
        return '<tr class="' + (open ? '' : 'locked') + '"><td>' + (open ? '' : ico('lock')) + E.MODES[m].label + '</td><td>' + (s.wins[m] || 0) + '</td>' +
          '<td>' + (b && b.time != null ? fmtTime(b.time) : '–') + '</td><td>' + (b && b.score != null ? b.score : '–') + '</td></tr>';
      }).join('') + '</table></div>'));
    var rows = s.history.slice(-10).reverse().map(function (h) {
      return '<tr><td>' + (E.MODES[h.mode] ? E.MODES[h.mode].label : h.mode) + (h.daily ? ' ★' : '') + '</td><td>' + (h.won ? 'Win' : 'Lost') + '</td><td>' + fmtTime(h.time) + '</td><td>' + h.score + '</td></tr>';
    }).join('');
    box.appendChild(el('<div class="rec-card"><h3>' + ico('clock') + 'Recent rounds</h3>' + (rows ? '<table class="rec-table"><tr><th>Mode</th><th>Result</th><th>Time</th><th>Score</th></tr>' + rows + '</table>'
      : '<p>No rounds played yet.</p>') + '</div>'));
    var bs = battleStore();
    box.appendChild(el('<div class="rec-card"><h3>' + ico('swords') + 'Battle</h3><div class="rec-stats"><div><small>Won</small><b>' + bs.wins + '</b></div><div><small>Lost</small><b>' + bs.losses + '</b></div><div><small>Points</small><b>' + bs.points + '</b></div></div></div>'));
    var q = (s.rankQueue || []).length;
    box.appendChild(el('<div class="rec-soon"><b>' + (C && C.user() ? 'Online rankings are on' : 'Join the online rankings') + '</b>' +
      (C && C.user() ? 'Every round you finish is added to the Individual and Class rankings.' + (q ? ' ' + q + ' result' + (q > 1 ? 's are' : ' is') + ' waiting to upload' + (rankError ? ': ' + rankError : ' (needs internet).') + ' They upload automatically – nothing is lost.' : '')
        : 'Sign in with Google to put your finished rounds on the Individual and Class rankings. Your records here stay on this device until then.') + '</div>'));
  }

  /* --- sending finished rounds (queued, so nothing is lost offline; each round has an id so it can't count twice) --- */
  var RANK_MIN_MS = 0;   // no minimum time: Time Freeze can make a round take almost no time on the clock
  function queueRank(mode, score, time, picks, good, id) {
    if (C.RANK_MODES.indexOf(mode) < 0) return;
    if (!(time >= RANK_MIN_MS && time <= 7200000 && score >= 0 && score <= 20000)) return;   // outside what the database accepts
    var s = load(); s.rankQueue = s.rankQueue || [];
    if (id && s.rankQueue.some(function (x) { return x.id === id; })) return;
    s.rankQueue.push({ mode: mode, id: id || Date.now().toString(36) + Math.random().toString(36).slice(2, 8), score: Math.max(0, Math.round(score)), time: Math.round(time), picks: picks || 0, good: Math.min(good || 0, picks || 0) });
    if (s.rankQueue.length > 100) s.rankQueue = s.rankQueue.slice(-100);
    save(); flushRanks();
  }
  /* Results are only removed from the queue once the database has accepted them. If an upload is refused
     (e.g. the rankings rules aren't published yet) it stays queued and is retried later – never thrown away. */
  var flushing = false, flushTimer = null;
  function flushRanks() {
    var s = load(), pf = s.profile;
    if (flushing || !C || !C.user() || !navigator.onLine || !(s.rankQueue || []).length || !(pf && pf.username && pf.className)) return;
    flushing = true;
    var items = s.rankQueue.slice(), i = 0, failed = 0;
    (function next() {
      if (i >= items.length) {
        flushing = false;
        var seen = items.map(function (x) { return x.id; });
        if ((load().rankQueue || []).some(function (x) { return seen.indexOf(x.id) < 0; })) { setTimeout(flushRanks, 0); return; }   // results added while uploading
        clearTimeout(flushTimer); if (failed) flushTimer = setTimeout(flushRanks, 60000);   // try the refused ones again in a minute
        return;
      }
      var item = items[i++];
      C.submitRank(item.mode, item, pf).then(function () {
        var st = load(); st.rankQueue = (st.rankQueue || []).filter(function (x) { return x.id !== item.id; }); save();
        delete RK.cache[item.mode]; next();
      }).catch(function (e) {
        failed++; rankError = C.explain(e);
        var st = load(); (st.rankQueue || []).forEach(function (x) { if (x.id === item.id) x.tries = (x.tries || 0) + 1; }); save();
        next();
      });
    })();
  }
  var rankError = '';
  window.addEventListener('online', flushRanks);
  /* One-off: rounds finished in under 3 s since the rankings started (2 Dec 2026) were refused by the old 3-second
     minimum and never uploaded. Put them back in the queue from this phone's round history. */
  function recoverFastRounds(u) {
    var s = load(); if (s.rankRecovered1) return;
    if (!(s.rankSeeded || {})[u.uid]) { s.rankRecovered1 = 1; save(); return; }   // first sign-in: the record copy below already includes these rounds
    var since = Date.UTC(2026, 11, 2, 6, 0);   // 2 Dec 2026, 2 pm Malaysia time
    (s.history || []).forEach(function (h) {
      if (h.won && !h.daily && h.date >= since && h.time >= RANK_MIN_MS && h.time < 3000 && MODE_ORDER.indexOf(h.mode) >= 0)
        queueRank(h.mode, h.score, h.time, 0, 0, 'rec' + h.date);
    });
    s.rankRecovered1 = 1; save();
  }
  /* first sign-in on this device: copy existing records into the online rankings (only where the player has none yet) */
  function seedRanks(u) {
    var s = load(), pf = s.profile; s.rankSeeded = s.rankSeeded || {};
    if (!u || s.rankSeeded[u.uid] || !(pf && pf.username && pf.className)) return;
    var jobs = MODE_ORDER.map(function (m) {
      var b = s.best[m]; if (!b || b.time == null || b.score == null) return null;
      var hist = s.history.filter(function (h) { return h.won && h.mode === m && !h.daily; });
      var seed = hist.length ? { rounds: hist.length, totalScore: hist.reduce(function (a, h) { return a + h.score; }, 0), totalTime: hist.reduce(function (a, h) { return a + h.time; }, 0) }
        : { rounds: 1, totalScore: b.score, totalTime: b.time };
      seed.bestScore = b.score; seed.bestTime = b.time;
      seed.totalScore = Math.max(seed.totalScore, b.score); seed.totalTime = Math.max(seed.totalTime, b.time);   // the best round may be older than the saved history
      return C.seedRank(m, seed, pf);
    }).filter(Boolean);
    Promise.all(jobs).then(function () { var st = load(); st.rankSeeded = st.rankSeeded || {}; st.rankSeeded[u.uid] = 1; save(); RK.cache = {}; }).catch(function () { /* try again next time */ });
  }

  /* =====================================================================
     GAME
     ===================================================================== */
  var G = null;                 // engine state
  var ui = { elapsed: 0, startTs: 0, running: false, timer: null, pendingTray: null, pendingIds: null,
             armed: null, armTimer: null, hintId: null, hintTimer: null, lay: null, lastCoverToast: 0, lastOpts: null, daily: false };

  function startGame(mode, opts) {
    opts = opts || {};
    mus.boss = false;   // a new round starts with its own music
    ui.trayShown = [];
    var resume = opts.resume || null;
    if (!resume && (opts.daily || opts.seed == null) && !opts.skipSaved && mode !== 'battle' && mode !== 'practice') {
      var skey = opts.daily ? 'daily' : mode;
      if (savedGame(skey)) { offerSaved(skey, function () { var o = {}; Object.keys(opts).forEach(function (k) { o[k] = opts[k]; }); o.skipSaved = true; startGame(mode, o); }); return; }
    }
    if (resume) { opts = {}; Object.keys(resume.opts || {}).forEach(function (k) { opts[k] = resume.opts[k]; }); if (opts.dailyTypeName) opts.dailyType = DAILY_TYPES.filter(function (d) { return d.name === opts.dailyTypeName; })[0]; }
    /* Show the game screen first and measure the space left for the board, so the whole board
       (header, every layer, tray, power-ups and buttons) fits on one screen without scrolling. */
    closeModal();
    var cfg = E.MODES[mode] || E.MODES.easy;
    $('#hud-q').classList.toggle('hidden', !(opts.questions != null ? opts.questions : cfg.questions));
    $('#hud-opp').classList.toggle('hidden', mode !== 'battle');
    setPowerBar(mode, opts);
    var tsz = opts.traySize || E.TRAY_SIZE, empty = '';    // an empty tray of the right size, so it is measured at full height
    for (var ti = 0; ti < tsz; ti++) empty += '<div class="slot"><span class="num">' + (ti + 1) + '</span></div>';
    $('#tray').innerHTML = empty + '<div class="tray-count"><b id="hud-tray">0/' + tsz + '</b><small>IN TRAY</small></div>';
    $('#board').innerHTML = '';
    show('game');
    var wrap = $('#board-wrap'), w = window.innerWidth;
    var availW = Math.max(200, wrap.clientWidth - 40), availH = Math.max(150, wrap.clientHeight - 50);   // minus padding and the board's border
    var cols = w < 700 ? 5 : Math.max(6, Math.min(13, Math.floor(w / 115)));
    var halfW = Math.min(availW / (cols * 2), 64), tileH = halfW * 2 * 0.78;
    var eo = {}; Object.keys(opts).forEach(function (k) { eo[k] = opts[k]; });
    eo.mode = mode; eo.cols = opts.cols || cols;
    eo.aspect = opts.aspect || availH / availW;
    eo.fitRows = opts.fitRows || availH / tileH;     // battles use the layout stored in the battle
    if (!resume && mode === 'easy' && !opts.daily && !load().easyTut) { opts.easyGuide = true; eo.easyGuide = true; }
    G = resume ? resume.G : E.newGame(eo);
    if (!resume && (opts.tutorial || opts.easyGuide)) {   // PROTOTYPE: pick a board where one class has every card free (for the guided set) and at least one card is covered
      for (var tries = 0; tries < 80 && !tutGood(G); tries++) { eo.seed = (G.seed + 7919) % 1e9; G = E.newGame(eo); }
    }
    ui.daily = !!opts.daily; ui.dailyType = opts.dailyType || null; ui.newSpecimens = []; ui.boss = null; ui.qRecent = ui.qRecent || [];
    ui.opts = opts;
    ui.lastOpts = ui.daily ? opts : { mode: mode, shape: opts.shape };
    $('#screen-game').classList.toggle('countdown', !!G.timeLimitMs);
    $('#hud-mode').textContent = ui.daily ? ui.dailyType.name : mode === 'battle' ? (opts.bot ? 'Bot battle' : 'Battle · 1 vs 1') : G.cfg.label + (mode === 'practice' ? '' : ' round');
    $('#hud-theme').textContent = ui.daily ? "Today's Experiment · " + G.cfg.label : mode === 'battle' ? '7 classes · fastest wins' : G.style ? { mirror: 'Mirror board', rings: 'Rings board' }[G.style] : G.pattern ? 'Mixed-pattern board' : E.SHAPES[G.shape].label + ' board';
    if (mode !== 'battle') $('#hud-opp').classList.add('hidden');
    $('#time-label').textContent = G.timeLimitMs ? 'Left' : 'Time';
    var sst = snapStore();
    if (!resume && mode !== 'practice' && mode !== 'battle' && !opts.noHelp && (sst.bankHints || sst.bankShuffles)) {
      G.hintsLeft += sst.bankHints; G.shufflesLeft += sst.bankShuffles;
      var got = [sst.bankHints ? '+' + sst.bankHints + ' hint' + (sst.bankHints > 1 ? 's' : '') : '', sst.bankShuffles ? '+' + sst.bankShuffles + ' shuffle' + (sst.bankShuffles > 1 ? 's' : '') : ''].filter(Boolean).join(' and ');
      sst.bankHints = 0; sst.bankShuffles = 0; save();
      setTimeout(function () { toast('Orgo-Snap! power-ups: ' + got + ' this round', 2400); }, mode === 'easy' ? 1800 : 300);
    }
    ui.elapsed = resume ? resume.elapsed || 0 : 0; ui.pendingTray = null; ui.pendingIds = null; ui.armed = null; ui.hintId = null;
    if (resume) {
      if (resume.newSpecimens) ui.newSpecimens = resume.newSpecimens;
      var rp = resume.pw || {};
      if (ui.pw.on) { ui.pw.freeze = rp.freeze || 0; ui.pw.catalyst = rp.catalyst || 0; ui.pw.shield = !!rp.shield; if (ui.pw.freeze) $('.g-stats').classList.add('frozen'); if (ui.pw.catalyst) $('.g-stats').classList.add('boosted'); renderPowerBar(); renderPowerMeter(); }
    }
    $('#board-wrap').scrollTop = 0;
    render();
    paintScenes();
    if (!resume && opts.tutorial) { tutBegin(); return; }
    if (!resume && opts.easyGuide) { easyBegin(); return; }
    ui.tut = null;
    if (resume) { updateTime(); toast('Welcome back! Your saved game continues from ' + fmtTime(elapsed()), 2400); startTimer(); }
    else if (mode === 'easy' && !load().easyTut && !load().easyNote) {   // PROTOTYPE: only the first time (when the Easy intro was not seen), not every Easy round
      var sN = load(); sN.easyNote = true; save();
      openModal(bigIcon('tubes') + '<h2>Easy mode: match 4 cards</h2><p>From Easy mode onwards, every set has <b>4 cards</b>: the <b>Class of compound</b>, ' +
        '<b>Functional group</b>, <b>General formula</b> and <b>Example</b> of the same class of compound.</p>' +
        '<div class="tut-row">' + miniCard('name', 'Class of compound') + miniCard('fg', 'Functional group') + miniCard('gf', 'General formula') + miniCard('ex', 'Example') + '</div>',
        [{ label: 'Got it', onClick: startTimer }]);
    } else startTimer();
  }

  /* ---------- Timer (count-up, pauses with menus or when the app is hidden) ---------- */
  function startTimer() {
    if (ui.running || !G || G.status !== 'playing' || (ui.pw && ui.pw.freeze > 0)) return;
    ui.running = true; ui.startTs = performance.now();
    ui.timer = setInterval(updateTime, 100);
  }
  function stopTimer() {
    if (!ui.running) return;
    ui.elapsed += performance.now() - ui.startTs; ui.running = false; clearInterval(ui.timer);
    updateTime();
  }
  function elapsed() { return ui.elapsed + (ui.running ? performance.now() - ui.startTs : 0) + (G ? G.timePenaltyMs : 0); }
  function updateTime() {
    var t = elapsed();
    if (G && G.timeLimitMs) {
      $('#hud-time').textContent = fmtTime(Math.max(0, G.timeLimitMs - t));
      $('#hud-time').classList.toggle('low', G.timeLimitMs - t < 30000);
      if (G.status === 'playing' && E.checkTimeLimit(G, t)) { stopTimer(); closeModal(); clearInterval(ui.qTimer); sfx.bad(); setTimeout(showResult, 300); }
    } else $('#hud-time').textContent = fmtTime(t);
  }
  document.addEventListener('visibilitychange', function () {
    if (current !== 'game') return;
    if (G && G.mode === 'battle') return;
    if (document.hidden) stopTimer(); else if (!modalOpen() || ui.qOpen) startTimer();
  });

  /* ---------- Layout ---------- */
  function computeLayout() {
    var wrap = $('#board-wrap');
    var availW = wrap.clientWidth - 40, availH = wrap.clientHeight - 50;
    var halfW = Math.min(availW / G.gridW, 64);
    var halfH = halfW * 0.78;
    if (!G.style && G.gridH * halfH / 2 > availH) {   // very small screens: shrink a little (tidy Hard/Extreme boards scroll instead)
      var fitHalfW = (availH / (G.gridH / 2)) / 0.78;
      halfW = Math.max(Math.min(halfW, fitHalfW), Math.min(halfW, window.innerWidth >= 700 ? 36 : 30));
      halfH = halfW * 0.78;
    }
    return { halfW: halfW, halfH: halfH, unitH: halfH / 2, gridW: G.gridW, gridH: G.gridH };
  }

  function tileHtml(t, free, lay) {
    var sl = t.slot, gap = Math.max(2, lay.halfW * 0.06);
    var w = lay.halfW * 2 - gap, h = lay.halfH * 2 - gap;
    // standard sizes for every card on the board; only text that does not fit is shrunk (fitText)
    var fs = Math.min(lay.halfH * 0.5, 22);
    var lbl = Math.max(7.5, Math.min(lay.halfH * 0.3, 12));
    var cls = 'tile t-' + t.card.type + (free ? ' free' : ' covered') + (ui.hintId === t.id ? ' hinted' : '');
    if (t.card.type === 'q') fs = Math.min(lay.halfH * 0.85, 34);
    return '<div class="' + cls + '" data-id="' + t.id + '" style="left:' + (sl.x * lay.halfW) + 'px;top:' + (sl.y * lay.unitH) + 'px;width:' + w +
      'px;height:' + h + 'px;z-index:' + (sl.layer * 1000 + sl.y) + '">' +
      '<div class="tile-top" style="font-size:' + fs.toFixed(1) + 'px"><span class="ct">' + D.fmt(t.card.text) + '</span></div>' +
      '<div class="tile-bottom" style="font-size:' + lbl.toFixed(1) + 'px">' + SHORT_LABEL[t.card.type] + '</div>' +
      (free ? '' : '<span class="lock">' + ICON.lock + '</span>') + '</div>';
  }

  function render() { renderHud(); renderBoard(); renderTray(); renderMatchList(); if (G && G.mode === 'battle') renderOpp(); }
  /* PROTOTYPE: tick list of the classes in this round, and a "You matched …" message after every set */
  function seriesLeft(sid) { return G.tiles.filter(function (t) { return t.card.series === sid && t.where !== 'gone'; }).length; }
  function renderMatchList(justId) {
    var box = $('#match-list'); if (!box || !G) return;
    var done = 0;
    var rows = G.seriesIds.map(function (sid) {
      var ok = seriesLeft(sid) === 0; if (ok) done++;
      return '<li class="' + (ok ? 'done' : '') + (sid === justId ? ' just' : '') + '"><i>' + (ok ? ICON.check : '') + '</i><span>' + SERIES_BY_ID[sid].name + '</span></li>';
    }).join('');
    box.innerHTML = '<div class="ml-head"><b>Matched</b><small>' + done + '/' + G.seriesIds.length + '</small></div><ul>' + rows + '</ul>';
    var j = box.querySelector('li.just'); if (j && j.scrollIntoView && box.scrollWidth > box.clientWidth) j.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }
  /* PROTOTYPE: the matched set pops up as a fan of cards for a moment, so players see how the cards connect */
  function setFan(m) {
    var old = $('#set-fan'); if (old) old.remove();
    var order = { name: 0, fg: 1, gf: 2, ex: 3 };
    var cards = m.ids.map(function (i) { return G.tiles[i].card; }).sort(function (a, b) { return order[a.type] - order[b.type]; });
    var n = cards.length, html = '<div class="set-fan" id="set-fan" aria-hidden="true"><div class="sf-row">';
    cards.forEach(function (c, k) {
      var rot = (k - (n - 1) / 2) * 9, lift = Math.abs(k - (n - 1) / 2) * 7;
      html += '<div class="sf-card" style="--r:' + rot + 'deg;--y:' + lift + 'px;--d:' + (k * 60) + 'ms">' + miniCard(c.type, c.text, true) + '</div>';
    });
    html += '</div><div class="sf-name">' + SERIES_BY_ID[m.series].name + '</div></div>';
    var f = el(html); document.body.appendChild(f);
    var br = $('#board') && $('#board').getBoundingClientRect(); if (br) f.style.top = Math.round(br.top + br.height * 0.42) + 'px';
    setTimeout(function () { f.classList.add('out'); }, 1250);
    setTimeout(function () { if (f.parentNode) f.remove(); }, 1700);
  }
  function matchPop(sid) {
    var p = $('#match-pop'); if (!p) return;
    p.innerHTML = '<span class="mp-tick">' + ICON.check + '</span><span>You matched <b>' + SERIES_BY_ID[sid].name + '</b>!</span>';
    p.classList.remove('show'); void p.offsetWidth; p.classList.add('show');
    clearTimeout(ui.popTimer); ui.popTimer = setTimeout(function () { p.classList.remove('show'); }, 1600);
  }

  function renderHud() {
    $('#hud-score').textContent = G.score;
    $('#hud-sets').textContent = G.setsCleared + '/' + G.totalSets;
    $('#cnt-undo').textContent = G.cfg.undos < 0 ? '∞' : G.undosLeft;
    $('#cnt-hint').textContent = G.hintsLeft;
    $('#cnt-shuffle').textContent = G.shufflesLeft;
    var qs = $('#hud-q');
    if (G.qTotal) { qs.classList.remove('hidden'); qs.innerHTML = '? blocks ' + (G.qTotal - G.qRight) + ' left · wrong <b>' + G.qWrong + '/' + G.qMaxWrong + '</b>'; }
    else qs.classList.add('hidden');
    var playing = G.status === 'playing';
    $('#btn-undo').disabled = !playing || !G.tray.length || (G.cfg.undos >= 0 && G.undosLeft <= 0);
    $('#btn-hint').disabled = !playing || G.hintsLeft <= 0;
    $('#btn-shuffle').disabled = !playing || G.shufflesLeft <= 0;
  }

  /* tidy Hard/Extreme boards can run a little past the screen: show a hint until the player scrolls down */
  function updateScrollHint() {
    var w = $('#board-wrap'), more = w.scrollHeight - w.clientHeight - w.scrollTop > 24;
    $('#scroll-hint').classList.toggle('hidden', !more);
  }
  $('#board-wrap').addEventListener('scroll', updateScrollHint, { passive: true });
  function renderBoard() {
    setTimeout(updateScrollHint, 0);
    var lay = ui.lay = computeLayout(), board = $('#board');
    board.style.width = lay.gridW * lay.halfW + 'px';
    board.style.height = (lay.gridH * lay.unitH + 4) + 'px';
    var html = window.ChemDeco.plateSvg(G.tiles.map(function (t) { return t.slot; }), lay, G.layers || G.cfg.layers, G.pattern ? 0 : G.step);
    G.tiles.forEach(function (t) { if (t.where === 'board') html += tileHtml(t, E.isFree(G, t.id), lay); });
    board.innerHTML = html;
    fitText(board.querySelectorAll('.tile-top, .tile-bottom'));
  }

  /* Shrink any text that would overflow its box, so long formulas are never cut off. */
  /* Long formulas may wrap onto a second line before a carbon group (CH₃CH₂CO | CH₂CH₃) instead of shrinking */
  function breakable(html) {
    if (html.indexOf('<svg') >= 0) return html;   // drawn groups (benzene ring, anhydride) stay as they are
    // break before a C (not inside tags), unless it follows a space, "(", "–" or "="
    return html.replace(/(<[^>]*>)|C/g, function (m, tag, at, str) {
      if (tag) return tag;
      var prev = at > 0 ? str.charAt(at - 1) : '';
      return prev && !/[\s(–=]/.test(prev) ? '<wbr>C' : 'C';
    });
  }
  /* Tray: lower the size in small steps so long formulas keep the largest size that fits on two lines */
  function fitStep(nodes, minPx) {
    nodes.forEach(function (n) {
      var fs = parseFloat(getComputedStyle(n).fontSize);
      while (fs > minPx && (n.scrollWidth > n.clientWidth + 0.5 || n.scrollHeight > n.clientHeight + 1)) { fs -= 0.5; n.style.fontSize = fs + 'px'; }
    });
  }
  function fitText(nodes, minPx) {
    for (var pass = 0; pass < 4; pass++) {
      var jobs = [];
      nodes.forEach(function (n) { if (n.scrollWidth > n.clientWidth + 0.5 || n.scrollHeight > n.clientHeight + 1) jobs.push([n, n.clientWidth / n.scrollWidth, n.clientHeight / n.scrollHeight]); });
      if (!jobs.length) return;
      jobs.forEach(function (j) {
        var cur = parseFloat(getComputedStyle(j[0]).fontSize);
        j[0].style.fontSize = Math.max(minPx || 6.5, cur * Math.min(j[1], j[2], 1) * 0.94).toFixed(1) + 'px';
      });
    }
  }

  function renderTray() {
    var list = ui.pendingTray || G.tray, tray = $('#tray'), html = '';
    var before = ui.trayShown || [];   // only a card that has just arrived plays the drop-in animation; the others stay still
    for (var i = 0; i < G.traySize; i++) {
      var id = list[i];
      html += '<div class="slot"><span class="num">' + (i + 1) + '</span>';
      if (id != null) {
        var c = G.tiles[id].card;
        var cls = 'tcard t-' + c.type + (ui.pendingIds && ui.pendingIds.indexOf(id) >= 0 ? ' matching' : '') + (ui.armed === id ? ' armed' : '') + (before.indexOf(id) < 0 ? ' new' : '');
        html += '<div class="' + cls + '" data-id="' + id + '"><div class="tc-lbl">' + SHORT_LABEL[c.type] + '</div><div class="tc-txt"><span class="tw">' + breakable(D.fmt(c.text)) + '</span></div></div>';
      }
      html += '</div>';
    }
    html += '<div class="tray-count"><b id="hud-tray">' + G.tray.length + '/' + G.traySize + '</b><small>IN TRAY</small></div>';
    tray.innerHTML = html;
    ui.trayShown = list.filter(function (x) { return x != null; });
    fitStep(tray.querySelectorAll('.tc-txt'), 11);
    tray.classList.toggle('danger', G.tray.length >= G.traySize - 2 && G.status === 'playing');
  }

  function bump(sel) { var e = $(sel); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }

  /* ---------- Fly animation from one rect to another ---------- */
  function fly(fromRect, toEl, type, text) {
    if (!fromRect || !toEl) return;
    var to = toEl.getBoundingClientRect();
    // drawn at the tray slot's size, then moved/scaled from the tile's spot with a transform (no re-layout while it flies)
    var f = el('<div class="tcard t-' + type + ' fly"><div class="tc-lbl">' + SHORT_LABEL[type] + '</div><div class="tc-txt"><span class="tw">' + breakable(D.fmt(text)) + '</span></div></div>');
    f.style.left = to.left + 'px'; f.style.top = to.top + 'px'; f.style.width = to.width + 'px'; f.style.height = to.height + 'px';
    var sx = fromRect.width / Math.max(1, to.width), sy = fromRect.height / Math.max(1, to.height);
    f.style.transform = 'translate(' + (fromRect.left - to.left) + 'px,' + (fromRect.top - to.top) + 'px) scale(' + sx + ',' + sy + ')';
    document.body.appendChild(f);
    fitStep(f.querySelectorAll('.tc-txt'), 11);
    toEl.style.visibility = 'hidden';
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { f.style.transform = 'none'; });
    });
    setTimeout(function () { f.remove(); toEl.style.visibility = ''; }, 270);
  }
  function floatScore(text, anchor, good) {
    var r = anchor.getBoundingClientRect();
    var f = el('<div class="float-score' + (good ? ' good' : '') + '">' + text + '</div>');
    f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = (r.top - 10) + 'px';
    document.body.appendChild(f); setTimeout(function () { f.remove(); }, 1000);
  }

  function flushPending() {
    if (!ui.pendingTray) return;
    clearTimeout(ui.pendingTimer); ui.pendingTray = null; ui.pendingIds = null; renderTray();
  }

  /* ---------- Picking a board card ---------- */
  $('#board').addEventListener('click', function (e) {
    var tEl = e.target.closest('.tile'); if (!tEl || !G || G.status !== 'playing') return;
    var id = +tEl.getAttribute('data-id');
    if (!E.isFree(G, id)) {
      sfx.bad(); tEl.classList.remove('shake'); void tEl.offsetWidth; tEl.classList.add('shake');
      if (Date.now() - ui.lastCoverToast > 2500) { toast('🔒 Covered – clear the cards on top first'); ui.lastCoverToast = Date.now(); }
      return;
    }
    if (ui.tut && ui.tut.wait) { sfx.bad(); toast(ui.tut.only != null ? 'Tap the highlighted card' : 'Read the tip first, then press the button'); return; }
    if (ui.tut && ui.tut.only != null && id !== ui.tut.only) { sfx.bad(); toast('Tap the highlighted card'); return; }
    flushPending();
    if (G.tiles[id].card.type === 'q') { openQuestion(id); return; }
    var rect = tEl.getBoundingClientRect();
    var trayBefore = G.tray.slice();
    var res = E.pickTile(G, id);
    if (!res.ok) return;
    disarm(); clearHint();
    if (res.status === 'lost' && G.lossReason === 'tray' && ui.pw && ui.pw.shield && LB.owned(bank(), 'shield') > 0) {
      var saved = E.rescueTray(G);   // Safety Shield: the last card goes back instead of game over
      if (saved.ok) {
        ui.pw.shield = false; bank().used.shield = (bank().used.shield || 0) + 1; save();
        sfx.undo(); render(); renderPowerBar();
        var back = $('#board .tile[data-id="' + saved.id + '"]'); if (back) back.classList.add('returning');
        toast('Safety Shield! Your tray was full, so the last card went back to the board', 2800);
        return;
      }
    }
    if (res.matched && ui.pw && ui.pw.catalyst > 0) { G.score += res.gained; res.gained *= 2; res.bonus = (res.bonus || 0) + 1; ui.boosted = true; }
    sfx.pick();
    if (res.matched) {
      ui.pendingTray = trayBefore.concat([id]);
      ui.pendingIds = res.matched.ids;
    }
    renderHud(); renderBoard(); renderTray();
    var target = $('#tray .tcard[data-id="' + id + '"]');
    if (target) target.classList.remove('new');   // it arrives by flying, so no extra drop-in
    fly(rect, target, G.tiles[id].card.type, G.tiles[id].card.text);
    if (res.matched) {
      setTimeout(sfx.match, 180);
      bump('#hud-score'); bump('#hud-sets');
      var boosted = ui.pw && ui.pw.catalyst > 0;
      setTimeout(function () { floatScore('+' + res.gained + (boosted ? ' ×2 catalyst!' : res.bonus ? ' combo!' : ''), $('#tray'), true); }, 150);
      collectSpecimen(res.matched.series);
      matchPop(res.matched.series); setFan(res.matched); renderMatchList(res.matched.series);
      if (G.mode === 'battle') battleProgress();
      ui.pendingTimer = setTimeout(function () { ui.pendingTray = null; ui.pendingIds = null; renderTray(); }, 480);
    }
    if (ui.tut) tutAfterPick(id, res);
    if (G.status !== 'playing') { stopTimer(); setTimeout(roundOver, res.matched ? 700 : 450); }
  });

  /* Round finished: a cleared board still has to beat the boss (Medium and up) */
  function needsBoss() { return G.status === 'won' && (ui.dailyType ? (ui.dailyType.boss || !!BOSS_MODES[G.mode]) : !!BOSS_MODES[G.mode]); }
  function roundOver() {
    if (ui.tut) { tutEnd(G.status === 'won'); return; }
    if (G.mode === 'battle' && BOT) { botEnd(G.status === 'won', G.status === 'won' ? 'You cleared the board before ' + BOT.name + '!' : 'Your tray filled up.'); return; }
    if (G.mode === 'battle') { battleFinish({ time: Math.round(elapsed()), lost: G.status !== 'won' }); return; }
    if (needsBoss()) openBoss(); else showResult();
  }

  /* ---------- ? question blocks ---------- */
  function openQuestion(id) {
    var q = Q.question(Math.random, ui.qRecent);
    ui.qRecent.push(q.key); if (ui.qRecent.length > 25) ui.qRecent.shift();
    ui.qOpen = true; sfx.hint();
    var deadline = Date.now() + E.Q_TIME_LIMIT_MS, done = false;
    var vis = '';
    if (q.mol) vis = '<div class="mol-box">' + MV.svg(q.mol, { expanded: q.expanded, width: 300, height: q.expanded ? 190 : 150, maxBond: q.expanded ? 40 : 44 }) + '<small>' + q.molNote + '</small></div>';
    else if (q.cond) vis = '<div class="cond-box">' + D.fmt(q.cond) + '<small>Condensed structural formula</small></div>';
    var m = openModal('<div class="eyebrow">? block · wrong answers ' + G.qWrong + '/' + G.qMaxWrong + '</div>' +
      '<div class="qbar"><i id="q-bar"></i></div><div class="q-time" id="q-time">2:00</div>' +
      '<h2 class="q-text">' + D.fmt(q.q) + '</h2>' + vis +
      '<div class="q-opts">' + q.options.map(function (o, i) { return '<button class="q-opt" data-i="' + i + '">' + (q.fmtOptions || /_/.test(o) ? D.fmt(o) : o) + '</button>'; }).join('') + '</div>', []);
    m.classList.add('wide');
    function tick() {
      var left = deadline - Date.now();
      var bar = $('#q-bar'); if (!bar) return;
      bar.style.width = Math.max(0, left / E.Q_TIME_LIMIT_MS * 100) + '%';
      $('#q-time').textContent = Math.max(0, Math.ceil(left / 1000)) + ' s left';
      if (left <= 0 && !done) answer(-1);
    }
    clearInterval(ui.qTimer); ui.qTimer = setInterval(tick, 250); tick();
    m.querySelectorAll('.q-opt').forEach(function (b) { b.addEventListener('click', function () { answer(+b.getAttribute('data-i')); }); });
    function answer(i) {
      if (done || G.status !== 'playing') return; done = true; clearInterval(ui.qTimer);
      var right = i === q.answer;
      m.querySelectorAll('.q-opt').forEach(function (b, j) { b.disabled = true; if (j === q.answer) b.classList.add('right'); else if (j === i) b.classList.add('wrong'); });
      var r = E.answerQuestion(G, id, right);
      studyRec('q', q.series || null, right);
      if (right) {
        sfx.match();
        setTimeout(function () {
          ui.qOpen = false; closeModal(); render(); bump('#hud-score');
          toast('Correct! The ? block is cleared');
          if (G.status !== 'playing') { stopTimer(); setTimeout(roundOver, 400); }
        }, 700);
        return;
      }
      sfx.bad(); updateTime(); bump('#hud-time');
      var note = el('<p class="q-feedback">' + (i < 0 ? 'Time is up! ' : 'Not quite. ') + 'The right answer is highlighted. <b>+30 s</b> · wrong answers <b>' + G.qWrong + '/' + G.qMaxWrong + '</b>' +
        (G.status === 'lost' ? '<br>That was the 4th wrong answer – the round is over.' : '') + '</p>');
      $('.q-opts', m).after(note);
      if (q.why) {
        var w = q.why(i >= 0 ? q.options[i] : q.options[q.answer]);
        var box = el('<div class="q-why hidden">' + (i >= 0 && w.wrong ? '<p><b>Why your answer is wrong:</b> ' + D.fmt(w.wrong) + '</p>' : '') +
          '<p><b>Why "' + (q.fmtOptions ? D.fmt(q.options[q.answer]) : q.options[q.answer]) + '" is correct:</b> ' + D.fmt(w.right) + '</p></div>');
        var wb = el('<button class="btn small alt why-btn">' + ico('hint') + ' Explanation</button>');
        wb.addEventListener('click', function () { box.classList.toggle('hidden'); wb.classList.toggle('hidden'); });
        note.after(wb); wb.after(box); note = box;
      }
      var btn = el('<div class="btns"><button class="btn">' + (G.status === 'lost' ? 'See result' : 'Back to the board') + '</button></div>');
      note.after(btn);
      btn.querySelector('button').addEventListener('click', function () {
        ui.qOpen = false; closeModal(); render();
        if (G.status !== 'playing') { stopTimer(); showResult(); }
      });
    }
  }

  /* ---------- Boss answer: every functional group circled and explained ---------- */
  var MARK_COLORS = ['#d9480f', '#1c7ed6', '#2b8a3e', '#ae3ec9', '#e67700'];
  var GROUP_WHY = {
    alkene: 'a C=C double bond between two carbons', alkyne: 'a C≡C triple bond',
    alcohol: 'an –OH on a carbon that is not part of a C=O', carboxylic: '–COOH: a C=O and an –OH on the same carbon',
    ester: '–COO–: a C=O whose carbon is also joined to an O, which joins another carbon',
    haloalkane: 'a halogen (F, Cl, Br or I) bonded to a carbon', aldehyde: '–CHO: a C=O at the end of a chain, with an H on that carbon',
    ketone: 'a C=O with a carbon on both sides', ether: 'C–O–C: an O between two carbons, with no C=O next to it',
    acylchloride: '–COCl: a Cl on a C=O carbon', amide: '–CON–: a C=O carbon joined to a nitrogen',
    amine: 'a nitrogen joined to carbon(s), with no C=O next to it', nitrile: '–C≡N: a carbon triple-bonded to nitrogen' };
  function showBossAnswer(b, picked) {
    var marks = [], legend = '';
    b.groups.forEach(function (g, gi) {
      var col = MARK_COLORS[gi % MARK_COLORS.length], n = (b.marks[g] || []).length;
      (b.marks[g] || []).forEach(function (atoms) { marks.push({ atoms: atoms, color: col }); });
      legend += '<li><i style="background:' + col + '"></i><div><b>' + Q.SERIES[g].name + '</b>' + (n > 1 ? ' ×' + n : '') + ' – ' + D.fmt(GROUP_WHY[g]) + '.</div></li>';
    });
    var traps = [];
    var co = b.groups.filter(function (g) { return ['ester', 'amide', 'carboxylic', 'acylchloride'].indexOf(g) >= 0; });
    if (co.length) traps.push('The C=O inside ' + co.map(function (g) { return 'the ' + Q.SERIES[g].name.toLowerCase(); }).join(' and ') + ' belongs to that group – it does not count as a ketone.');
    if (b.groups.indexOf('ester') >= 0) traps.push('The single-bonded O of an ester is part of the ester, not an ether.');
    var sel = Object.keys(picked || {}).filter(function (g) { return picked[g]; });
    var wrongPicks = sel.filter(function (g) { return b.groups.indexOf(g) < 0; }), missed = b.groups.filter(function (g) { return sel.indexOf(g) < 0; });
    var yours = sel.length ? '<p class="boss-yours">' + (wrongPicks.length ? 'Not in this molecule: <b>' + wrongPicks.map(function (g) { return Q.SERIES[g].name; }).join(', ') + '</b>. ' : '') +
      (missed.length ? 'You missed: <b>' + missed.map(function (g) { return Q.SERIES[g].name; }).join(', ') + '</b>.' : '') + '</p>' : '';
    var big = b.mol.a.length > 16;
    var m = openModal('<div class="eyebrow">Boss answer</div><h2>' + b.name + '</h2><p class="boss-sub">It has <b>' + b.groups.length + ' functional groups</b>, circled below.</p>' +
      '<div class="mol-box boss-mol">' + MV.svg(b.mol, { width: 340, height: big ? 210 : 180, maxBond: big ? 28 : 42, marks: marks, title: b.name + ' with functional groups circled' }) + '</div>' +
      '<ul class="boss-legend">' + legend + '</ul>' + yours +
      (traps.length ? '<div class="q-why"><p><b>Watch out:</b> ' + traps.join(' ') + '</p></div>' : ''), [
      { label: 'See result', onClick: showResult }
    ]);
    m.classList.add('wide');
  }

  /* ---------- Boss intro: the screen dims, a BOSS banner slams in with a short shake, then the boss question opens.
     About 1.5 s; tap to skip. The boss timer only starts when the question appears. ---------- */
  function bossIntro(label, done) {
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { done(); return; }
    var wrap = el('<div class="boss-intro" role="presentation"><div class="bi-band"><div class="bi-word">BOSS</div>' +
      '<div class="bi-sub">' + label + ' · Name its functional groups</div></div></div>');
    document.body.appendChild(wrap);
    var game = $('#screen-game'), ended = false, timers = [];
    timers.push(setTimeout(function () { if (game) { game.classList.remove('boss-quake'); void game.offsetWidth; game.classList.add('boss-quake'); } }, 430));
    timers.push(setTimeout(function () { wrap.classList.add('out'); }, 1250));
    timers.push(setTimeout(finish, 1550));
    function finish() {
      if (ended) return; ended = true;
      timers.forEach(clearTimeout); wrap.remove(); if (game) game.classList.remove('boss-quake');
      done();
    }
    wrap.addEventListener('click', finish);
  }

  /* ---------- Boss: name every functional group in a real molecule ---------- */
  function openBoss() { mus.boss = true; musicUpdate(); bossIntro(G.cfg.label, openBossNow); }   // boss music starts with the intro
  function openBossNow() {
    var tier = ui.dailyType && !BOSS_MODES[G.mode] ? 'medium' : BOSS_MODES[G.mode];
    var key = BOSS_MODES[G.mode] ? G.mode : 'medium';
    var s = load(), b = Q.boss(tier, Math.random, s.recentBoss);
    s.recentBoss.push(b.name); if (s.recentBoss.length > 5) s.recentBoss.shift(); save();
    var base = BOSS_BASE[key], t0 = Date.now(), wrongs = 0, picked = {}, finished = false, MAX_TRIES = 5;
    function bonusNow() {
      var sec = (Date.now() - t0) / 1000, f = sec <= BOSS_FULL_S[key] ? 1 : Math.max(0.25, 1 - 0.75 * (sec - BOSS_FULL_S[key]) / (BOSS_LOW_S[key] - BOSS_FULL_S[key]));
      return Math.max(0, Math.round(base * f - wrongs * base * 0.2));
    }
    sfx.win(); $('#toast').classList.remove('show');
    var big = b.mol.a.length > 16;
    var need = b.groups.length;
    var m = openModal('<div class="eyebrow">Boss · ' + G.cfg.label + '</div><h2>Name its ' + need + ' functional group' + (need > 1 ? 's' : '') + '</h2>' +
      '<p class="boss-sub">This molecule (' + D.fmt(b.formula.replace(/(\d+)/g, '_{$1}')) + ') has <b>' + need + ' functional group' + (need > 1 ? 's' : '') + '</b>. Tick ' + (need > 1 ? 'all ' + need : 'it') + ', then Submit. You have 5 tries.</p>' +
      '<div class="mol-box boss-mol">' + MV.svg(b.mol, { width: 340, height: big ? 196 : 170, maxBond: big ? 28 : 42, title: 'Boss molecule' }) + '</div>' +
      '<div class="boss-stat"><span id="boss-time">0:00</span><span>Ticked <b id="boss-picked">0/' + need + '</b></span><span>Tries left <b id="boss-tries">' + MAX_TRIES + '/' + MAX_TRIES + '</b></span><span>Bonus <b id="boss-bonus">+' + base + '</b></span></div>' +
      '<div class="chips" id="boss-chips">' + Q.BOSS_GROUPS.map(function (g) {
        var sr = Q.SERIES[g]; return '<button class="chip" data-g="' + g + '"><b>' + (FG_CHIP_NAME[g] || sr.name) + '</b><small>' + D.fmt(sr.fg) + '</small></button>'; }).join('') + '</div>' +
      '<p class="q-feedback hidden" id="boss-msg"></p>', [
      { label: 'Submit', keepOpen: true, onClick: submit },
      { label: 'Give up (round lost)', cls: 'alt', keepOpen: true, onClick: giveUp }
    ]);
    m.classList.add('wide');
    var tmr = setInterval(function () {
      if (!$('#boss-time')) { clearInterval(tmr); return; }
      $('#boss-time').textContent = fmtTime(Date.now() - t0).replace(/\.\d$/, '');
      $('#boss-bonus').textContent = '+' + bonusNow();
    }, 250);
    $('#boss-chips', m).addEventListener('click', function (e) {
      var c = e.target.closest('.chip'); if (!c || finished) return;
      var g = c.getAttribute('data-g'); picked[g] = !picked[g];
      c.classList.toggle('on', picked[g]); c.classList.remove('bad'); sfx.pick();
      var nOn = Object.keys(picked).filter(function (k) { return picked[k]; }).length, pk = $('#boss-picked', m);
      pk.textContent = nOn + '/' + need; pk.classList.toggle('full', nOn === need); pk.classList.toggle('over', nOn > need);
    });
    function submit() {
      if (finished) return;
      var sel = Object.keys(picked).filter(function (g) { return picked[g]; });
      var wrong = sel.filter(function (g) { return b.groups.indexOf(g) < 0; }), missing = b.groups.filter(function (g) { return sel.indexOf(g) < 0; });
      var msg = $('#boss-msg');
      it.groups = it.groups.filter(function (g) { return g !== 'alkane'; });   // alkane is not a functional group
    if (!sel.length && it.groups.length) { toast('Tick at least one functional group'); return; }
      if (!wrong.length && !missing.length) { win(); return; }
      wrongs++; sfx.bad();
      $('#boss-tries').textContent = (MAX_TRIES - wrongs) + '/' + MAX_TRIES;
      if (wrongs >= MAX_TRIES) {   // 5 wrong tries: the match is lost and the answer is shown
        finished = true; clearInterval(tmr);
        G.status = 'lost'; G.lossReason = 'boss';
        ui.boss = { name: b.name, groups: b.groups };
        sfx.lose(); showBossAnswer(b, picked); return;
      }
      wrong.forEach(function (g) { $('.chip[data-g="' + g + '"]', m).classList.add('bad'); });
      msg.classList.remove('hidden');
      msg.innerHTML = (wrong.length ? '<b>' + wrong.length + '</b> ticked group' + (wrong.length > 1 ? 's are' : ' is') + ' not in the molecule (red). ' : '') +
        (missing.length ? '<b>' + missing.length + '</b> group' + (missing.length > 1 ? 's are' : ' is') + ' still missing. ' : '') + 'Try again (−20% bonus). ' + (MAX_TRIES - wrongs) + ' tr' + (MAX_TRIES - wrongs === 1 ? 'y' : 'ies') + ' left.';
      var mb = $('.boss-mol', m); mb.classList.remove('shake'); void mb.offsetWidth; mb.classList.add('shake');
    }
    function win() {
      finished = true; clearInterval(tmr);
      var bonus = bonusNow(), sec = Math.round((Date.now() - t0) / 1000);
      G.score += bonus; ui.boss = { name: b.name, bonus: bonus, sec: sec, wrongs: wrongs };
      sfx.match();
      m.querySelectorAll('.chip').forEach(function (c) { if (b.groups.indexOf(c.getAttribute('data-g')) >= 0) c.classList.add('right'); c.disabled = true; });
      var msg = $('#boss-msg'); msg.classList.remove('hidden'); msg.classList.add('good');
      msg.innerHTML = 'Boss beaten! This is <b>' + b.name + '</b>. +' + bonus + ' bonus points (' + sec + ' s' + (wrongs ? ', ' + wrongs + ' wrong tr' + (wrongs > 1 ? 'ies' : 'y') : '') + ').';
      var box = $('.btns', m); box.innerHTML = '';
      var c = el('<button class="btn">Continue</button>'); c.addEventListener('click', function () { closeModal(); showResult(); }); box.appendChild(c);
    }
    function giveUp() {
      openConfirm();
      function openConfirm() {
        finished = true; clearInterval(tmr);
        G.status = 'lost'; G.lossReason = 'boss';
        ui.boss = { name: b.name, gaveUp: true, groups: b.groups };
        sfx.lose(); showBossAnswer(b, picked);
      }
    }
  }

  /* Specimen shelf: count each series cleared (first time = newly collected) */
  function collectSpecimen(seriesId) {
    var s = load(); if (!SERIES_BY_ID[seriesId]) return;
    s.mastery[seriesId] = (s.mastery[seriesId] || 0) + 1; save();
    var n = s.mastery[seriesId];
    if (PL.stage(n) !== PL.stage(n - 1)) ui.newSpecimens.push(PL.stage(n) >= 4 ? 'the ' + PL.ANIMALS[seriesId].name + ' is free!' : SERIES_BY_ID[seriesId].name + ' glass cracked');
    if (G.status !== 'playing') return;
    var st = PL.stage(n), nm = SERIES_BY_ID[seriesId].name;
    if (PL.stage(n - 1) !== st) setTimeout(function () { toast(st >= 4 ? 'The ' + nm + ' glass shattered – the ' + PL.ANIMALS[seriesId].name + ' plushie is free!' : 'Crack! The ' + nm + ' glass is breaking…', 2200); }, 300);
  }

  /* ---------- Undo (unlimited, +20 s and −10 points each) ---------- */
  function disarm() { ui.armed = null; clearTimeout(ui.armTimer); }
  $('#tray').addEventListener('click', function (e) {
    var c = e.target.closest('.tcard'); if (!c || !G || G.status !== 'playing') return;
    var id = +c.getAttribute('data-id');
    if (ui.pendingIds && ui.pendingIds.indexOf(id) >= 0) return;
    if (G.tray.indexOf(id) < 0) return;
    if (G.cfg.undos >= 0 && G.undosLeft <= 0) { sfx.bad(); toast('No undos left this round'); return; }
    if (ui.armed === id) { doUndo(id); return; }
    flushPending();
    ui.armed = id; renderTray();
    clearTimeout(ui.armTimer);
    ui.armTimer = setTimeout(function () { ui.armed = null; renderTray(); }, 3000);
  });
  $('#btn-undo').addEventListener('click', function () {
    if (!G || !G.tray.length) return;
    flushPending();
    doUndo(G.tray[G.tray.length - 1]);
  });
  function doUndo(id) {
    var from = $('#tray .tcard[data-id="' + id + '"]'), rect = from ? from.getBoundingClientRect() : null;
    var res = E.undoTile(G, id);
    if (!res.ok) { sfx.bad(); toast(res.reason === 'noUndos' ? 'No undos left this round' : 'Cannot undo that card'); return; }
    disarm(); clearHint(); sfx.undo();
    render();
    var back = $('#board .tile[data-id="' + id + '"]');
    if (back) {
      back.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      fly(rect, back, G.tiles[id].card.type, G.tiles[id].card.text);
      back.classList.add('returning');
    }
    updateTime(); bump('#hud-time');
    floatScore('+20s  −' + res.scoreLost, $('#hud-time'));
    toast('Card returned · +20 s time' + (res.scoreLost ? ' · −' + res.scoreLost + ' points' : ''));
  }

  /* ---------- Hint & shuffle ---------- */
  function clearHint() { ui.hintId = null; clearTimeout(ui.hintTimer); document.querySelectorAll('#board .tile.hinted, #board .tile.hint-target').forEach(function (h) { h.classList.remove('hinted', 'hint-target'); }); }
  $('#btn-hint').addEventListener('click', function () {
    if (!G || G.status !== 'playing') return;
    clearHint();
    var id = E.useHint(G);
    if (id == null) { toast('No hint available'); return; }
    sfx.hint(); ui.hintId = id; renderHud();
    var t = $('#board .tile[data-id="' + id + '"]');
    if (t) { t.classList.add('hinted'); t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    var info = G.hintInfo || {};
    if (info.kind === 'take') toast(info.completes ? 'This card completes a set in your tray!' : 'This card goes with cards in your tray.', 2600);
    else if (info.kind === 'dig') {
      var tg = $('#board .tile[data-id="' + info.target + '"]'); if (tg) tg.classList.add('hint-target');
      toast('The card you need is under this one – clear it first.', 3000);
    }
    ui.hintTimer = setTimeout(clearHint, info.kind === 'dig' ? 4500 : 3500);
  });
  $('#btn-shuffle').addEventListener('click', function () {
    if (!G || G.status !== 'playing' || G.shufflesLeft <= 0) return;
    openModal(bigIcon('shuffle') + '<h2>Shuffle the board?</h2><p>The cards still on the board are re-dealt into the same positions. ' +
      'Your tray stays as it is. You have 1 shuffle per round.</p>', [
      { label: 'Shuffle', onClick: function () {
        flushPending(); disarm(); clearHint();
        var r = E.shuffleBoard(G);
        if (!r.ok) { toast('Nothing to shuffle'); return; }
        var b = $('#board'); b.classList.remove('shuffling'); void b.offsetWidth; b.classList.add('shuffling'); setTimeout(function () { b.classList.remove('shuffling'); }, 520);
        setTimeout(function () { render(); }, 200);
        toast(r.guaranteed ? 'Board shuffled – still solvable!' : 'Board shuffled');
        startTimer();
      } },
      { label: 'Cancel', cls: 'alt', onClick: startTimer }
    ]);
    stopTimer();
  });

  /* ---------- Pause ---------- */
  $('#btn-pause').addEventListener('click', function () {
    if (!G) return;
    if (G.mode === 'battle' && BOT) {
      openModal(bigIcon('swords', true) + '<h2>Leave the bot battle?</h2><p>The clock keeps running. Leaving counts as a loss.</p>', [
        { label: 'Keep playing' },
        { label: 'Leave (lose)', cls: 'alt', onClick: function () { if (G.status === 'playing') { G.status = 'lost'; botEnd(false, 'You left the battle.'); } } }]);
      return;
    }
    if (G.mode === 'battle') {
      openModal(bigIcon('swords', true) + '<h2>Leave the battle?</h2><p>The clock keeps running – your opponent is still playing. Leaving counts as a loss.</p>', [
        { label: 'Keep playing' },
        { label: 'Leave (lose)', cls: 'alt', onClick: function () { if (G.status === 'playing') { G.status = 'lost'; battleFinish({ time: Math.round(elapsed()), lost: true, quit: true }); } } }]);
      return;
    }
    stopTimer();
    var canSave = G.mode !== 'practice' && G.status === 'playing';
    openModal(bigIcon('pause') + '<h2>Paused</h2><p>' + G.cfg.label + ' · ' + fmtTime(elapsed()) + '</p>' +
      (canSave ? '<p class="small-note">Need to stop? <b>Save progress</b> and continue this board next time you open the game.</p>' : ''), [
      { label: 'Resume', onClick: startTimer },
      canSave ? { label: 'Save progress', cls: 'alt', onClick: saveProgress } : null,
      { label: 'Restart round', cls: 'alt', onClick: function () { var o = {}; Object.keys(ui.opts).forEach(function (k) { o[k] = ui.opts[k]; }); o.seed = G.seed; o.shape = G.shape; startGame(G.mode, o); } },
      { label: ui.daily ? 'Normal round' : 'New board', cls: 'alt', onClick: function () { startGame(ui.daily ? (isUnlocked(load().lastMode) ? load().lastMode : 'beginner') : G.mode, ui.daily ? {} : ui.lastOpts); } },
      { label: 'Home', cls: 'alt', onClick: function () { show('home'); } }
    ]);
  });

  /* ---------- Save progress / continue later ----------
     One saved game per mode (plus one for Today's Experiment). Kept on this device only. */
  function savedGame(key) {
    var sv = (load().saved || {})[key];
    if (sv && key === 'daily' && sv.day !== dayKey()) { delete load().saved[key]; save(); return null; }   // yesterday's experiment is over
    return sv || null;
  }
  function savedList() { return Object.keys(load().saved || {}).filter(function (k) { return savedGame(k); }); }
  function savedLabel(key) {
    var sv = savedGame(key), g = sv.G;
    return (key === 'daily' ? "Today's Experiment" : g.cfg.label + ' round') + ' · ' + g.setsCleared + '/' + g.totalSets + ' sets · ' + fmtTime(sv.elapsed + (g.timePenaltyMs || 0));
  }
  function ago(ts) {
    var m = Math.round((Date.now() - ts) / 60000);
    return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' day' + (m >= 2880 ? 's' : '') + ' ago';
  }
  function saveProgress() {
    if (!G || G.status !== 'playing') return;
    flushPending(); stopTimer();
    var o = {}; Object.keys(ui.opts || {}).forEach(function (k) { if (k !== 'dailyType' && k !== 'skipSaved' && k !== 'resume') o[k] = ui.opts[k]; });
    if (ui.dailyType) o.dailyTypeName = ui.dailyType.name;
    var st = load(); st.saved = st.saved || {};
    var key = ui.daily ? 'daily' : G.mode;
    st.saved[key] = { G: JSON.parse(JSON.stringify(G)), elapsed: ui.elapsed, opts: o, day: dayKey(), at: Date.now(), newSpecimens: ui.newSpecimens || [],
      pw: ui.pw ? { freeze: ui.pw.freeze, catalyst: ui.pw.catalyst, shield: ui.pw.shield } : null };
    save();
    show('home');
    toast('Progress saved! Continue this ' + (key === 'daily' ? "experiment" : G.cfg.label + ' board') + ' any time.', 2600);
  }
  function resumeSaved(key) {
    var sv = savedGame(key); if (!sv) return;
    delete load().saved[key]; save();
    startGame(sv.G.mode, { resume: sv });
  }
  function startDaily() { var d = dailyInfo(); d.opts.skipSaved = true; startGame(d.opts.mode, d.opts); }
  function dropSaved(key) { if (load().saved) { delete load().saved[key]; save(); } }
  /* asked when starting a mode that has a saved game */
  function offerSaved(key, startNew) {
    var sv = savedGame(key);
    openModal(bigIcon('play') + '<h2>Continue your saved game?</h2><p>You saved a <b>' + savedLabel(key) + '</b> ' + ago(sv.at) + '.</p>', [
      { label: 'Continue saved game', onClick: function () { resumeSaved(key); } },
      { label: 'Start a new game', cls: 'alt', onClick: function () { dropSaved(key); startNew(); } },
      { label: 'Cancel', cls: 'alt' }]);
  }
  /* asked when the game is opened and there are saved games */
  function offerSavedOnOpen() {
    var keys = savedList();
    if (!keys.length || current !== 'home' || modalOpen()) return;
    if (keys.length === 1) {
      var k = keys[0], mode = savedGame(k).G.mode;
      openModal(bigIcon('play') + '<h2>Welcome back!</h2><p>You have a saved <b>' + savedLabel(k) + '</b> from ' + ago(savedGame(k).at) + '.</p>', [
        { label: 'Continue saved game', onClick: function () { resumeSaved(k); } },
        { label: 'Start a new game', cls: 'alt', onClick: function () { dropSaved(k); if (k === 'daily') startDaily(); else startGame(mode, { skipSaved: true }); } },
        { label: 'Not now', cls: 'alt' }]);
      return;
    }
    openModal(bigIcon('play') + '<h2>Welcome back!</h2><p>You have saved games. Continue one, or start that mode again from the beginning.</p><div class="saved-list">' +
      keys.map(function (k) { return '<div class="saved-row"><div><b>' + savedLabel(k) + '</b><small>Saved ' + ago(savedGame(k).at) + '</small></div>' +
        '<button class="btn" data-saved-go="' + k + '">Continue</button><button class="btn alt" data-saved-new="' + k + '">New</button></div>'; }).join('') + '</div>',
      [{ label: 'Not now', cls: 'alt' }]);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-saved-go]'), b = e.target.closest('[data-saved-new]');
    if (a) resumeSaved(a.getAttribute('data-saved-go'));
    else if (b) { var k = b.getAttribute('data-saved-new'), m = savedGame(k).G.mode; dropSaved(k); if (k === 'daily') startDaily(); else startGame(m, { skipSaved: true }); }
  });

  /* ---------- Result ---------- */
  function showResult() {
    clearInterval(ui.qTimer); ui.qOpen = false; endPowers();
    var won = G.status === 'won', time = elapsed(), mode = G.mode, s = load();
    if (G.timeLimitMs) time = Math.min(time, G.timeLimitMs);
    var extra = '', before = rankInfo(s.xp), xp = 0;
    if (won && ui.daily && s.daily.done !== dayKey()) {
      G.score += DAILY_BONUS; s.daily.done = dayKey();
      extra += '<div class="badge-new">Daily mission done · +' + DAILY_BONUS + ' bonus</div>';
    }
    xp = G.setsCleared * 10 + (won ? WIN_XP[mode] : 0) + (won && ui.daily ? 25 : 0) + G.qRight * 5 + (ui.boss && ui.boss.bonus != null ? 20 : 0);
    if (ui.boss && ui.boss.bonus != null) extra = '<div class="badge-new">Boss beaten: ' + ui.boss.name + ' · +' + ui.boss.bonus + '</div>' + extra;
    if (mode === 'beginner') xp = 0;   // PROTOTYPE: Beginner rounds give no XP, so the lab role (rank) does not rise from Beginner
    s.xp += xp;
    var newLevel = null;
    if (mode !== 'practice') {
      var hadStreak = streakNow(); bumpStreak();
      if (streakNow() > hadStreak) extra += '<div class="badge-new">Streak: ' + streakNow() + ' day' + (streakNow() === 1 ? '' : 's') + '</div>';
      s.history.push({ mode: mode, won: won, time: Math.round(time), score: G.score, date: Date.now(), daily: ui.daily || undefined });
      if (STUDY) setTimeout(function () { STUDY.roundDone(); }, 0);
      if (s.wins[mode] == null) s.wins[mode] = 0;
      if (s.history.length > 50) s.history = s.history.slice(-50);
      if (won) {
        var wasEasy = isUnlocked('easy'), wasMed = isUnlocked('medium'), wasHard = isUnlocked('hard'), wasExt = isUnlocked('extreme');
        var wasOpen = MODE_ORDER.map(isUnlocked);
        s.wins[mode]++;
        if (!ui.daily && MODE_ORDER.indexOf(mode) >= 0) queueRank(mode, G.score, time, G.picks || 0, G.setsCleared * G.types.length);
        var b = s.best[mode] || {};
        var newTime = !ui.daily && (b.time == null || time < b.time), newScore = !ui.daily && (b.score == null || G.score > b.score);
        if (newTime) b.time = Math.round(time);
        if (newScore) b.score = G.score;
        s.best[mode] = b;
        if (newTime) extra += '<div class="badge-new">New best time!</div> ';
        if (newScore && !newTime) extra += '<div class="badge-new">New best score!</div>';
        if (!wasEasy && isUnlocked('easy')) { extra += '<div class="badge-unlock">Easy mode unlocked!</div>'; s.lastMode = 'easy'; }
        if (mode === 'beginner' && !isUnlocked('easy')) extra += '<p>Beginner wins: ' + s.wins.beginner + '/' + E.UNLOCK_WINS + ' to unlock Easy</p>';
        if (!wasMed && isUnlocked('medium')) { extra += '<div class="badge-unlock">Medium mode unlocked!</div>'; s.lastMode = 'medium'; }
        if (!wasHard && isUnlocked('hard')) { extra += '<div class="badge-unlock">Hard mode unlocked!</div>'; s.lastMode = 'hard'; }
        if (mode === 'easy' && !isUnlocked('medium')) extra += '<p>Easy wins: ' + s.wins.easy + '/' + E.UNLOCK_WINS + ' to unlock Medium</p>';
        if (mode === 'medium' && !isUnlocked('hard')) extra += '<p>Medium wins: ' + s.wins.medium + '/' + E.UNLOCK_WINS + ' to unlock Hard</p>';
        if (mode === 'hard' && !isUnlocked('extreme')) extra += '<p>Hard wins: ' + s.wins.hard + '/' + E.UNLOCK_WINS + ' to unlock Extreme</p>';
        if (!wasExt && isUnlocked('extreme')) { extra += '<div class="badge-unlock">Extreme mode unlocked!</div>'; s.lastMode = 'extreme'; }
        MODE_ORDER.forEach(function (m, k) { if (!wasOpen[k] && isUnlocked(m)) newLevel = m; });   // PROTOTYPE: offer the level that just opened
      }
    }
    if (ui.newSpecimens.length) extra += '<div class="badge-unlock">Plushie shelf: ' + ui.newSpecimens.join(', ') + '</div>';
    var coinsWon = earnCoins(G.score, mode);
    extra = (mode === 'beginner' ? '<div class="coin-earned">No coins in Beginner <small>– win Easy rounds and up to earn coins for your lab</small></div>'
      : '<div class="coin-earned">' + coinHtml('+' + coinsWon) + ' coins for your lab <small>(5% of ' + G.score + ' points)</small></div>') + extra;
    var after = rankInfo(s.xp);
    if (after.level > before.level) extra += '<div class="badge-unlock">Promoted to ' + after.name + '!</div>';
    if (!s.labOpen && after.level >= LAB_LEVEL) { s.labOpen = true; s.labTutPending = true; extra += '<div class="badge-unlock lab-open">' + ICON.home + ' Your lab is open! Spend your coins on it.</div>'; }
    save();
    var grid = '<div class="result-grid"><div><small>Time</small><b>' + fmtTime(time) + '</b></div><div><small>Score</small><b>' + G.score + '</b></div>' +
      '<div><small>Sets</small><b>' + G.setsCleared + '/' + G.totalSets + '</b></div><div><small>XP earned</small><b>+' + xp + '</b></div>' +
      '<div><small>Undos used</small><b>' + G.undosUsed + (G.undosUsed ? ' (+' + G.undosUsed * 20 + 's)' : '') + '</b></div>' +
      (G.qTotal ? '<div><small>? answered</small><b>' + G.qRight + ' right · ' + G.qWrong + ' wrong</b></div>' : '<div><small>Hints used</small><b>' + G.hintsUsed + '/' + G.cfg.hints + '</b></div>') + '</div>';
    if (won) {
      sfx.win();
      openModal(bigIcon('trophy') + '<h2>Board cleared!</h2>' + grid + extra, (newLevel ? [
        { label: 'Next level: ' + E.MODES[newLevel].label + ' ▶', onClick: function () { var s2 = load(); s2.lastMode = newLevel; save(); startGame(newLevel); } },
        { label: ui.daily ? 'Play a normal round' : 'Another ' + E.MODES[mode].label + ' round', cls: 'alt', onClick: function () { startGame(ui.daily ? 'beginner' : mode); } }
      ] : [
        { label: mode === 'practice' ? 'Play Beginner' : ui.daily ? 'Play a normal round' : 'Next round', onClick: function () { startGame(mode === 'practice' ? 'beginner' : ui.daily ? (isUnlocked(load().lastMode) ? load().lastMode : 'beginner') : mode); } },
      ]).concat([{ label: 'Home', cls: 'alt', onClick: function () { show('home'); } }]));
    } else {
      sfx.lose();
      var why = { tray: ['Tray full!', G.traySize + ' cards in the tray without a complete set.'], questions: ['Too many wrong answers', '4 wrong answers on ? blocks end the round.'],
        time: ['Time\'s up!', 'The countdown ran out before the board was cleared.'],
        boss: ['Boss not beaten', ui.boss ? 'It was <b>' + ui.boss.name + '</b>. Its groups: ' + (ui.boss.groups || []).map(function (g) { return Q.SERIES[g].name; }).join(', ') + '.' : ''] }[G.lossReason || 'tray'];
      openModal(bigIcon('tray', true) + '<h2>' + why[0] + '</h2><p>' + why[1] + '</p>' + grid + extra, [
        { label: 'Retry same board', onClick: function () { var o = {}; Object.keys(ui.opts).forEach(function (k) { o[k] = ui.opts[k]; }); o.seed = G.seed; o.shape = G.shape; startGame(mode, o); } },
        { label: ui.daily ? 'Normal round' : 'New board', cls: 'alt', onClick: function () { startGame(ui.daily ? (isUnlocked(load().lastMode) ? load().lastMode : 'beginner') : mode, ui.daily ? {} : ui.lastOpts); } },
        { label: 'Home', cls: 'alt', onClick: function () { show('home'); } }
      ]);
    }
  }

  /* ---------- Keep the board sized to the screen ---------- */
  var rz = null;
  window.addEventListener('resize', function () {
    clearTimeout(rz); rz = setTimeout(function () { if (current === 'game' && G) renderBoard(); paintScenes(); }, 120);
  });

  fillIcons();
  $('#btn-pause').innerHTML = ICON.pause;
  $('#home-fab').innerHTML = ICON.home;
  show('home');
  refreshWeather();
  // Firebase loads only for players who signed in before, or when someone presses "Sign in"
  if (C && load().cloud) C.init().catch(function () { /* offline: keep playing as before */ });
  var afterSplash = window.afterSplash || function (fn) { fn(); };   // opening pop-ups wait for the loading screen to finish
  if (LP) LP.init({ current: function () { return current; }, rerender: function () { if (current === 'lab') renderLab(); }, addCoins: function (n) { bank().earned += n; save(); renderLabChip(); if (current === 'lab') renderLab(); }, load: load, save: save, bank: bank, openModal: openModal, closeModal: closeModal, toast: toast, ico: ico, sfx: sfx, FG_NAME: FG_NAME,
    renovated: function () { return LB.renovated(bank()); }, decoName: function (id) { var d = LB.DECO.filter(function (x) { return x.id === id; })[0]; return d && d.name; } });
  if (ME) ME.init({ load: load, save: save, openModal: openModal, toast: toast, ico: ico, sfx: sfx,
    user: function () { return C && C.user(); },
    addCoins: function (n) { bank().earned += n; save(); renderLabChip(); if (current === 'lab') renderLab(); },
    changed: function () { save(); schedulePush(); if (current === 'home') renderHome(); } });
  if (STUDY) {
    STUDY.init({ load: load, save: save, openModal: openModal, closeModal: closeModal, modalOpen: modalOpen, toast: toast, show: show, ico: ico, sfx: sfx,
      current: function () { return current; } });
    afterSplash(function () { studyReady = true; setTimeout(function () { STUDY.maybeAsk(); }, 1200); });
  }
  if (C && !(load().profile && load().profile.username) && !load().cloud) afterSplash(function () { setTimeout(openWelcome, 250); });
  else afterSplash(function () { setTimeout(function () { if (!firstRun()) offerSavedOnOpen(); }, 250); });
  window.addEventListener('online', function () { refreshWeather(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { refreshWeather(); paintScenes(); } });
  // re-measure card text once the bundled font has loaded (sizes change slightly)
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { if (current === 'game' && G) { renderBoard(); renderTray(); } });
    document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', function () { if (current === 'game' && G) { renderBoard(); renderTray(); } });
  }
  // expose for debugging / automated tests
  // PROTOTYPE: download the Draw It! questions and RDKit quietly a few seconds after the app opens, so Draw It! opens fast
  setTimeout(function () {
    var go = function () { if (navigator.onLine === false) return; loadDrawBank().catch(function () {}); DW.load().catch(function () {}); };
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 6000 }); else go();
  }, 4000);
  window.ChemSheep = { drawState: function () { return draw; }, drawRender: function () { renderDraw(); }, music: function () { return { key: mus.key, playing: !!(mus.cur && mus.cur.src && !mus.cur.stopped), ctx: mus.ctx ? mus.ctx.state : 'none' }; }, battle: function () { return BT; }, bot: function () { return BOT; }, snapState: function () { return snap; }, freeResult: function (v) { OrgoDraw.load().then(function (R) { freeResult(v, R); }); }, snapRender: function () { renderSnap(); }, render: function () { render(); }, merge: mergeProgress, syncNow: syncNow, start: startGame, tutStart: function () { tutStart(); }, offerTutorial: function () { return offerTutorial(); }, tour: function () { return tourStart(null); }, state: function () { return G; }, show: show, elapsed: elapsed, store: load, daily: dailyInfo, ui: ui,
                       reload: function () { store = null; return load(); } };
})();
