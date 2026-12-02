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
  function shrink(file, side) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var s = Math.min(1, (side || MAX_SIDE) / Math.max(img.width, img.height));
        var c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res(c.toDataURL('image/jpeg', 0.8).split(',')[1]);
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('image')); };
      img.src = url;
    });
  }

  function ask(models, i, prompt, data, busyToo) {   // busyToo: also fall back when the first model is over its quota
    return models[i].generateContent([prompt, { inlineData: { data: data, mimeType: 'image/jpeg' } }])
      .catch(function (e) {
        var msg = String(e && e.message);
        if (i + 1 < models.length && (/not.?found|404|unsupported|model/i.test(msg) || (busyToo && /429|quota|exhausted|overloaded|503/i.test(msg)))) return ask(models, i + 1, prompt, data, busyToo);
        throw e; });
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

  /* ---------- Draw It!: read the player's drawn structure into SMILES ----------
     Gemini only transcribes what is drawn (mistakes included); js/draw.js does the marking. */
  var DRAW_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];   // the stronger model reads handwriting better; the 2nd is a fallback
  var drawReady = null;
  function loadDraw() {
    if (drawReady) return drawReady;
    if (location.protocol === 'file:') return Promise.reject(new Error('file'));
    drawReady = load().then(function () {
      return Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-ai.js')]);
    }).then(function (m) {
      var app = m[0].getApp('orgo-vision'), ai = m[1];
      var aiInst = ai.getAI(app, { backend: new ai.GoogleAIBackend() });
      var schema = ai.Schema.object({ properties: {
        readable: ai.Schema.boolean(),
        structures: ai.Schema.array({ items: ai.Schema.object({ properties: {
          atoms: ai.Schema.string({ description: 'Written BEFORE the SMILES: go along the main chain one atom at a time and list each atom, how many H atoms it has and its bonds, e.g. "C1: 1 H, triple bond to C2. C2: triple bond to C1, single bond to C3. ..."' }),
          smiles: ai.Schema.string({ description: 'SMILES of this structure exactly as drawn, mistakes included' }),
          style: ai.Schema.string({ description: 'One of: skeletal, condensed, structural, mixed' })
        } }) }),
        seen: ai.Schema.string({ description: 'What the picture shows, in at most 8 simple words' })
      } });
      return DRAW_MODELS.map(function (name) {
        return ai.getGenerativeModel(aiInst, { model: name, generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0 } });
      });
    }).catch(function (e) { drawReady = null; throw e; });
    return drawReady;
  }
  var DRAW_PROMPT = 'You transcribe a student\'s answer for a school organic chemistry exercise. The picture is a photo of a hand drawing or a screenshot. ' +
    'Turn each chemical structure the student drew into SMILES, EXACTLY as drawn. Never correct mistakes, never guess what the student meant, never add or remove atoms, bonds or hydrogens. ' +
    'Rules: (1) For every atom that is written as a letter (C, O, N, Cl, Br, I, F), write it in square brackets with exactly the number of H the student wrote on it, ' +
    'for example CH3CH(OH)CH3 becomes [CH3][CH]([OH])[CH3], and a carbon written as C with no H becomes [C]. ' +
    '(2) In skeletal (line) drawings, every unlabelled corner and line end is a carbon: write those carbons as plain C so their hydrogens are implied. ' +
    '(3) In condensed formulas, a bracket group is a branch on the atom just before it; CHO is an aldehyde group, COOH a carboxylic acid group, COO an ester link, CONH2 an amide group, CN a nitrile, COCl an acyl chloride. ' +
    '(4) Show double bonds with = and triple bonds with #. A benzene ring may be written as c1ccccc1. ' +
    '(5) In an expanded (displayed) structural formula every atom and bond is drawn: the H letters at the ends of the short bonds around each C are hydrogens, not more carbons. ' +
    'Count the carbons along the chain one by one, then count the H atoms bonded to each carbon, and write the "atoms" list before the SMILES. Check that the SMILES has exactly the carbons in your list. ' +
    '(6) Ignore crossed-out work, printed question text, names, labels, arrows and notes. ' +
    'List every separate structure in "structures". style: skeletal (lines only), condensed (written like CH3CH2OH), structural (every bond drawn), or mixed. ' +
    'Set readable = false and structures = [] if no chemical structure can be read.';
  /* opts.careful: a second, slower look (bigger picture) used when the first reading marks the answer wrong */
  var CAREFUL = ' This is a second look because the first reading may have been wrong: read very slowly and carefully, count every C and every H again, and do not invent atoms that are not drawn.';
  function readDrawing(file, opts) {
    var timer, careful = opts && opts.careful;
    var work = Promise.all([loadDraw(), shrink(file, careful ? 1600 : 1024)]).then(function (r) { return ask(r[0], 0, DRAW_PROMPT + (careful ? CAREFUL : ''), r[1], true); })
      .then(function (resp) {
        var j = JSON.parse(resp.response.text());
        var s = (j.structures || []).filter(function (x) { return x && x.smiles; }).map(function (x) { return { smiles: String(x.smiles).trim(), style: String(x.style || '').toLowerCase() }; });
        return { status: 'ok', readable: !!j.readable && s.length > 0, structures: s, seen: String(j.seen || '').slice(0, 80) };
      });
    var limit = new Promise(function (_, rej) { timer = setTimeout(function () { rej(new Error('timeout')); }, careful ? 40000 : 30000); });
    return Promise.race([work, limit])
      .then(function (r) { clearTimeout(timer); return r; })
      .catch(function (e) { clearTimeout(timer); return { status: 'unavailable', reason: String(e && (e.code || e.message) || e) }; });
  }

  root.OrgoVision = { check: check, readDrawing: readDrawing, available: function () { return location.protocol !== 'file:' && navigator.onLine !== false; } };
})(window);
