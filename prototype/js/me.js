/* =====================================================================
   ORGO-GO! – MY PROFILE, HELP CENTRE, FEEDBACK CENTRE (Dec 2026)
   - Tap the Lab ID card on the home screen: change username (once every
     7 days), profile photo (cropped + shrunk to a small JPEG, kept in the
     player's own save – nobody else sees it) and birthday (day + month,
     can only be set once). On their birthday a player gets 300 coins once.
   - Settings → Help centre (questions & answers) and Feedback centre
     (sent anonymously to Firestore "feedback"; the research account reads
     it on the Research results page).
   State: store.me = { avatar, avatarAt, bday: { d, m }, nameAt, bdayYear }  (synced, see mergeMe)
   Exposes window.OrgoMe.
   ===================================================================== */
(function (root) {
  'use strict';
  var H = null;   // helpers from ui.js
  var NAME_DAYS = 7, DAY = 864e5, BDAY_COINS = 300;
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function me() { var s = H.load(); s.me = s.me || {}; return s.me; }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------------------------------------------------------------- avatar shown on the Lab ID card */
  function avatarHtml() {
    if (!H) return null;   // home screen drawn before init
    var m = me(), u = H.user();
    if (m.avatar) return '<img src="' + m.avatar + '" alt="">';
    if (u && u.photoURL) return '<img src="' + u.photoURL + '" alt="" referrerpolicy="no-referrer">';
    return null;
  }
  /* photo → centre square, 128 px JPEG (about 5–10 KB) */
  function shrink(file) {
    return new Promise(function (res, rej) {
      if (!file || !/^image\//.test(file.type)) { rej(new Error('type')); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var s = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 128;
        c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 128, 128);
        URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('read')); };
      img.src = url;
    });
  }

  /* ---------------------------------------------------------------- the profile window */
  function nameWait() { var m = me(); return m.nameAt ? Math.max(0, m.nameAt + NAME_DAYS * DAY - Date.now()) : 0; }
  function bdayText(b) { return b ? b.d + ' ' + MONTHS[b.m - 1] : ''; }
  function openProfile() {
    var s = H.load(), m = me(), pf = s.profile || {}, wait = nameWait(), av = avatarHtml();
    var html = '<div class="me-pic">' + (av || '<div class="me-noimg">' + H.ico('flask') + '</div>') + '</div>' +
      '<div class="me-pic-btns"><label class="btn small" for="me-file">' + H.ico('camera') + ' ' + (m.avatar ? 'Change photo' : 'Upload photo') + '</label>' +
      '<input id="me-file" type="file" accept="image/*" hidden>' + (m.avatar ? '<button class="btn small alt" id="me-rmpic">Remove</button>' : '') + '</div>' +
      '<p class="small-note">Your photo is only shown to you, on your Lab ID.</p>' +
      '<div class="set-list me-list">' +
      '<div class="set-row"><div><b>Username</b><small>' + esc(pf.username || '–') + (pf.className ? ' · Class ' + esc(pf.className) : '') + '</small></div>' +
      (pf.username ? (wait ? '<small class="me-wait">Change again in ' + Math.ceil(wait / DAY) + ' day' + (Math.ceil(wait / DAY) > 1 ? 's' : '') + '</small>' : '<button class="btn small alt" id="me-name">Change</button>') : '') + '</div>' +
      '<div class="set-row"><div><b>Birthday</b><small>' + (m.bday ? bdayText(m.bday) + ' · you get ' + BDAY_COINS + ' coins on your birthday!' : 'Optional · get ' + BDAY_COINS + ' coins on your birthday') + '</small></div>' +
      (m.bday ? '' : '<button class="btn small alt" id="me-bday">Set</button>') + '</div></div>';
    var md = H.openModal('<h2>My profile</h2>' + html, [{ label: 'Done' }]);
    md.classList.add('me-modal');
    var f = md.querySelector('#me-file');
    f.addEventListener('change', function () {
      shrink(f.files[0]).then(function (d) { var mm = me(); mm.avatar = d; mm.avatarAt = Date.now(); H.save(); H.changed(); H.toast('Photo updated'); openProfile(); },
        function () { H.sfx.bad(); H.toast('That file could not be used – pick a photo (JPG or PNG)'); });
    });
    var rm = md.querySelector('#me-rmpic'); if (rm) rm.addEventListener('click', function () { var mm = me(); mm.avatar = null; mm.avatarAt = Date.now(); H.save(); H.changed(); openProfile(); });
    var nb = md.querySelector('#me-name'); if (nb) nb.addEventListener('click', changeName);
    var bb = md.querySelector('#me-bday'); if (bb) bb.addEventListener('click', setBirthday);
  }
  function changeName() {
    var pf = H.load().profile || {};
    var md = H.openModal('<h2>Change username</h2><p>You can change it once every ' + NAME_DAYS + ' days. Your new name shows on the rankings the next time you finish a round in each mode.</p>' +
      '<form class="profile-form" id="me-nf" novalidate><label for="me-un">New username</label><input id="me-un" type="text" maxlength="20" value="' + esc(pf.username) + '" autocomplete="nickname"><p class="form-err" id="me-err"></p></form>',
      [{ label: 'Save', keepOpen: true }, { label: 'Cancel', cls: 'alt', onClick: openProfile }]);
    var inp = md.querySelector('#me-un'), err = md.querySelector('#me-err');
    function go() {
      var un = inp.value.trim();
      if (!/^[A-Za-z0-9 _.\-]{2,20}$/.test(un)) { err.textContent = 'Username: 2–20 letters, numbers, spaces, _ . or -'; inp.focus(); return; }
      if (un === pf.username) { err.textContent = 'That is already your username.'; return; }
      var s = H.load(); s.profile.username = un; me().nameAt = Date.now(); H.save(); H.changed(true);
      H.sfx.match(); H.toast('Username changed to ' + un); openProfile();
    }
    md.querySelector('#me-nf').addEventListener('submit', function (e) { e.preventDefault(); go(); });
    var sb = md.querySelector('.btns .btn'); if (sb) sb.addEventListener('click', go);
  }
  function setBirthday() {
    var days = ''; for (var d = 1; d <= 31; d++) days += '<option value="' + d + '">' + d + '</option>';
    var md = H.openModal('<h2>Set your birthday</h2><p>Only the day and month – no year. <b>You can only set it once</b>, so check it carefully!</p>' +
      '<div class="me-bday"><select id="me-d" aria-label="Day"><option value="">Day</option>' + days + '</select><select id="me-m" aria-label="Month"><option value="">Month</option>' +
      MONTHS.map(function (n, i) { return '<option value="' + (i + 1) + '">' + n + '</option>'; }).join('') + '</select></div><p class="form-err" id="me-berr"></p>',
      [{ label: 'Save birthday', keepOpen: true }, { label: 'Cancel', cls: 'alt', onClick: openProfile }]);
    var err = md.querySelector('#me-berr');
    function go() {
      var d = +md.querySelector('#me-d').value, m = +md.querySelector('#me-m').value;
      if (!d || !m) { err.textContent = 'Pick a day and a month.'; return; }
      if (d > [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]) { err.textContent = MONTHS[m - 1] + ' does not have ' + d + ' days.'; return; }
      var c = H.openModal('<h2>Is this right?</h2><p class="me-big">' + d + ' ' + MONTHS[m - 1] + '</p><p>You won’t be able to change it later.</p>', [
        { label: 'Yes, save it', onClick: function () { var mm = me(); if (!mm.bday) { mm.bday = { d: d, m: m }; H.save(); H.changed(); } checkBirthday(); setTimeout(openProfile, 50); } },
        { label: 'Go back', cls: 'alt', onClick: setBirthday }]);
      c.classList.add('me-modal');
    }
    var sb = md.querySelector('.btns .btn'); if (sb) sb.addEventListener('click', go);
  }

  /* ---------------------------------------------------------------- birthday coins (once a year, on the day) */
  function isBirthday(b, now) {
    if (!b) return false;
    var d = now.getDate(), m = now.getMonth() + 1, y = now.getFullYear(), leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    if (b.m === 2 && b.d === 29 && !leap) return m === 2 && d === 28;   // 29 Feb birthdays are celebrated on 28 Feb
    return b.d === d && b.m === m;
  }
  function checkBirthday() {
    if (!H) return;
    var m = me(), now = new Date(), y = now.getFullYear();
    if (!isBirthday(m.bday, now) || m.bdayYear === y) return;
    m.bdayYear = y; H.addCoins(BDAY_COINS); H.save(); H.changed();
    setTimeout(function () {
      H.openModal('<div class="big-icon warm">' + H.ico('coin') + '</div><h2>Happy birthday!</h2><p>Here is a present from the lab: <b>' + BDAY_COINS + ' coins</b>!</p>', [{ label: 'Thank you!' }]);
      H.sfx.win && H.sfx.win();
    }, 400);
  }

  /* ---------------------------------------------------------------- merging two copies (phone + cloud) */
  function mergeMe(a, b) {
    a = a || {}; b = b || {};
    var pic = (a.avatarAt || 0) >= (b.avatarAt || 0) ? a : b;
    return { avatar: pic.avatar || null, avatarAt: pic.avatarAt || 0, bday: a.bday || b.bday || null,
      nameAt: Math.max(a.nameAt || 0, b.nameAt || 0) || 0, bdayYear: Math.max(a.bdayYear || 0, b.bdayYear || 0) || 0 };
  }

  /* ---------------------------------------------------------------- help centre */
  var HELP = [
    ['Getting started', [
      ['How do I play?', 'Tap tiles to move them into the tray at the bottom. Three cards of the <b>same class of compound</b> (for example the name, functional group and an example of an alcohol) clear from the tray. Clear every tile to win. If the tray fills up, the round is over. The Tutorial (bottom bar) walks you through it.'],
      ['What are the levels?', 'Beginner, Easy, Medium, Hard and Extreme. Win a few rounds to unlock the next level. Harder levels have more classes of compound and more layers of tiles.'],
      ['How do I install the app?', '<b>Android:</b> open the game in Google Chrome → ⋮ menu → Install app.<br><b>iPhone/iPad:</b> open it in Safari → Share → Add to Home Screen (keep Open as Web App on).']]],
    ['Account & progress', [
      ['Why should I sign in?', 'Signing in with Google saves your progress online, so you can continue on another phone and appear on the rankings. Guests keep their progress on this device only.'],
      ['Google sign-in does not work', 'Open the game in <b>Google Chrome</b> (Android) or <b>Safari</b> (iPhone), not inside WhatsApp, Instagram or another app. If you use another browser, allow pop-ups for the game and try again.'],
      ['How do I change my username, photo or birthday?', 'Tap your <b>Lab ID card</b> at the top of the home screen. You can change your username once every 7 days. Your birthday can only be set once, and you get 300 coins on your birthday!']]],
    ['Modes', [
      ['Draw It! is slow', 'Draw It! is marked by an AI. If your answer looks wrong at first, a stronger AI double-checks it, which takes longer. When lots of people use it at once, the free AI service gets busy – wait a moment and try again.'],
      ['What is Orgo-Snap!?', 'Take a photo of an everyday item (like a bottle of hand sanitiser) and find the organic chemistry in it.'],
      ['What are the check-ups?', 'Short 10-question quizzes that show how much you improve. The first one opens after 7 days or 20 rounds, then every 7 days or 20 rounds, up to 5 in total. They do not affect your score.']]],
    ['Coins & the lab', [
      ['How do I get coins?', 'Win rounds, answer Draw It! questions, finish daily experiments and Orgo-Snap! missions. Plushies sometimes give you coins when you answer their quiz correctly, and you get 300 coins on your birthday.'],
      ['What can I do in the lab?', 'Renovate it, then buy decorations and apparatus in the shop. Apparatus unlocks experiments (Lab activities). Tap things in your lab to see what they do, and use Arrange to move your decorations.'],
      ['My lab is flooded!', 'You left the tap running for too long. Tap <b>Clean up</b> in Lab activities (it costs 50 coins). Remember to turn the tap off after you use it!']]]];
  function openHelp() {
    var html = '<h2>Help centre</h2>' + HELP.map(function (sec) {
      return '<h3 class="help-h">' + sec[0] + '</h3>' + sec[1].map(function (q) { return '<details class="help-q"><summary>' + q[0] + '</summary><p>' + q[1] + '</p></details>'; }).join('');
    }).join('') + '<p class="small-note">Still stuck? Tell us in the <button class="lp-link" id="help-fb">Feedback centre</button>.</p>';
    var md = H.openModal(html, [{ label: 'Done' }]);
    md.classList.add('help-modal');
    md.querySelector('#help-fb').addEventListener('click', openFeedback);
  }

  /* ---------------------------------------------------------------- feedback centre */
  var FB_CATS = [['bug', 'Something is not working'], ['idea', 'An idea for the game'], ['chem', 'A chemistry mistake'], ['other', 'Something else']];
  var lastSent = 0;
  function openFeedback() {
    var pf = H.load().profile || {};
    var md = H.openModal('<h2>Feedback centre</h2><p>Tell us what you think – bugs, ideas or chemistry mistakes. Every message is read!</p>' +
      '<div class="fb-cats">' + FB_CATS.map(function (c, i) { return '<label class="fb-cat"><input type="radio" name="fb-cat" value="' + c[0] + '"' + (i ? '' : ' checked') + '><span>' + c[1] + '</span></label>'; }).join('') + '</div>' +
      '<textarea id="fb-text" maxlength="1000" rows="5" placeholder="Type your message here…"></textarea><div class="fb-count"><span id="fb-n">0</span> / 1000</div>' +
      (pf.username ? '<label class="fb-me"><input type="checkbox" id="fb-name"> Include my username and class (' + esc(pf.username) + (pf.className ? ', ' + esc(pf.className) : '') + ')</label>' : '') +
      '<p class="form-err" id="fb-err"></p>', [{ label: 'Send', keepOpen: true }, { label: 'Close', cls: 'alt' }]);
    md.classList.add('me-modal');
    var ta = md.querySelector('#fb-text'), n = md.querySelector('#fb-n'), err = md.querySelector('#fb-err');
    ta.addEventListener('input', function () { n.textContent = ta.value.length; err.textContent = ''; });
    var sb = md.querySelector('.btns .btn');
    sb.addEventListener('click', function () {
      var text = ta.value.trim(); if (text.length < 3) { err.textContent = 'Write a little more first.'; ta.focus(); return; }
      if (Date.now() - lastSent < 60000) { err.textContent = 'Thanks! Please wait a minute before sending another message.'; return; }
      var cat = (md.querySelector('input[name="fb-cat"]:checked') || {}).value || 'other', withName = md.querySelector('#fb-name') && md.querySelector('#fb-name').checked;
      var doc = { cat: cat, text: text.slice(0, 1000), name: withName ? String(pf.username || '').slice(0, 20) : '', cls: withName ? String(pf.className || '').slice(0, 10) : '',
        ua: (navigator.userAgent || '').slice(0, 160), at: Date.now() };
      sb.disabled = true; sb.textContent = 'Sending…';
      (root.OrgoStudy && root.OrgoStudy.sendFeedback ? root.OrgoStudy.sendFeedback(doc) : Promise.reject(new Error('offline'))).then(function () {
        lastSent = Date.now(); H.sfx.match();
        H.openModal('<div class="big-icon">' + H.ico('check') + '</div><h2>Thank you!</h2><p>Your feedback was sent.</p>', [{ label: 'OK' }]);
      }, function () {
        sb.disabled = false; sb.textContent = 'Send'; H.sfx.bad();
        err.textContent = 'Could not send – check your internet connection and try again.';
      });
    });
  }

  root.OrgoMe = { init: function (h) { H = h; }, avatarHtml: avatarHtml, openProfile: openProfile, checkBirthday: checkBirthday, mergeMe: mergeMe,
    openHelp: openHelp, openFeedback: openFeedback, isBirthday: isBirthday, HELP: HELP };
})(window);
