/* Online unterschreiben: Felder auf dem Blatt ausfüllen, mit Finger oder Maus unterschreiben,
   daraus entsteht das unterschriebene PDF (im Browser, ohne Server), das der Kunde zurückschickt. */
(function () {
  var B = document.body, SLUG = B.dataset.slug;
  if (!SLUG || !document.getElementById('senden')) return;
  var MAIL = 'robert@tasty-studios.de';
  var EN = document.documentElement.lang === 'en';
  var T = EN ? {
    hilfe: { ort: 'Place', druck: 'First and last name, position', aus: 'Leave empty if none' },
    aus: 'Excluded content', hier: 'Sign here', weg: 'Clear', zug: 'Signature with finger or mouse',
    namen: { name: 'Name of the business', ort: 'Place', druck: 'Name in block letters', unterschrift: 'Signature' },
    fehlt: 'Please fill in: ', kaputt: 'The PDF could not be created just now. Please try again or print the PDF above.',
    titel: 'Declaration of Consent ', unter: ' (signed ', datei: 'consent-', signiert: '-signed.pdf',
    teilen: ', signed. Please send to ', anhang: 'Please attach the PDF you just saved: ',
    felder: { name: 'Name', kontakt: 'Contact person', anschrift: 'Address', aus: 'Excluded content', ort: 'Place', druck: 'Name in block letters' },
    lang: 'Does not fit on the line: ', kuerzen: '. Please shorten it or continue on the next line.',
    zeichen: 'The PDF cannot show these characters: ', ersetzen: '. Please use plain letters instead, for example '
  } : {
    hilfe: { ort: 'Ort', druck: 'Vorname Nachname, Funktion', aus: 'Leer lassen, wenn keine' },
    aus: 'Ausgenommene Inhalte', hier: 'Hier unterschreiben', weg: 'Löschen', zug: 'Unterschrift mit Finger oder Maus',
    namen: { name: 'Name des Betriebs', ort: 'Ort', druck: 'Name in Druckschrift', unterschrift: 'Unterschrift' },
    fehlt: 'Bitte noch ausfüllen: ', kaputt: 'Das PDF konnte gerade nicht erstellt werden. Bitte noch einmal versuchen oder das PDF oben ausdrucken.',
    titel: 'Einverständniserklärung ', unter: ' (unterschrieben ', datei: 'einverstaendnis-', signiert: '-unterschrieben.pdf',
    teilen: ', unterschrieben. Bitte an ', anhang: 'Bitte das eben gespeicherte PDF anhängen: ',
    felder: { name: 'Name', kontakt: 'Ansprechperson', anschrift: 'Anschrift', aus: 'Ausgenommene Inhalte', ort: 'Ort', druck: 'Name in Druckschrift' },
    lang: 'Passt nicht auf die Linie: ', kuerzen: '. Bitte kürzen oder auf der nächsten Zeile weiterschreiben.',
    zeichen: 'Diese Zeichen kann das PDF nicht darstellen: ', ersetzen: '. Bitte durch einfache Buchstaben ersetzen, zum Beispiel '
  };
  var MONATE = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var heute = new Date(), DATUM = EN ? heute.getDate() + ' ' + MONATE[heute.getMonth()] + ' ' + heute.getFullYear()
    : ('0' + heute.getDate()).slice(-2) + '.' + ('0' + (heute.getMonth() + 1)).slice(-2) + '.' + heute.getFullYear();
  var PFLICHT = ['name', 'ort', 'druck'];
  var HILFE = T.hilfe;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var box = $('#senden'), fehler = $('.senden__fehler', box), fertig = $('.senden__fertig', box);
  var kErstellen = $('[data-tat=erstellen]', box), kSenden = $('[data-tat=senden]', box), kLaden = $('[data-tat=laden]', box);

  /* ---- Eingabefelder auf die leeren Linien ---- */
  var ein = {};
  document.querySelectorAll('[data-f]').forEach(function (z) {
    var f = z.dataset.f;
    if (f === 'unterschrift') return;
    var feld = z.closest('.feld'), k = feld && $('.feld__k', feld);
    var i = document.createElement('input');
    i.className = 'ein'; i.type = 'text'; i.autocomplete = 'off';
    i.setAttribute('aria-label', (k && k.textContent.trim()) || T.aus);
    if (HILFE[f]) i.placeholder = HILFE[f];
    if (f === 'name') i.autocomplete = 'organization';
    z.appendChild(i);
    if (f === 'ort') {
      var d = document.createElement('span'); d.className = 'ein__datum'; d.textContent = ', ' + DATUM; z.appendChild(d);
      // Platz für das Datum so breit, wie es wirklich ist (englisch länger als deutsch)
      var platz = (function (i, d) { return function () { if (d.offsetWidth) i.style.paddingRight = (d.offsetWidth + 10) + 'px'; }; })(i, d);
      platz(); if (document.fonts) document.fonts.ready.then(platz); window.addEventListener('resize', platz);
    }
    ein[f] = i;
    i.addEventListener('input', function () { feld && feld.classList.remove('fehlt'); veraltet(); });
    i.addEventListener('focus', vorladen, { once: true });
  });

  /* ---- Unterschriftsfeld ---- */
  var zf = $('[data-f=unterschrift]'), cv = document.createElement('canvas'), cx = cv.getContext('2d');
  cv.className = 'zug';
  var hinweis = document.createElement('span'); hinweis.className = 'zug__hinweis'; hinweis.textContent = T.hier;
  var weg = document.createElement('button'); weg.type = 'button'; weg.className = 'zug__weg'; weg.textContent = T.weg; weg.hidden = true;
  zf.appendChild(cv); zf.appendChild(hinweis); zf.appendChild(weg);
  zf.setAttribute('aria-label', T.zug);
  var striche = [], aktiv = null;

  function groesse() {
    var r = zf.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
    cx.setTransform(d, 0, 0, d, 0, 0); malen();
  }
  function strich(c, s, ox, oy, m) {
    c.beginPath();
    c.moveTo((s[0].x - ox) * m, (s[0].y - oy) * m);
    if (s.length === 1) c.lineTo((s[0].x - ox) * m + 0.1, (s[0].y - oy) * m);
    for (var i = 1; i < s.length - 1; i++) {
      var mx = (s[i].x + s[i + 1].x) / 2, my = (s[i].y + s[i + 1].y) / 2;
      c.quadraticCurveTo((s[i].x - ox) * m, (s[i].y - oy) * m, (mx - ox) * m, (my - oy) * m);
    }
    if (s.length > 1) { var l = s[s.length - 1]; c.lineTo((l.x - ox) * m, (l.y - oy) * m); }
    c.stroke();
  }
  function stil(c, m) { c.lineWidth = 2.3 * m; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#0b0c10'; }
  function malen() {
    cx.clearRect(0, 0, cv.width, cv.height); stil(cx, 1);
    striche.forEach(function (s) { strich(cx, s, 0, 0, 1); });
    hinweis.hidden = striche.length > 0; weg.hidden = striche.length === 0;
  }
  function punkt(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  cv.addEventListener('pointerdown', function (e) {
    e.preventDefault(); vorladen(); cv.setPointerCapture(e.pointerId);
    aktiv = [punkt(e)]; striche.push(aktiv); zf.closest('.feld').classList.remove('fehlt'); malen(); veraltet();
  });
  cv.addEventListener('pointermove', function (e) {
    if (!aktiv) return;
    var ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    (ev.length ? ev : [e]).forEach(function (x) { aktiv.push(punkt(x)); });
    malen();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { cv.addEventListener(t, function () { aktiv = null; }); });
  weg.addEventListener('click', function () { striche = []; malen(); veraltet(); });
  window.addEventListener('resize', function () {
    var alt = cv.getBoundingClientRect().width; groesse();
    var neu = cv.getBoundingClientRect().width;
    if (alt && neu && alt !== neu) { var m = neu / alt; striche.forEach(function (s) { s.forEach(function (p) { p.x *= m; p.y *= m; }); }); malen(); }
  });
  groesse();

  // Unterschrift als freigestelltes PNG (nur der gezeichnete Bereich, dreifach aufgelöst)
  function zugBild() {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    striche.forEach(function (s) { s.forEach(function (p) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }); });
    var rand = 4, m = 3; x0 -= rand; y0 -= rand; x1 += rand; y1 += rand;
    var c = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * m); c.height = Math.ceil((y1 - y0) * m);
    var g = c.getContext('2d'); stil(g, m);
    striche.forEach(function (s) { strich(g, s, x0, y0, m); });
    return new Promise(function (ok) { c.toBlob(function (b) { b.arrayBuffer().then(function (a) { ok({ daten: a, b: x1 - x0, h: y1 - y0 }); }); }, 'image/png'); });
  }

  /* ---- Bausteine erst laden, wenn jemand anfängt ---- */
  var bereit = null;
  function skript(src) { return new Promise(function (ok, nein) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { nein(new Error(src)); }; document.head.appendChild(s); }); }
  function holen(u, art) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r[art](); }); }
  function vorladen() {
    if (bereit) return bereit;
    bereit = Promise.all([
      skript('../assets/pdf/pdf-lib.min.js').then(function () { return skript('../assets/pdf/fontkit.umd.min.js'); }).then(function () { return skript('../assets/pdf/stempel.js'); }),
      holen('../assets/pdf/felder.json', 'json'),
      holen('einverstaendnis-' + SLUG + '.pdf', 'arrayBuffer'),
      holen('../assets/pdf/InstrumentSans-Medium.ttf', 'arrayBuffer')
    ]).then(function (r) { return { felder: r[1][SLUG], pdf: r[2], schrift: r[3] }; });
    bereit.catch(function () { bereit = null; });
    return bereit;
  }

  /* ---- Prüfen, PDF bauen, senden ---- */
  var datei = null, url = null, lauf = 0;
  function veraltet() { lauf++; if (!fehler.hidden && fehler.textContent) zeigeFehler(''); if (!datei) return; datei = null; fertig.hidden = true; kErstellen.hidden = false; }
  function zeigeFehler(t) { fehler.textContent = t; fehler.hidden = !t; }
  function pruefen() {
    var fehlt = [];
    PFLICHT.forEach(function (f) { if (ein[f] && !ein[f].value.trim()) { ein[f].closest('.feld').classList.add('fehlt'); fehlt.push(f); } });
    if (!striche.length) { zf.closest('.feld').classList.add('fehlt'); fehlt.push('unterschrift'); }
    if (fehlt.length) {
      var namen = T.namen;
      zeigeFehler(T.fehlt + fehlt.map(function (f) { return namen[f]; }).join(', ') + '.');
      var erstes = fehlt[0] === 'unterschrift' ? zf : ein[fehlt[0]];
      erstes.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (erstes.focus && fehlt[0] !== 'unterschrift') erstes.focus({ preventScroll: true });
      return false;
    }
    zeigeFehler(''); return true;
  }
  function dateiname() {
    var n = SLUG;
    if (SLUG === 'vorlage' && ein.name) n = ein.name.value.trim().toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'betrieb';
    return T.datei + n + T.signiert;
  }
  function haus() { return (SLUG === 'vorlage' && ein.name) ? ein.name.value.trim() : B.dataset.haus; }

  function feldVon(f) { var e = ein[f]; return e && e.closest('.feld'); }
  function grund(f) { return T.felder[f.replace(/\d+$/, '')] || f; }
  function einfach(c) { var m = { 'Ł': 'L', 'ł': 'l', 'Đ': 'D', 'đ': 'd', 'Ħ': 'H', 'ħ': 'h' }; return m[c] || c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  kErstellen.addEventListener('click', function () {
    if (!pruefen()) return;
    var start = lauf;
    kErstellen.setAttribute('aria-busy', 'true');
    Promise.all([vorladen(), zugBild()]).then(function (r) {
      var g = r[0], z = r[1], L = window.PDFLib;
      return L.PDFDocument.load(g.pdf).then(function (doc) {
        doc.registerFontkit(window.fontkit);
        return Promise.all([doc.embedFont(g.schrift, { subset: true }), doc.embedPng(z.daten)]).then(function (e) {
          var werte = {};
          Object.keys(ein).forEach(function (f) { werte[f] = ein[f].value; });
          werte.ort = ein.ort.value.trim() + ', ' + DATUM;
          var probleme = Stempel.pruefen(e[0], g.felder, werte);
          if (probleme.length) throw { probleme: probleme };
          Stempel.stempeln(L, doc, e[0], g.felder, werte, { bild: e[1], b: z.b, h: z.h });
          doc.setTitle(T.titel + haus() + T.unter + DATUM + ')');
          doc.setAuthor(ein.druck.value.trim()); doc.setCreator('Tasty Studios');
          return doc.save();
        });
      });
    }).then(function (bytes) {
      if (start !== lauf) return;   // während des Erstellens geändert: dieses PDF nicht anbieten
      datei = new File([bytes], dateiname(), { type: 'application/pdf' });
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(datei);
      kLaden.href = url; kLaden.setAttribute('download', datei.name);
      kErstellen.hidden = true; fertig.hidden = false;
      fertig.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }).catch(function (err) {
      if (start !== lauf) return;
      if (err && err.probleme) {
        var lang = [], zeichen = [];
        err.probleme.forEach(function (p) {
          var fe = feldVon(p.f); if (fe) fe.classList.add('fehlt');
          if (p.art === 'lang') { if (lang.indexOf(grund(p.f)) < 0) lang.push(grund(p.f)); }
          else p.zeichen.forEach(function (c) { if (zeichen.indexOf(c) < 0) zeichen.push(c); });
        });
        var t = [];
        if (lang.length) t.push(T.lang + lang.join(', ') + T.kuerzen);
        if (zeichen.length) t.push(T.zeichen + zeichen.join(' ') + T.ersetzen + zeichen.map(function (c) { return c + ' → ' + (einfach(c) || '?'); }).join(', ') + '.');
        zeigeFehler(t.join(' '));
        var erstes = feldVon(err.probleme[0].f); if (erstes) erstes.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      zeigeFehler(T.kaputt);
    }).then(function () { kErstellen.removeAttribute('aria-busy'); });
  });

  kSenden.addEventListener('click', function () {
    if (!datei) return;
    var betreff = T.titel + haus();
    if (navigator.canShare && navigator.canShare({ files: [datei] })) {
      navigator.share({ files: [datei], title: betreff, text: betreff + T.teilen + MAIL + '.' }).catch(function () {});
      return;
    }
    kLaden.click();
    setTimeout(function () {
      location.href = 'mailto:' + MAIL + '?subject=' + encodeURIComponent(betreff) + '&body=' + encodeURIComponent(T.anhang + datei.name);
    }, 400);
  });
})();
