/* =====================================================================
   ORGO-GO! – ACCOUNT & CLOUD SAVE (Firebase)
   Google sign-in + one Firestore document per player: users/{uid}.
   The Firebase scripts are loaded only when needed, so the game still
   starts (and plays offline) without them.
   Exposes window.OrgoCloud.
   ===================================================================== */
(function (root) {
  'use strict';
  var CONFIG = {
    apiKey: 'AIzaSyBw_MednB4GyOJtkTgbRElX94bTeBzI97o',
    authDomain: 'orgo-go-d178a.firebaseapp.com',
    projectId: 'orgo-go-d178a',
    storageBucket: 'orgo-go-d178a.firebasestorage.app',
    messagingSenderId: '728174918418',
    appId: '1:728174918418:web:e7a1e985465ec0b74a11cb'
  };
  var SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
  var auth = null, db = null, loading = null, user = null, listeners = [];

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src; s.async = true;
      s.onload = res; s.onerror = function () { rej(new Error('offline')); };
      document.head.appendChild(s);
    });
  }
  /* Load Firebase once. Rejects with 'file' when opened from a folder, 'offline' when the scripts can't load. */
  function init() {
    if (loading) return loading;
    if (location.protocol === 'file:') return Promise.reject(new Error('file'));
    loading = loadScript(SDK + 'firebase-app-compat.js')
      .then(function () { return Promise.all([loadScript(SDK + 'firebase-auth-compat.js'), loadScript(SDK + 'firebase-firestore-compat.js')]); })
      .then(function () {
        var fb = root.firebase;
        if (!fb.apps.length) fb.initializeApp(CONFIG);
        auth = fb.auth(); db = fb.firestore();
        auth.onAuthStateChanged(function (u) { user = u || null; listeners.forEach(function (fn) { fn(user); }); });
        return true;
      })
      .catch(function (e) { loading = null; throw e; });   // allow a retry later
    return loading;
  }
  function onChange(fn) { listeners.push(fn); }

  function signIn() {
    return init().then(function () {
      var p = new root.firebase.auth.GoogleAuthProvider();
      p.setCustomParameters({ prompt: 'select_account' });
      return auth.signInWithPopup(p).catch(function (e) {
        // some installed apps block pop-ups: fall back to a full-page sign-in
        if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) return auth.signInWithRedirect(p);
        throw e;
      });
    });
  }
  function signOut() { return auth ? auth.signOut() : Promise.resolve(); }

  function ref(uid) { return db.collection('users').doc(uid); }
  /* Returns { p: progress, username, className } or null for a new player */
  function pull() {
    if (!user) return Promise.resolve(null);
    return ref(user.uid).get().then(function (d) {
      if (!d.exists) return null;
      var x = d.data(); return { p: x.p || null, username: x.username || '', className: x.className || '' };
    });
  }
  function push(progress, profile) {
    if (!user) return Promise.resolve(false);
    var doc = { p: progress, name: user.displayName || '', v: 1, updatedAt: root.firebase.firestore.FieldValue.serverTimestamp() };
    if (profile && profile.username) { doc.username = profile.username; doc.className = profile.className; }
    return ref(user.uid).set(doc).then(function () { return true; });
  }

  /* ---------- Online rankings ----------
     ranks/{mode}_{uid}: one record per player per ranking (beginner … extreme, battle). Only finished (won)
     rounds are sent. { uid, mode, name, cls, bestScore, bestTime, rounds, totalScore, totalTime,
     picks, good, last: [recent round ids – stops the same round counting twice], updatedAt } */
  var RANK_MODES = ['beginner', 'easy', 'medium', 'hard', 'extreme', 'battle'];
  function ranks() { return db.collection('ranks'); }
  function submitRank(mode, r, profile) {
    if (!user || RANK_MODES.indexOf(mode) < 0) return Promise.reject(new Error('not-signed-in'));
    var ref = ranks().doc(mode + '_' + user.uid);
    return db.runTransaction(function (tx) {
      return tx.get(ref).then(function (d) {
        var x = d.exists ? d.data() : null;
        if (x && (x.last || []).indexOf(r.id) >= 0) return 'duplicate';
        var n = x ? {
          uid: user.uid, mode: mode, name: profile.username, cls: profile.className,
          bestScore: Math.max(x.bestScore, r.score), bestTime: Math.min(x.bestTime, r.time),
          rounds: x.rounds + 1, totalScore: x.totalScore + r.score, totalTime: x.totalTime + r.time,
          picks: x.picks + r.picks, good: x.good + r.good, last: (x.last || []).concat([r.id]).slice(-20)
        } : {
          uid: user.uid, mode: mode, name: profile.username, cls: profile.className, bestScore: r.score, bestTime: r.time,
          rounds: 1, totalScore: r.score, totalTime: r.time, picks: r.picks, good: r.good, last: [r.id]
        };
        n.updatedAt = root.firebase.firestore.FieldValue.serverTimestamp();
        tx.set(ref, n);
        return 'ok';
      });
    });
  }
  /* first sign-in: bring existing records from this device into the online rankings (only where none exist yet) */
  function seedRank(mode, seed, profile) {
    if (!user) return Promise.reject(new Error('not-signed-in'));
    var ref = ranks().doc(mode + '_' + user.uid);
    return db.runTransaction(function (tx) {
      return tx.get(ref).then(function (d) {
        if (d.exists) return 'exists';
        tx.set(ref, { uid: user.uid, mode: mode, name: profile.username, cls: profile.className, bestScore: seed.bestScore, bestTime: seed.bestTime,
          rounds: seed.rounds, totalScore: seed.totalScore, totalTime: seed.totalTime, picks: 0, good: 0, last: ['seed'],
          updatedAt: root.firebase.firestore.FieldValue.serverTimestamp() });
        return 'ok';
      });
    });
  }
  function fetchRanks(mode) {
    return init().then(function () { return ranks().where('mode', '==', mode).limit(2000).get(); })
      .then(function (qs) { return qs.docs.map(function (d) { return d.data(); }); });
  }

  /* ---------- Battle (1 vs 1) ----------
     battles/{id}: { status: waiting | playing | done | cancelled, t, seed, cols, aspect,
                     p1, p2: { uid, name, cls }, prog: { uid: sets }, seen: { uid: ms },
                     result: { uid: { time, lost } }, winner: uid | null }            */
  var WAIT_FRESH_MS = 45000;
  function battles() { return db.collection('battles'); }
  function findBattle(me) {
    var cutoff = Date.now() - WAIT_FRESH_MS;
    return battles().where('status', '==', 'waiting').limit(10).get().then(function (qs) {
      var cands = qs.docs.filter(function (d) { var x = d.data(); return x.p1 && x.p1.uid !== me.uid && (x.t || 0) > cutoff; });
      function tryJoin(i) {
        if (i >= cands.length) return create();
        var ref = cands[i].ref;
        return db.runTransaction(function (tx) {
          return tx.get(ref).then(function (d) {
            var x = d.exists ? d.data() : null;
            if (!x || x.status !== 'waiting' || (x.t || 0) < cutoff) throw new Error('taken');
            var up = { status: 'playing', p2: me }; up['seen.' + me.uid] = Date.now();
            tx.update(ref, up);
          });
        }).then(function () { return { id: ref.id, role: 'p2' }; }, function () { return tryJoin(i + 1); });
      }
      function create() {
        var ref = battles().doc(), seen = {}; seen[me.uid] = Date.now();   // seen = last heartbeat of each player
        return ref.set({ status: 'waiting', t: Date.now(), seed: Math.floor(Math.random() * 1e9), cols: 5, aspect: 1.15, fitRows: 5,
          p1: me, p2: null, prog: {}, seen: seen, result: {}, winner: null })
          .then(function () { return { id: ref.id, role: 'p1' }; });
      }
      return tryJoin(0);
    });
  }
  function watchBattle(id, cb, onErr) { return battles().doc(id).onSnapshot(function (d) { cb(d.exists ? d.data() : null); }, onErr); }
  function updateBattle(id, fields) { return battles().doc(id).update(fields); }
  /* First finisher (or the survivor when the other leaves or fills their tray) becomes the winner */
  function finishBattle(id, myUid, oppUid, res) {
    var ref = battles().doc(id);
    return db.runTransaction(function (tx) {
      return tx.get(ref).then(function (d) {
        var x = d.data(), up = {};
        up['result.' + myUid] = res;
        if (!x.winner) { up.winner = res.lost ? oppUid : myUid; up.status = 'done'; }
        tx.update(ref, up);
        return x.winner || up.winner;
      });
    });
  }
  function cancelBattle(id) {
    var ref = battles().doc(id);
    return db.runTransaction(function (tx) {
      return tx.get(ref).then(function (d) { if (d.exists && d.data().status === 'waiting') tx.update(ref, { status: 'cancelled' }); return d.exists ? d.data().status : null; });
    });
  }

  /* Friendly messages for the errors players can actually hit */
  function explain(e) {
    var c = (e && (e.code || e.message)) || '';
    if (c === 'file') return 'Sign-in only works on the online version of the game (the GitHub Pages link).';
    if (c === 'offline' || c === 'auth/network-request-failed' || c === 'unavailable') return 'You seem to be offline. Connect to the internet and try again.';
    if (c === 'auth/unauthorized-domain') return 'This website is not allowed to sign in yet. In Firebase, add it under Authentication › Settings › Authorized domains.';
    if (c === 'auth/operation-not-allowed') return 'Google sign-in is switched off in Firebase (Authentication › Sign-in method).';
    if (c === 'permission-denied') return 'The database rules are blocking it (in Firebase, publish the latest Firestore rules).';
    if (c === 'not-found' || c === 'failed-precondition') return 'The Firestore database has not been created yet in Firebase.';
    return 'Something went wrong (' + c + '). Please try again.';
  }

  root.OrgoCloud = { submitRank: submitRank, seedRank: seedRank, fetchRanks: fetchRanks, RANK_MODES: RANK_MODES, findBattle: findBattle, watchBattle: watchBattle, updateBattle: updateBattle, finishBattle: finishBattle, cancelBattle: cancelBattle,
    init: init, onChange: onChange, signIn: signIn, signOut: signOut, pull: pull, push: push,
    user: function () { return user; }, explain: explain, config: CONFIG,
    /* research results (study page): every participant record – the database only allows this for the admin accounts in firestore.rules */
    studyAll: function () { return init().then(function () { return db.collection('study').get(); }).then(function (q) { return q.docs.map(function (d) { return d.data(); }); }); },
    feedbackAll: function () { return init().then(function () { return db.collection('feedback').get(); }).then(function (q) { return q.docs.map(function (d) { return d.data(); }); }); } };
})(window);
