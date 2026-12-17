/* Setzt die eingetragenen Werte und die Unterschrift in das Erklärungs-PDF.
   Läuft im Browser (window.Stempel) und in Node (require) mit derselben Rechnung.
   felder: aus felder.json (o = Abstand der Linien-Unterkante vom oberen Rand, in Punkten). */
(function (g) {
  var TINTE = [0.043, 0.047, 0.063];

  function passend(font, text, groesse, breite) {
    var s = groesse;
    while (s > 8 && font.widthOfTextAtSize(text, s) > breite) s -= 0.25;
    return s;
  }

  // L = PDFLib, doc = PDFDocument, font = eingebettete Schrift,
  // werte = { ort: 'Hamburg, 17.12.2026', druck: '…', … }, zug = { bild: PDFImage, b, h } oder null
  function stempeln(L, doc, font, felder, werte, zug) {
    var seiten = doc.getPages(), farbe = L.rgb(TINTE[0], TINTE[1], TINTE[2]);
    Object.keys(werte).forEach(function (k) {
      var f = felder[k], t = (werte[k] || '').trim();
      if (!f || !t) return;
      var s = seiten[f.seite], H = s.getHeight();
      var gr = passend(font, t, 12.75, f.b - 2);
      s.drawText(t, { x: f.x, y: H - f.o + 7, size: gr, font: font, color: farbe });
    });
    if (zug && felder.unterschrift) {
      var u = felder.unterschrift, s = seiten[u.seite], H = s.getHeight();
      var maxB = u.b - 6, maxH = u.h + 10;
      var m = Math.min(maxB / zug.b, maxH / zug.h);
      s.drawImage(zug.bild, { x: u.x + 2, y: H - u.o + 3, width: zug.b * m, height: zug.h * m });
    }
  }

  // Vor dem Stempeln: Zeichen, die die Schrift nicht hat, und Werte, die auch klein nicht auf ihre Linie passen.
  // Gibt [{ f: 'anschrift', art: 'zeichen', zeichen: ['Ł'] } | { f, art: 'lang' }] zurück, leer = alles passt.
  function pruefen(font, felder, werte) {
    var da = {}, aus = [];
    font.getCharacterSet().forEach(function (c) { da[c] = 1; });
    Object.keys(werte).forEach(function (k) {
      var f = felder[k], t = (werte[k] || '').trim();
      if (!f || !t) return;
      var fehlt = [];
      Array.from(t).forEach(function (c) { var cp = c.codePointAt(0); if (cp > 32 && !da[cp] && fehlt.indexOf(c) < 0) fehlt.push(c); });
      if (fehlt.length) aus.push({ f: k, art: 'zeichen', zeichen: fehlt });
      else if (font.widthOfTextAtSize(t, 8) > f.b - 2) aus.push({ f: k, art: 'lang' });
    });
    return aus;
  }

  var Stempel = { stempeln: stempeln, pruefen: pruefen };
  if (typeof module !== 'undefined' && module.exports) module.exports = Stempel;
  else g.Stempel = Stempel;
})(this);
