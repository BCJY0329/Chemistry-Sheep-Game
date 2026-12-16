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
  var MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];   // fast, low-cost models that read images; the 2nd is a fallback
  var TIMEOUT_MS = 20000, MAX_SIDE = 640;
  var ready = null, acInst = null, acGet = null;
  /* Get everything ready before the first marking (SDK download + App Check token), so the player's first answer isn't slowed down */
  function warm() {
    if (location.protocol === 'file:' || navigator.onLine === false) return;
    loadDraw().then(function () { if (acInst && acGet) return acGet(acInst); }).catch(function () {});
  }

  function load() {
    if (ready) return ready;
    if (location.protocol === 'file:') return Promise.reject(new Error('file'));
    ready = Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-app-check.js'), import(SDK + 'firebase-ai.js')])
      .then(function (m) {
        var appMod = m[0], ac = m[1], ai = m[2];
        var app = appMod.getApps().filter(function (a) { return a.name === 'orgo-vision'; })[0] || appMod.initializeApp(CONFIG, 'orgo-vision');
        acInst = ac.initializeAppCheck(app, { provider: new ac.ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true });
        acGet = ac.getToken;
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

  function ask(models, i, prompt, data, busyToo, slowMs) {   // busyToo: also fall back when the first model is over its quota
    var call = models[i].generateContent([prompt, { inlineData: { data: data, mimeType: 'image/jpeg' } }]), t;
    if (slowMs && i + 1 < models.length)   // a model that hangs (often when it is over its quota) gets slowMs, then the next model is tried
      call = Promise.race([call, new Promise(function (_, rej) { t = setTimeout(function () { rej(new Error('slow: 503')); }, slowMs); })])
        .then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
    return call
      .catch(function (e) {
        var msg = String(e && e.message);
        if (i + 1 < models.length && (/not.?found|404|unsupported|model/i.test(msg) || (busyToo && /429|quota|exhausted|overloaded|503/i.test(msg)))) return ask(models, i + 1, prompt, data, busyToo, slowMs);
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
  /* Draw It!: the quick model reads first (about 5–8 s). Only when that reading marks the answer wrong does the stronger model
     (better with handwriting, about 15–20 s) take a careful second look – so right answers are fast and every "wrong" is double-checked. */
  var DRAW_QUICK = 'gemini-3.5-flash-lite', DRAW_STRONG = 'gemini-3.5-flash', DRAW_MODELS = [DRAW_STRONG, DRAW_QUICK];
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
          atoms: ai.Schema.array({ description: 'Every C, O, N, F, Cl, Br and I atom of this structure, one entry each (never an entry for H)', items: ai.Schema.object({ properties: {
            id: ai.Schema.integer({ description: 'Number for this atom: 1, 2, 3 …' }),
            el: ai.Schema.string({ description: 'C, O, N, F, Cl, Br or I' }),
            h: ai.Schema.integer({ description: 'How many H the student wrote or drew on this atom; -1 if no H is written on it at all' })
          } }) }),
          bonds: ai.Schema.array({ description: 'Every bond between two of the atoms above (not bonds to H)', items: ai.Schema.object({ properties: {
            a: ai.Schema.integer(), b: ai.Schema.integer(),
            order: ai.Schema.integer({ description: '1 single, 2 double, 3 triple' })
          } }) }),
          style: ai.Schema.string({ description: 'One of: skeletal, condensed, structural, mixed' }),
          text: ai.Schema.string({ description: 'Only when this structure is written as one line of letters (a condensed formula like CH3CH2CHO or (CH3)2CHOH): copy it exactly as written, character by character, with brackets, numbers, = and ≡. Otherwise an empty string.' })
        } }) }),
        seen: ai.Schema.string({ description: 'What the picture shows, in at most 8 simple words' })
      } });
      var byName = {}, TL = ai.ThinkingLevel || {};
      var mk = function (name, level) { var gc = { responseMimeType: 'application/json', responseSchema: schema, temperature: 0, thinkingConfig: { thinkingLevel: TL[level] || level } };
        var mdl = ai.getGenerativeModel(aiInst, { model: name, generationConfig: gc }); mdl._name = name; return mdl; };
      // PROTOTYPE speed: the quick read uses minimal thinking on both models (flash's default is MEDIUM, which is slow); "Look again" lets flash think a little (LOW)
      DRAW_MODELS.forEach(function (name) { byName[name] = mk(name, 'MINIMAL'); });
      byName.careful = mk(DRAW_STRONG, 'LOW');
      return byName;
    }).catch(function (e) { drawReady = null; throw e; });
    return drawReady;
  }
  var DRAW_PROMPT = 'You transcribe a student\'s answer for a school organic chemistry exercise. The picture is a photo of a hand drawing or a screenshot. ' +
    'It may be rotated or sideways: read it in whatever direction the writing goes. ' +
    'For each chemical structure, list its atoms and its bonds EXACTLY as drawn. Never correct mistakes, never guess what the student meant, never add or remove atoms or bonds. ' +
    'Atoms: one entry for every C, O, N, F, Cl, Br and I atom. Do NOT make entries for H. Instead, h = how many H the student wrote or drew on that atom ' +
    '(CH3 → h 3, CH2 → h 2, OH → O with h 1, H drawn on bonds around a C → count them). If the student wrote just the letter C (or O, N) with no H at all, h = -1. ' +
    'In skeletal (line) drawings every corner and every line end that has NO letter written at it is a C with h = -1. ' +
    'A line that ends at a written atom or group (OH, O, NH2, N, Cl, Br, I, F, CN, CHO …) is bonded straight to that atom: there is NO extra carbon at that end. ' +
    'For example, two lines in a zigzag ending at OH = 2 C and 1 O, not 3 C. An =O (or a double line to O) drawn at a corner is a C=O on that corner carbon. ' +
    'Trace every line from one end to the other and decide what is at each end before you list the atoms. ' +
    'Split written groups into their atoms: CH3CH2OH = C(h3)–C(h2)–O(h1); CHO = C(h1) with a double bond to O(h -1); COOH = C(h -1) with =O and –O(h1); COO between two carbons = C with =O and –O– ; ' +
    'CONH2 = C with =O and –N(h2); CN at the end = C triple-bonded to N; COCl = C with =O and –Cl; a bracket group such as (CH3) or (OH) is a branch on the atom just before it. ' +
    'A benzene ring (including one drawn with a circle) = 6 C in a ring with alternating single and double bonds. ' +
    'If a structure is written as one line of letters (a condensed formula), also copy that line exactly into text – letters written next to each other in such a line are bonded to each other. ' +
    'Bonds: every bond between two listed atoms, with order 1, 2 or 3. Before answering, count the C atoms in the drawing and check that your list has the same number. ' +
    'Ignore crossed-out work, printed question text, names, labels, arrows and notes. ' +
    'List every separate structure in "structures". style: skeletal (lines only), condensed (written like CH3CH2OH), structural (every bond drawn), or mixed. ' +
    'Set readable = false and structures = [] if no chemical structure can be read.';
  /* opts.careful: a second, slower look (bigger picture) used when the first reading marks the answer wrong */
  var BOARD = ' This drawing was made with a finger or stylus on a white screen, in black ink.';
  var CAREFUL = ' This is a second look because the first reading may have been wrong: read very slowly and carefully, count every C and every H again, and do not invent atoms that are not drawn.';
  function readDrawing(file, opts) {
    var timer, careful = opts && opts.careful;
    var board = opts && opts.board, side = board ? (careful ? 1024 : 768) : (careful ? 1600 : 1024);
    var t0 = Date.now(), tSetup = 0, used = '';
    var work = Promise.all([loadDraw(), shrink(file, side)]).then(function (r) {
      var m = r[0], list = careful ? [m.careful, m[DRAW_QUICK]] : [m[DRAW_QUICK], m[DRAW_STRONG]];   // quick first; "Look again" uses the stronger model
      tSetup = Date.now() - t0;
      var tracked = list.map(function (mdl) { return { generateContent: function (x) { used = mdl._name + (mdl === m.careful ? ' (low)' : ' (minimal)'); return mdl.generateContent(x); } }; });
      return ask(tracked, 0, DRAW_PROMPT + (board ? BOARD : '') + (careful ? CAREFUL : ''), r[1], true, careful ? 30000 : 12000);
    })
      .then(function (resp) {
        var j = JSON.parse(resp.response.text());
        var s = (j.structures || []).map(function (x) {
          // PROTOTYPE: a written condensed formula is turned into a structure by our own code (OrgoDraw.condensedGraph), not by the AI's atom list
          var cg = root.OrgoDraw && x.text && OrgoDraw.condensedGraph ? OrgoDraw.condensedGraph(x.text) : null;
          if (cg) return { smiles: OrgoDraw.graphSmiles(cg.atoms, cg.bonds), style: 'condensed', text: String(x.text) };
          return { smiles: root.OrgoDraw ? OrgoDraw.graphSmiles(x.atoms, x.bonds) : '', style: String(x.style || '').toLowerCase() }; })
          .filter(function (x) { return x.smiles; });
        return { status: 'ok', readable: !!j.readable && s.length > 0, structures: s, seen: String(j.seen || '').slice(0, 80),
          timing: { total: Date.now() - t0, setup: tSetup, model: used } };
      });
    var limit = new Promise(function (_, rej) { timer = setTimeout(function () { rej(new Error('timeout')); }, careful ? 60000 : 45000); });
    return Promise.race([work, limit])
      .then(function (r) { clearTimeout(timer); return r; })
      .catch(function (e) { clearTimeout(timer); return { status: 'unavailable', reason: String(e && (e.code || e.message) || e) }; });
  }

  /* ---------- PROTOTYPE: "Snap anything" (free Orgo-Snap!) ----------
     Gemini names the item, its main organic compound (as SMILES), two fun facts, an eco score and a greener / different
     alternative. RDKit (in ui.js) then checks the SMILES, works out the formula and the functional groups itself – Gemini's
     chemistry is never shown unchecked. known = one of our verified mission items, when the photo is one of them. */
  /* Two steps, so the player waits only for the short one:
     1) identify (with the photo): item + main compound + SMILES – a small answer, a few seconds;
     2) extras (text only, runs while the player does the group quiz): quiz, eco profile, comparison. */
  var freeReady = null;
  function loadFree() {
    if (freeReady) return freeReady;
    freeReady = load().then(function () { return Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-ai.js')]); }).then(function (m) {
      var app = m[0].getApp('orgo-vision'), ai = m[1], S = ai.Schema;
      var aiInst = ai.getAI(app, { backend: new ai.GoogleAIBackend() });
      var idSchema = S.object({ properties: {
        found: S.boolean({ description: 'true for almost every everyday object; false only for purely inorganic objects (metal, glass, ceramic, stone, water, salt) or an unclear photo' }),
        item: S.string({ description: 'What the item is, in at most 6 simple words, e.g. "Bottle of soy sauce"' }),
        known: S.string({ description: 'If the item is one of the listed known items, copy its name exactly; otherwise an empty string' }),
        compound: S.string({ description: 'Common name of the single main organic compound in the item' }),
        smiles: S.string({ description: 'SMILES of that compound (for a polymer: SMILES of its monomer / building block)' }),
        role: S.string({ description: 'One short sentence: what this compound does in the item' }),
        seen: S.string({ description: 'What the photo mainly shows, in at most 6 simple words' })
      } });
      var exSchema = S.object({ properties: {
        tf_statement: S.string({ description: 'A short true-or-false statement about the compound for a quiz (can be true or false)' }),
        tf_answer: S.boolean({ description: 'Whether tf_statement is true' }),
        tf_explain: S.string({ description: 'One or two sentences explaining the answer' }),
        fun: S.array({ items: S.string(), description: '1 or 2 short, true fun facts about the compound' }),
        eco_level: S.string({ description: 'low, medium or high' }),
        eco_text: S.string({ description: 'One or two sentences explaining the eco level' }),
        eco_from: S.string({ description: 'plant, ferment, oil, lab or animal' }),
        eco_decay: S.string({ description: 'days, months, years or centuries' }),
        eco_harm: S.string({ description: 'low, medium or high' }),
        alt_product: S.string({ description: 'A similar product with a different main organic compound, often greener; empty if none' }),
        alt_compound: S.string(), alt_smiles: S.string(),
        alt_eco_level: S.string({ description: 'low, medium or high' }),
        alt_why: S.array({ items: S.string(), description: '2 or 3 short reasons for the difference' })
      } });
      var mk = function (schema) { return ['gemini-3.5-flash-lite', 'gemini-3.5-flash'].map(function (name) {
        return ai.getGenerativeModel(aiInst, { model: name, generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.2 } }); }); };
      return { id: mk(idSchema), ex: mk(exSchema) };
    }).catch(function (e) { freeReady = null; throw e; });
    return freeReady;
  }
  function warmFree() { if (location.protocol === 'file:' || navigator.onLine === false) return; loadFree().then(function () { if (acInst && acGet) return acGet(acInst); }).catch(function () {}); }
  function parseJson(resp) { var t = String(resp.response.text() || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, ''); return JSON.parse(t); }
  function why(e) { return String(e && ((e.code ? e.code + ': ' : '') + (e.message || '')) || e).slice(0, 160); }
  function withLimit(p, ms) {
    var timer, limit = new Promise(function (_, rej) { timer = setTimeout(function () { rej(new Error('timeout (no answer in ' + ms / 1000 + ' s)')); }, ms); });
    return Promise.race([p, limit]).then(function (r) { clearTimeout(timer); return r; }, function (e) { clearTimeout(timer); throw e; });
  }
  function identify(file, knownItems) {
    var prompt = 'School organic chemistry game (SK025). The student photographed an everyday item. Name the item and its single MAIN organic compound ' +
      '(the one that gives the item its job, taste, smell or material) with an accurate SMILES. For plastics, rubber and fibres give the monomer ' +
      '(e.g. styrene, propene, ethene, buta-1,3-diene, BHET for PET, caprolactam for nylon); for cotton, wood and paper give glucose (cellulose). ' +
      'For objects made of several materials (phone, pen, chair, bag, cup, shoe, book) choose the main organic material you can see. ' +
      'Almost everything contains an organic compound: set found = false ONLY for entirely inorganic objects (metal, glass, ceramic, stone, sand, water, salt) or a photo too unclear to tell. ' +
      'Known items – if the photo matches one, copy its exact name into "known", otherwise "": ' + knownItems.join('; ') + '.';
    var work = Promise.all([loadFree(), shrink(file, 640)]).then(function (r) { return ask(r[0].id, 0, prompt, r[1], true, 15000); })
      .then(function (resp) { var j = parseJson(resp); j.status = 'ok'; return j; });
    return withLimit(work, 30000).catch(function (e) { try { console.warn('[Snap anything]', e); } catch (x) {} return { status: 'unavailable', reason: why(e) }; });
  }
  function extras(item, compound, smiles) {
    var prompt = 'School organic chemistry game for 17-year-olds. Item: "' + item + '". Its main organic compound: ' + compound + ' (SMILES ' + smiles + '). ' +
      'Write: a true-or-false quiz statement about the compound (sometimes true, sometimes false) with a short explanation; 1-2 true fun facts; ' +
      'its environmental impact (eco_level low = natural / readily biodegradable / low toxicity; medium = some pollution or persistence; high = from crude oil and does not biodegrade or clearly harmful), ' +
      'where it comes from, how long it takes to break down, and harm to wildlife; and a real similar product with a different main compound to compare (often a greener one), with its SMILES and 2-3 short reasons. ' +
      'Everything must be true and simple.';
    var work = loadFree().then(function (m) {
      var go = function (i) { return m.ex[i].generateContent(prompt).catch(function (e) { if (i + 1 < m.ex.length) return go(i + 1); throw e; }); };
      return go(0);
    }).then(function (resp) { var j = parseJson(resp); j.status = 'ok'; return j; });
    return withLimit(work, 40000).catch(function (e) { return { status: 'unavailable', reason: why(e) }; });
  }

  root.OrgoVision = { identify: identify, extras: extras, warmFree: warmFree, check: check, readDrawing: readDrawing, warm: warm, available: function () { return location.protocol !== 'file:' && navigator.onLine !== false; } };
})(window);
