/* =====================================================================
   ORGO-GO! – PHOTO CHECK for Orgo-Snap! (Gemini via Firebase AI Logic)
   Shrinks the player's photo, asks Gemini whether it shows the mission item,
   and answers { status: 'match' | 'nomatch' | 'unavailable', seen }.
   App Check (reCAPTCHA Enterprise) proves the request comes from Orgo-Go.
   Loaded only when a photo is checked; if anything fails the game simply
   accepts the photo, so Orgo-Snap! never gets stuck.
   Exposes window.OrgoVision.
   ===================================================================== */
(function (root) {
  'use strict';
  var SDK = 'https://www.gstatic.com/firebasejs/13.4.0/';
  var CONFIG = {
    apiKey: 'AIzaSyBw_MednB4GyOJtkTgbRElX94bTeBzI97o',
    authDomain: 'orgo-go-d178a.firebaseapp.com',
    projectId: 'orgo-go-d178a',
    storageBucket: 'orgo-go-d178a.firebasestorage.app',
    messagingSenderId: '728174918418',
    appId: '1:728174918418:web:e7a1e985465ec0b74a11cb'
  };
  var RECAPTCHA_SITE_KEY = '6LeP0TouAAAAANZHZ2hCEpTQdhJAccHN2LaRqvHY';
  var MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];   // fast, low-cost models that read images; the 2nd is a fallback
  var TIMEOUT_MS = 20000, MAX_SIDE = 640;
  var ready = null;

  function load() {
    if (ready) return ready;
    if (location.protocol === 'file:') return Promise.reject(new Error('file'));
    ready = Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-app-check.js'), import(SDK + 'firebase-ai.js')])
      .then(function (m) {
        var appMod = m[0], ac = m[1], ai = m[2];
        var app = appMod.getApps().filter(function (a) { return a.name === 'orgo-vision'; })[0] || appMod.initializeApp(CONFIG, 'orgo-vision');
        ac.initializeAppCheck(app, { provider: new ac.ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true });
        var aiInst = ai.getAI(app, { backend: new ai.GoogleAIBackend() });
        var schema = ai.Schema.object({ properties: {
          match: ai.Schema.boolean(),
          seen: ai.Schema.string({ description: 'What the photo mainly shows, in at most 6 simple words' })
        } });
        return MODELS.map(function (name) {
          return ai.getGenerativeModel(aiInst, { model: name, generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0 } });
        });
      })
      .catch(function (e) { ready = null; throw e; });
    return ready;
  }

  /* Shrink the photo (phone photos are several MB) and return base64 JPEG */
  function shrink(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var s = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
        var c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res(c.toDataURL('image/jpeg', 0.8).split(',')[1]);
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('image')); };
      img.src = url;
    });
  }

  function ask(models, i, prompt, data) {
    return models[i].generateContent([prompt, { inlineData: { data: data, mimeType: 'image/jpeg' } }])
      .catch(function (e) { if (i + 1 < models.length && /not.?found|404|unsupported|model/i.test(String(e && e.message))) return ask(models, i + 1, prompt, data); throw e; });
  }

  /* Does this photo show the mission item? */
  function check(file, item) {
    var prompt = 'You check photos for a school chemistry game. The player was asked to take a photo of: "' + item + '". ' +
      'Answer match = true if the photo clearly shows that item: the product itself, its bottle, tube, box or packaging, any brand. ' +
      'Answer match = false if it shows something else, nothing clear, or a screen showing a picture of it. Also say briefly what the photo mainly shows.';
    var timer;
    var work = Promise.all([load(), shrink(file)]).then(function (r) { return ask(r[0], 0, prompt, r[1]); })
      .then(function (resp) {
        var j = JSON.parse(resp.response.text());
        return { status: j.match ? 'match' : 'nomatch', seen: String(j.seen || '').slice(0, 60) };
      });
    var limit = new Promise(function (_, rej) { timer = setTimeout(function () { rej(new Error('timeout')); }, TIMEOUT_MS); });
    return Promise.race([work, limit])
      .then(function (r) { clearTimeout(timer); return r; })
      .catch(function (e) { clearTimeout(timer); return { status: 'unavailable', reason: String(e && (e.code || e.message) || e) }; });
  }

  root.OrgoVision = { check: check, available: function () { return location.protocol !== 'file:' && navigator.onLine !== false; } };
})(window);
