/* PROTOTYPE ONLY – stands in for Firebase so the sign-up flow can be tried on a preview page.
   Sign-in is simulated and the "account" is kept in this browser only. The real game uses Firebase. */
(function (root) {
  'use strict';
  var KEY = 'orgo.proto.account', user = null, listeners = [];
  try { user = JSON.parse(localStorage.getItem(KEY + '.user')) || null; } catch (e) { user = null; }
  function emit() { listeners.forEach(function (f) { f(user); }); }
  function init() { setTimeout(emit, 30); return Promise.resolve(true); }
  function signIn() {
    user = { uid: 'proto-student', displayName: 'Test Student', email: 'test.student@gmail.com', photoURL: '' };
    try { localStorage.setItem(KEY + '.user', JSON.stringify(user)); } catch (e) { /* ignore */ }
    setTimeout(emit, 300);
    return Promise.resolve({ user: user });
  }
  function signOut() { user = null; try { localStorage.removeItem(KEY + '.user'); } catch (e) { /* ignore */ } setTimeout(emit, 10); return Promise.resolve(); }
  function pull() { try { return Promise.resolve(JSON.parse(localStorage.getItem(KEY + '.doc'))); } catch (e) { return Promise.resolve(null); } }
  function push(progress, profile) {
    var d = { p: progress, username: profile && profile.username || '', className: profile && profile.className || '' };
    try { localStorage.setItem(KEY + '.doc', JSON.stringify(d)); } catch (e) { /* ignore */ }
    return Promise.resolve(true);
  }
  root.OrgoCloud = { init: init, onChange: function (f) { listeners.push(f); }, signIn: signIn, signOut: signOut, pull: pull, push: push,
    user: function () { return user; }, explain: function (e) { return String(e && (e.code || e.message) || e); } };
})(window);
