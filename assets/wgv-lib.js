/* werkgeversverklaring.nl – pdf-logica (vereist pdf-lib).
   Gedeeld door de homepage, de adviseurspagina en de HTML-export voor adviseurs. */
(function (root) {
  'use strict';
  var TITLE = 'Werkgeversverklaring model NHG 2027';
  var nf = new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function parseEur(s) {
    if (s == null) return null;
    s = String(s).replace(/[€\s]/g, '');
    if (!s) return null;
    // NL: punt = duizendtal, komma = decimaal.
    if (s.indexOf(',') > -1) { s = s.replace(/\./g, '').replace(',', '.'); }
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) { s = s.replace(/\./g, ''); }
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  }
  function fmtEur(n) { return n == null ? '' : nf.format(n); }
  function fmtDate(iso) { if (!iso) return ''; var p = iso.split('-'); return p.length === 3 ? p[2] + '-' + p[1] + '-' + p[0] : iso; }

  // Alleen tekens die Helvetica (WinAnsi) kan tonen.
  function safeText(t) {
    return String(t || '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
      .replace(/[^\x20-\x7E\xA0-\xFF€–—•…]/g, '').trim();
  }

  // ---------- Model laden ----------
  var templateBytes = null;
  function b64ToBytes(b64) {
    var bin = atob(b64), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function getTemplate() {
    if (templateBytes) return templateBytes;
    var cfg = root.WGV_CONFIG || {};
    if (cfg.pdfBase64) { templateBytes = b64ToBytes(cfg.pdfBase64); return templateBytes; }
    var res = await fetch(cfg.pdfUrl || 'assets/werkgeversverklaring-nhg-2027.pdf');
    if (!res.ok) throw new Error('Kon het pdf-model niet laden (' + res.status + ').');
    templateBytes = new Uint8Array(await res.arrayBuffer());
    return templateBytes;
  }

  // ---------- Vinkjes ----------
  // Vectorpad: het model gebruikt ZapfDingbats, dat niet elke pdf-viewer goed toont.
  function checkAppearance(doc, w, h) {
    var r = function (n) { return (Math.round(n * 1000) / 1000).toString(); };
    var ops = 'q 0.8615 0.9088 0.9155 rg 0 0 ' + r(w) + ' ' + r(h) + ' re f Q ' +
      'q 0.114 0.149 0.196 RG ' + r(Math.max(w, h) * 0.14) + ' w 1 J 1 j ' +
      r(w * 0.18) + ' ' + r(h * 0.52) + ' m ' + r(w * 0.42) + ' ' + r(h * 0.24) + ' l ' + r(w * 0.84) + ' ' + r(h * 0.8) + ' l S Q';
    return doc.context.register(doc.context.stream(ops, { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, w, h] }));
  }
  function setButton(doc, field, state) {
    var L = root.PDFLib, af = field.acroField, Off = L.PDFName.of('Off');
    var stName = L.PDFName.of(state), any = false;
    af.getWidgets().forEach(function (w) {
      var ap = w.dict.lookup(L.PDFName.of('AP')), n = ap && ap.lookup(L.PDFName.of('N'));
      var has = state !== 'Off' && n && typeof n.has === 'function' && n.has(stName);
      if (has) {
        var rect = w.getRectangle();
        n.set(stName, checkAppearance(doc, rect.width, rect.height));
        var mk = w.dict.lookup(L.PDFName.of('MK'));
        if (mk) mk.set(L.PDFName.of('CA'), L.PDFString.of('4'));
      }
      w.dict.set(L.PDFName.of('AS'), has ? stName : Off);
      if (has) any = true;
    });
    af.dict.set(L.PDFName.of('V'), any ? stName : Off);
  }

  // ---------- Kantoorkop ----------
  function dataUrlBytes(url) { return b64ToBytes(url.split(',')[1]); }
  function hexToRgb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return null;
    var n = parseInt(m[1], 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  function kantoorLines(k) {
    var lines = [];
    var adres = [k.adres, k.postcode].map(safeText).filter(Boolean).join(', ');
    if (adres) lines.push(adres);
    var tel = [k.telefoon ? 'T ' + safeText(k.telefoon) : '', k.email ? 'E ' + safeText(k.email) : ''].filter(Boolean).join('   ');
    if (tel) lines.push(tel);
    if (k.website) lines.push(safeText(String(k.website).replace(/^https?:\/\//i, '').replace(/\/$/, '')));
    return lines;
  }
  function hasKantoor(k) { return !!(k && (safeText(k.naam) || k.logo)); }

  // Verkleint het model naar 90% en zet logo + gegevens bovenaan. Velden schalen mee en blijven invulbaar.
  async function brandDoc(doc, k) {
    var L = root.PDFLib, page = doc.getPage(0), size = page.getSize(), W = size.width, H = size.height;
    var s = 0.9, tx = W * (1 - s) / 2, ty = 10;
    // Alleen de originele inhoud verkleinen; wat we daarna tekenen (de kop) blijft op ware grootte.
    var CN = L.PDFName.of('Contents'), raw = page.node.get(CN), cur = page.node.lookup(CN), refs = [];
    if (cur instanceof L.PDFArray) { for (var i = 0; i < cur.size(); i++) refs.push(cur.get(i)); } else if (raw) refs.push(raw);
    var num = function (n) { return (Math.round(n * 10000) / 10000).toString(); };
    var start = doc.context.register(doc.context.stream('q ' + num(s) + ' 0 0 ' + num(s) + ' ' + num(tx) + ' ' + num(ty) + ' cm\n'));
    var end = doc.context.register(doc.context.stream('Q\n'));
    page.node.set(CN, doc.context.obj([start].concat(refs, [end])));
    doc.getForm().getFields().forEach(function (fl) {
      fl.acroField.getWidgets().forEach(function (w) {
        var r = w.getRectangle();
        w.setRectangle({ x: r.x * s + tx, y: r.y * s + ty, width: r.width * s, height: r.height * s });
      });
    });
    var left = 27 * s + tx, right = (W - 27) * s + tx, top = H - 12, bottom = ty + H * s + 10;
    var ink = L.rgb(0.114, 0.149, 0.196), grey = L.rgb(0.34, 0.38, 0.43);
    var font = await doc.embedFont(L.StandardFonts.Helvetica), bold = await doc.embedFont(L.StandardFonts.HelveticaBold);

    if (k.logo) {
      try {
        var img = /^data:image\/jpe?g/i.test(k.logo) ? await doc.embedJpg(dataUrlBytes(k.logo)) : await doc.embedPng(dataUrlBytes(k.logo));
        var maxW = 180, maxH = top - bottom - 4, sc = Math.min(maxW / img.width, maxH / img.height);
        var iw = img.width * sc, ih = img.height * sc;
        page.drawImage(img, { x: left, y: bottom + (top - bottom - ih) / 2, width: iw, height: ih });
      } catch (e) { console.warn('Logo kon niet in de pdf', e); }
    }
    var naam = safeText(k.naam), lines = kantoorLines(k), y = top - 10;
    if (naam) {
      var ns = Math.min(10.5, 260 / Math.max(bold.widthOfTextAtSize(naam, 1), 0.01));
      page.drawText(naam, { x: right - bold.widthOfTextAtSize(naam, ns), y: y, size: ns, font: bold, color: ink });
      y -= 12;
    }
    lines.forEach(function (t) {
      var ts = Math.min(7.8, 260 / Math.max(font.widthOfTextAtSize(t, 1), 0.01));
      page.drawText(t, { x: right - font.widthOfTextAtSize(t, ts), y: y, size: ts, font: font, color: grey });
      y -= 10;
    });
    var acc = hexToRgb(k.accent) || [1, 0.804, 0];
    page.drawRectangle({ x: left, y: bottom - 6, width: right - left, height: 1.6, color: L.rgb(acc[0], acc[1], acc[2]) });
  }

  // ---------- Pdf maken ----------
  // pdf-lib pas laden wanneer er een pdf gemaakt wordt (snellere eerste paginaweergave).
  var libPromise = null;
  function loadPdfLib() {
    if (root.PDFLib) return Promise.resolve();
    if (!libPromise) libPromise = new Promise(function (ok, fail) {
      var sc = document.createElement('script');
      sc.src = (root.WGV_CONFIG || {}).pdfLibUrl || 'vendor/pdf-lib.min.js';
      sc.onload = function () { ok(); };
      sc.onerror = function () { libPromise = null; fail(new Error('Kon pdf-lib niet laden.')); };
      document.head.appendChild(sc);
    });
    return libPromise;
  }
  async function buildPdf(data, opts) {
    await loadPdfLib();
    var L = root.PDFLib; opts = opts || {};
    data = data || { text: {}, btn: {} };
    var doc = await L.PDFDocument.load(await getTemplate());
    var kantoor = opts.kantoor !== undefined ? opts.kantoor : (root.WGV_CONFIG || {}).kantoor;
    if (hasKantoor(kantoor)) await brandDoc(doc, kantoor);
    var f = doc.getForm();
    var font = await doc.embedFont(L.StandardFonts.Helvetica);
    Object.keys(data.text || {}).forEach(function (name) {
      var fld; try { fld = f.getTextField(name); } catch (e) { console.warn('Veld ontbreekt', name); return; }
      var v = safeText(data.text[name]);
      var max = fld.getMaxLength(); if (max && v.length > max) v = v.slice(0, max);
      fld.setText(v || undefined);
      if (v) {
        var rc = fld.acroField.getWidgets()[0].getRectangle();
        var size = Math.min(9.5, rc.height * 0.72, (rc.width - 4) / Math.max(font.widthOfTextAtSize(v, 1), 0.01));
        fld.setFontSize(Math.max(5, Math.floor(size * 10) / 10));
      }
    });
    Object.keys(data.btn || {}).forEach(function (name) {
      var fld; try { fld = f.getField(name); } catch (e) { console.warn('Veld ontbreekt', name); return; }
      setButton(doc, fld, data.btn[name]);
    });
    f.updateFieldAppearances(font);
    var wn = data.text && data.text['Naam werknemer 3'];
    doc.setTitle(safeText(docName(wn)));
    doc.setProducer('werkgeversverklaring.nl'); doc.setCreator('werkgeversverklaring.nl');
    return doc.save();
  }

  function slug(t) {
    return String(t || '').trim().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  function todayNl(d) {
    d = d || new Date();
    return String(d.getDate()).padStart(2, '0') + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + d.getFullYear();
  }
  // Naam van de download: 'Werkgeversverklaring model NHG 2027 - [klant - ]dd-mm-jjjj'
  function docName(naam) {
    var n = String(naam || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
    return TITLE + (n ? ' - ' + n : '') + ' - ' + todayNl();
  }
  // Bestandsnaam zonder accenten: browsers weigeren soms niet-ASCII tekens in een downloadnaam.
  function pdfName(naam) {
    return docName(naam).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '') + '.pdf';
  }
  function download(bytes, name, type) {
    var blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type: type || 'application/pdf' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }
  function escapeHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  root.WGV = {
    parseEur: parseEur, fmtEur: fmtEur, fmtDate: fmtDate, safeText: safeText, nf: nf,
    loadPdfLib: loadPdfLib, getTemplate: getTemplate, buildPdf: buildPdf, hasKantoor: hasKantoor, kantoorLines: kantoorLines,
    TITLE: TITLE, pdfName: pdfName, docName: docName, todayNl: todayNl, slug: slug, download: download, escapeHtml: escapeHtml
  };
})(window);
