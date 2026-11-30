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
    apiKey: 'AIzaSyCV2Mqgx1VdU3OF5LxEDiSiKj7jki57Pqg',
    authDomain: 'orgo-go-5a04b.firebaseapp.com',
    projectId: 'orgo-go-5a04b',
    storageBucket: 'orgo-go-5a04b.firebasestorage.app',
    messagingSenderId: '413651160334',
    appId: '1:413651160334:web:73ec046cdec83f58421b5f'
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

  /* Friendly messages for the errors players can actually hit */
  function explain(e) {
    var c = (e && (e.code || e.message)) || '';
    if (c === 'file') return 'Sign-in only works on the online version of the game (the GitHub Pages link).';
    if (c === 'offline' || c === 'auth/network-request-failed' || c === 'unavailable') return 'You seem to be offline. Connect to the internet and try again.';
    if (c === 'auth/unauthorized-domain') return 'This website is not allowed to sign in yet. In Firebase, add it under Authentication › Settings › Authorized domains.';
    if (c === 'auth/operation-not-allowed') return 'Google sign-in is switched off in Firebase (Authentication › Sign-in method).';
    if (c === 'permission-denied') return 'Your progress could not be saved: the database rules are blocking it.';
    if (c === 'not-found' || c === 'failed-precondition') return 'The Firestore database has not been created yet in Firebase.';
    return 'Something went wrong (' + c + '). Please try again.';
  }

  root.OrgoCloud = { init: init, onChange: onChange, signIn: signIn, signOut: signOut, pull: pull, push: push,
    user: function () { return user; }, explain: explain };
})(window);
