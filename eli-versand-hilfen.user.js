// ==UserScript==
// @name         ELI Pralinen - Versand-Hilfen in Shopify-Bestellungen
// @namespace    https://eli-pralinen.de
// @version      1.11.4
// @description  Versand-Hilfen: Mengenfarben, Zoll-, Kukus-, Notiz-, Gratis-Praline-Balken, Set-Farben, Versandkarton-Empfehlung (Kleinpaket und Paket), Lieferadresse-Name hervorgehoben, Hinweisbox in der Bestelluebersicht.
// @match        https://admin.shopify.com/store/*
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/elipralinen-crypto/eli-versand-hilfen/main/eli-versand-hilfen.user.js
// @downloadURL  https://raw.githubusercontent.com/elipralinen-crypto/eli-versand-hilfen/main/eli-versand-hilfen.user.js
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // Shopify zeigt die Menge seit Dez. 2026 als Polaris-Tag statt s-chip
  var QTY_SEL = 's-chip, [class*="_HideWhenPrinting"] .Polaris-Tag';

  // Shopify verschachtelt _FocusContainer: nur eigene Badges der Zeile anfassen,
  // sonst entfernt die äußere Zeile das Badge der inneren -> Endlosschleife (Flackern)
  function ownBadge(row, sel) {
    var list = row.querySelectorAll(sel);
    for (var i = 0; i < list.length; i++) {
      if (list[i].closest('[class*="_FocusContainer"]') === row) return list[i];
    }
    return null;
  }

  var COLORS = { 2: ['#1d4ed8', '#ffffff'], 3: ['#dc2626', '#ffffff'] };
  var HIGH = ['#facc15', '#111111']; // ab 4

  function paintQuantities() {
    document.querySelectorAll(QTY_SEL).forEach(function (chip) {
      var raw = (chip.textContent || '').trim();
      var q = parseInt(raw, 10);
      if (!Number.isInteger(q) || String(q) !== raw) return;

      var wrap = chip.closest('[class*="_HideWhenPrinting"]');
      var box = wrap && wrap.parentElement;
      var times = box && box.previousElementSibling;
      if (!times || times.textContent.trim() !== '×') return;

      var tag = box.querySelector('.eli-qty');
      if (!tag) {
        tag = document.createElement('span');
        tag.className = 'eli-qty';
        wrap.appendChild(tag);
      }
      if (tag.dataset.q === String(q)) return; // schon erledigt
      tag.dataset.q = String(q);

      var row = chip.closest('[class*="_FocusContainer"]');

      if (q < 2) {
        chip.style.display = '';
        tag.style.display = 'none';
        if (row) row.style.boxShadow = '';
        return;
      }

      var c = q >= 4 ? HIGH : COLORS[q];
      chip.style.display = 'none';
      tag.textContent = q;
      Object.assign(tag.style, {
        display: 'inline-block',
        background: c[0],
        color: c[1],
        fontWeight: '800',
        fontSize: q >= 4 ? '20px' : '17px',
        lineHeight: '1',
        padding: q >= 4 ? '6px 12px' : '5px 10px',
        borderRadius: '8px',
        border: q >= 4 ? '3px solid #111' : '2px solid ' + c[0],
        minWidth: '28px',
        textAlign: 'center'
      });
      if (row) row.style.boxShadow = 'inset 6px 0 0 ' + c[0];
    });
  }

  var EU = {
    'Deutschland': 1, 'Österreich': 1, 'Frankreich': 1, 'Spanien': 1, 'Italien': 1,
    'Niederlande': 1, 'Belgien': 1, 'Luxemburg': 1, 'Dänemark': 1, 'Schweden': 1,
    'Finnland': 1, 'Irland': 1, 'Portugal': 1, 'Griechenland': 1, 'Polen': 1,
    'Tschechien': 1, 'Slowakei': 1, 'Ungarn': 1, 'Slowenien': 1, 'Kroatien': 1,
    'Rumänien': 1, 'Bulgarien': 1, 'Estland': 1, 'Lettland': 1, 'Litauen': 1,
    'Malta': 1, 'Zypern': 1
  };

  function section(heading) {
    return document.querySelector('s-internal-section[heading="' + heading + '"]');
  }

  function shippingSection() {
    return document.querySelector('s-internal-section[heading^="Liefer"]');
  }

  function leafTexts(root) {
    if (!root) return [];
    return Array.prototype.slice.call(root.querySelectorAll('*'))
      .filter(function (e) { return e.children.length === 0 && e.textContent.trim(); })
      .map(function (e) { return e.textContent.trim(); });
  }

  function paintZollBanner() {
    var page = document.querySelector('s-internal-page');
    var main = page && page.querySelector(':scope > div:not([slot])');
    if (!main) return;

    var bar = main.querySelector(':scope > .eli-zoll');

    var addr = shippingSection();
    var blocks = addr ? addr.querySelectorAll(':scope > div') : [];
    var lines = leafTexts(blocks[blocks.length - 1]).filter(function (t) {
      return !/^Adresse\b/i.test(t);
    });
    var country = lines.length ? lines[lines.length - 1] : '';

    var tags = leafTexts(section('Tags')).map(function (t) { return t.toLowerCase(); });
    var hasTag = tags.indexOf('zoll') !== -1;
    var nonEU = !!country && !EU[country];

    if (!(hasTag || nonEU)) { if (bar) bar.remove(); return; }

    var text = '⚠ ZOLL: ' + (country || 'Nicht-EU') + ' – Zollerklärung beilegen';
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'eli-zoll';
      Object.assign(bar.style, {
        background: '#b91c1c', color: '#ffffff', fontWeight: '800', fontSize: '22px',
        lineHeight: '1.2', padding: '16px 22px', borderRadius: '12px',
        margin: '0 0 16px 0', border: '3px solid #7f1d1d'
      });
      main.insertBefore(bar, main.firstChild);
    }
    if (bar.textContent !== text) bar.textContent = text;
  }

  function paintKukusBanner() {
    var page = document.querySelector('s-internal-page');
    var main = page && page.querySelector(':scope > div:not([slot])');
    if (!main) return;

    var bar = main.querySelector(':scope > .eli-kukus');

    var hasKukus = Array.prototype.slice.call(main.querySelectorAll('s-internal-heading s-internal-link'))
      .some(function (e) { return /kukus\s*garden/i.test(e.textContent); });

    if (!hasKukus) { if (bar) bar.remove(); return; }

    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'eli-kukus';
      Object.assign(bar.style, {
        background: '#047857', color: '#ffffff', fontWeight: '800', fontSize: '22px',
        lineHeight: '1.2', padding: '16px 22px', borderRadius: '12px',
        margin: '0 0 16px 0', border: '3px solid #064e3b'
      });
      bar.textContent = '📄 KUKUS GARDEN: Extra-Flyer beilegen';
      var zoll = main.querySelector(':scope > .eli-zoll');
      main.insertBefore(bar, zoll ? zoll.nextSibling : main.firstChild);
    }
  }

  function totalItems(main) {
    var sum = 0, gift = 0, found = false;
    Array.prototype.slice.call(main.querySelectorAll(QTY_SEL)).forEach(function (chip) {
      var raw = (chip.textContent || '').trim();
      var q = parseInt(raw, 10);
      if (!Number.isInteger(q) || String(q) !== raw) return;
      var wrap = chip.closest('[class*="_HideWhenPrinting"]');
      var box = wrap && wrap.parentElement;
      var times = box && box.previousElementSibling;
      if (!times || times.textContent.trim() !== '×') return;
      found = true; sum += q;
      var row = chip.closest('[class*="_FocusContainer"]');
      var link = row && row.querySelector('s-internal-heading s-internal-link');
      if (link && /gratis/i.test(link.textContent)) gift += q;
    });

    var total = found ? sum : 0;
    var texts = leafTexts(main);
    for (var i = 0; i < texts.length; i++) {
      var m = /^(\d+)\s+Artikel$/.exec(texts[i]);
      if (m) { total = parseInt(m[1], 10); break; }
    }
    return { total: total, gift: Math.min(gift, total) };
  }

  function paintTotalBar() {
    var page = document.querySelector('s-internal-page');
    var main = page && page.querySelector(':scope > div:not([slot])');
    if (!main) return;

    var bar = main.querySelector(':scope > .eli-total');
    var t = totalItems(main);
    if (!t.total) { if (bar) bar.remove(); return; }

    var paid = t.total - t.gift;
    var text = '📦 Gesamt: ' + paid + ' Artikel';
    if (t.gift > 0 && !isAkOnly(orderLines(main))) text += ' + 1 Gratis-Praline';
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'eli-total';
      Object.assign(bar.style, {
        background: '#1f2937', color: '#ffffff', fontWeight: '800', fontSize: '20px',
        lineHeight: '1.2', padding: '12px 22px', borderRadius: '12px',
        margin: '0 0 16px 0', border: '3px solid #111827'
      });
    }
    if (bar.parentNode !== main) main.insertBefore(bar, main.firstChild); // Reihenfolge: arrangeBars()
    if (bar.textContent !== text) bar.textContent = text;
  }

  var SIZES = {
    '06': null,
    '12': ['12er', '#16a34a', '#ffffff'],
    '24': ['24er', '#dc2626', '#ffffff'],
    '48': ['48er', '#facc15', '#111111']
  };
  function paintSizes() {
    document.querySelectorAll('[class*="_FocusContainer"]').forEach(function (row) {
      var link = row.querySelector('s-internal-heading s-internal-link');
      if (!link) return;
      var sku = '';
      var leaves = row.querySelectorAll('s-internal-paragraph');
      for (var i = 0; i < leaves.length; i++) {
        var t = (leaves[i].textContent || '').trim();
        if (/^ELI-.+-(06|12|24|48)$/.test(t)) { sku = t; break; }
      }
      if (!sku) { // Fallback: Variante (z. B. "12er"), falls Shopify die SKU nicht anzeigt
        var vtags = row.querySelectorAll('.Polaris-Tag, s-chip');
        for (var j = 0; j < vtags.length; j++) {
          var vm = /^(6|12|24|48)er\b/.exec((vtags[j].textContent || '').trim());
          if (vm) { sku = 'X-' + ('0' + vm[1]).slice(-2); break; }
        }
      }
      // Fix 1.11.4: Aeussere _FocusContainer-Zeilen finden den Link der inneren Zeile.
      // Sie duerfen kein Badge anlegen, sonst entsteht pro Durchlauf ein neues Badge (Endlosschleife).
      if (link.closest('[class*="_FocusContainer"]') !== row) return;
      var heading = link.closest('s-internal-heading');
      var badge = ownBadge(row, '.eli-size');
      var info = sku ? SIZES[sku.slice(-2)] : null;
      if (!info || !heading) { if (badge) badge.remove(); return; }
      var deluxe = /deluxe/i.test(link.textContent || '');
      var label = info[0] + (deluxe ? ' DELUXE' : '');
      if (badge && badge.dataset.key === label) return;
      if (!badge) {
        badge = document.createElement('div');
        badge.className = 'eli-size';
        heading.parentNode.insertBefore(badge, heading.nextSibling);
      }
      badge.dataset.key = label;
      badge.textContent = label;
      Object.assign(badge.style, { display: 'inline-block', background: info[1], color: info[2], fontWeight: '800', fontSize: '18px', lineHeight: '1', padding: '6px 12px', borderRadius: '8px', margin: '4px 0', alignSelf: 'flex-start', width: 'fit-content' });
    });
  }

  function paintNoteBar() {
    var page = document.querySelector('s-internal-page');
    var main = page && page.querySelector(':scope > div:not([slot])');
    if (!main) return;
    var bar = main.querySelector(':scope > .eli-note');
    var sec = section('Notizen');
    var copy = sec && sec.querySelector('[class*="_NotesCopy"]');
    var note = copy ? (copy.innerText || copy.textContent || '').replace(/\s+\n/g, '\n').trim() : '';
    if (!note) { if (bar) bar.remove(); return; }
    var stop = /nicht\s+versenden|\bstopp?\b|\bhalt\b/i.test(note);
    var key = (stop ? 'S|' : 'N|') + note;
    if (bar && bar.dataset.key === key) return;
    if (bar) bar.remove();
    bar = document.createElement('div');
    bar.className = 'eli-note';
    bar.dataset.key = key;
    bar.dataset.stop = stop ? '1' : '0';
    var label = document.createElement('div');
    var text = document.createElement('div');
    label.textContent = stop ? '🛑 STOPP – NICHT VERSENDEN' : '📝 NOTIZ ZUR BESTELLUNG';
    text.textContent = note;
    Object.assign(label.style, { fontWeight: '800', fontSize: '15px', letterSpacing: '0.5px', marginBottom: '6px' });
    Object.assign(text.style, { fontWeight: '800', fontSize: '22px', lineHeight: '1.3', whiteSpace: 'pre-wrap' });
    if (stop) {
      Object.assign(bar.style, { background: 'repeating-linear-gradient(45deg,#facc15,#facc15 14px,#111111 14px,#111111 28px)', padding: '8px', borderRadius: '12px', margin: '0 0 16px 0' });
      var inner = document.createElement('div');
      Object.assign(inner.style, { background: '#111111', color: '#facc15', padding: '14px 18px', borderRadius: '8px' });
      inner.appendChild(label); inner.appendChild(text);
      bar.appendChild(inner);
    } else {
      Object.assign(bar.style, { background: '#facc15', color: '#111111', padding: '16px 22px', borderRadius: '12px', margin: '0 0 16px 0', border: '3px solid #a16207' });
      bar.appendChild(label); bar.appendChild(text);
    }
    main.insertBefore(bar, main.firstChild);
  }

  function orderLines(main) {
    var out = [];
    Array.prototype.slice.call(main.querySelectorAll(QTY_SEL)).forEach(function (chip) {
      var raw = (chip.textContent || '').trim();
      var q = parseInt(raw, 10);
      if (!Number.isInteger(q) || String(q) !== raw) return;
      var wrap = chip.closest('[class*="_HideWhenPrinting"]');
      var box = wrap && wrap.parentElement;
      var times = box && box.previousElementSibling;
      if (!times || times.textContent.trim() !== '×') return;
      var row = chip.closest('[class*="_FocusContainer"]');
      if (!row) return;
      var link = row.querySelector('s-internal-heading s-internal-link');
      var title = link ? (link.textContent || '').trim() : '';
      var sku = '';
      Array.prototype.slice.call(row.querySelectorAll('s-internal-paragraph')).forEach(function (pp) {
        var t = (pp.textContent || '').trim();
        if (!sku && /^ELI-[A-Z0-9-]+$/i.test(t)) sku = t;
      });
      if (!sku) { // Fallback ohne sichtbare SKU: aus Titel und Variante ableiten
        if (/geschenkbox/i.test(title)) sku = 'ELI-GESCHENKBOX';
        else {
          var vt = Array.prototype.slice.call(row.querySelectorAll('.Polaris-Tag, s-chip'))
            .map(function (e) { return (e.textContent || '').trim(); })
            .filter(function (t) { return /^(6|12|24|48)er\b/.test(t); })[0];
          var vm = vt && /^(6|12|24|48)er/.exec(vt);
          if (vm) sku = 'ELI-' + (/^frucht$/i.test(title) ? 'FRUCHT' : 'SET') + '-' + ('0' + vm[1]).slice(-2);
        }
      }
      out.push({ row: row, qty: q, title: title, sku: sku, gift: /gratis/i.test(title) || /GRATIS/i.test(sku) });
    });
    return out;
  }

  function isAkOnly(lines) {
    var paid = lines.filter(function (l) { return !l.gift; });
    return paid.length > 0 && paid.every(function (l) { return /advent|kalender/i.test(l.title + ' ' + l.sku); });
  }

  function paintGiftBanner() {
    var page = document.querySelector('s-internal-page');
    var main = page && page.querySelector(':scope > div:not([slot])');
    if (!main) return;
    var bar = main.querySelector(':scope > .eli-gift');
    var lines = orderLines(main);
    var gifts = lines.filter(function (l) { return l.gift && l.qty > 0; });
    var show = gifts.length > 0 && !isAkOnly(lines);

    document.querySelectorAll('[class*="_FocusContainer"]').forEach(function (row) {
      var isGift = show && gifts.some(function (g) { return g.row === row; });
      var tag = ownBadge(row, '.eli-giftrow');
      if (!isGift) {
        if (tag) tag.remove();
        if (row.dataset.eliGift) { row.style.background = ''; row.style.outline = ''; delete row.dataset.eliGift; }
        return;
      }
      if (!row.dataset.eliGift) {
        row.dataset.eliGift = '1';
        row.style.background = '#fce7f3';
        row.style.outline = '3px solid #db2777';
        row.style.borderRadius = '10px';
      }
      if (!tag) {
        var heading = row.querySelector('s-internal-heading');
        if (!heading) return;
        tag = document.createElement('div');
        tag.className = 'eli-giftrow';
        tag.textContent = '🎁 GRATIS – 1× beilegen';
        Object.assign(tag.style, { display: 'inline-block', background: '#db2777', color: '#ffffff', fontWeight: '800', fontSize: '18px', lineHeight: '1', padding: '6px 12px', borderRadius: '8px', margin: '4px 0', alignSelf: 'flex-start', width: 'fit-content' });
        heading.parentNode.insertBefore(tag, heading.nextSibling);
      }
    });

    if (!show) { if (bar) bar.remove(); return; }
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'eli-gift';
      Object.assign(bar.style, {
        background: '#db2777', color: '#ffffff', fontWeight: '800', fontSize: '22px',
        lineHeight: '1.2', padding: '16px 22px', borderRadius: '12px',
        margin: '0 0 16px 0', border: '3px solid #9d174d'
      });
      bar.textContent = '🎁 GRATIS-PRALINE BEILEGEN – 1×';
      main.insertBefore(bar, main.firstChild);
    }
  }

  function fitsKlein(a, b, d, e) {
    if (!b && !d && !e) return a >= 1 && a <= 6;
    if (b && !d && !e) return (b === 1 && a <= 4) || (b === 2 && a <= 2);
    if (d && !b && !e) return (d === 1 && a <= 3) || (d === 2 && a === 0);
    if (d === 1 && b === 1 && !e) return a <= 2;
    if (e === 1 && !a && !b && !d) return true;
    return false;
  }

  function paintKartonBar() {
    var page = document.querySelector('s-internal-page');
    var main = page && page.querySelector(':scope > div:not([slot])');
    if (!main) return;
    var bar = main.querySelector(':scope > .eli-karton');

    var lines = orderLines(main).filter(function (l) { return !l.gift && l.qty > 0; });
    var c = { '06': 0, '12': 0, '24': 0, '48': 0 };
    var gb = 0;
    var known = lines.length > 0;
    lines.forEach(function (l) {
      var m = /^ELI-.+-(06|12|24|48)$/i.exec(l.sku);
      if (m) c[m[1]] += l.qty;
      else if (/^ELI-GESCHENKBOX$/i.test(l.sku)) gb += l.qty;
      else known = false;
    });

    var addr = shippingSection();
    var blocks = addr ? addr.querySelectorAll(':scope > div') : [];
    var al = leafTexts(blocks[blocks.length - 1]).filter(function (t) { return !/^Adresse\b/i.test(t); });
    var country = al.length ? al[al.length - 1] : '';
    var tags = leafTexts(section('Tags')).map(function (t) { return t.toLowerCase(); });
    var tagKlein = tags.some(function (t) { return t === 'kleinpaket' || /^kp\d/.test(t); });
    var tagPaket = tags.some(function (t) { return t === 'paket' || /^p\d/.test(t) || t === 'adventskalender'; });

    var klein = known && !tagPaket && (tagKlein || (!gb && country === 'Deutschland' && fitsKlein(c['06'], c['12'], c['24'], c['48'])));
    if (!klein) { if (bar) bar.remove(); return; }

    var num = 4;
    var only6 = !c['12'] && !c['24'] && !c['48'];
    var only12 = c['12'] === 1 && !c['06'] && !c['24'] && !c['48'];
    if (only6 && c['06'] === 1) num = 1;
    else if (only6 && c['06'] === 2) num = 2;
    else if (only12) num = 3;
    if (gb) num = 4;

    var parts = [];
    ['48', '24', '12', '06'].forEach(function (k) { if (c[k]) parts.push(c[k] + '× ' + (k === '06' ? '6' : k) + 'er'); });
    if (gb) parts.push(gb + '× Geschenkbox');
    var text = 'KLEINPAKET: ' + parts.join(' + ') + ' →';
    var key = text + '|' + num;
    if (bar && bar.dataset.key === key) return;
    if (bar) bar.remove();

    bar = document.createElement('div');
    bar.className = 'eli-karton';
    bar.dataset.key = key;
    Object.assign(bar.style, {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px',
      background: '#ffffff', color: '#0f172a', padding: '7px 16px', borderRadius: '10px',
      margin: '0 0 12px 0', border: '3px solid #0f172a'
    });
    var left = document.createElement('span');
    left.appendChild(wBadge('#0f172a', '#ffffff'));
    left.appendChild(document.createTextNode(text));
    Object.assign(left.style, { fontWeight: '800', fontSize: '17px', lineHeight: '1.2' });
    var sq = document.createElement('span');
    Object.assign(sq.style, { display: 'flex', alignItems: 'center', gap: '10px', background: '#0f172a', color: '#ffffff', borderRadius: '8px', padding: '3px 12px', border: '2px solid #0f172a' });
    var lab = document.createElement('span');
    lab.textContent = 'KP-VERSANDKARTON';
    Object.assign(lab.style, { fontWeight: '800', fontSize: '12px', letterSpacing: '0.5px' });
    var nn = document.createElement('span');
    nn.textContent = String(num);
    Object.assign(nn.style, { fontWeight: '800', fontSize: '28px', lineHeight: '1' });
    sq.appendChild(lab); sq.appendChild(nn);
    bar.appendChild(left); bar.appendChild(sq);
    main.insertBefore(bar, main.firstChild);
  }


  var PK_BOX = { 1: [10, 15, 20], 3: [24, 28, 12], 4: [25, 24, 16], 2: [21, 24, 21], 5: [40, 26, 19] };
  var PK_ORDER = [1, 3, 4, 2, 5];
  var PK_SET = { '06': [11.6, 8.5, 4.5], '12': [16.3, 12.5, 4.5], '24': [23.8, 16.2, 4.5], '48': [30.5, 23.8, 4.5] };
  var PK_GB = [30, 23.1, 3.8];
  var PK_MARGIN = 3;
  function pkPerms(d) {
    var a = d[0], b = d[1], c = d[2];
    return [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]];
  }
  function pkFits(items, box) {
    var bx = box.map(function (v) { return v - PK_MARGIN; });
    var keys = [
      function (d) { return -d[0] * d[1] * d[2]; },
      function (d) { return -d[0] * d[1]; },
      function (d) { return -Math.max(d[0], d[1], d[2]); },
      function (d) { return d[0] * d[1] * d[2]; },
      function (d) { return -(d[0] + d[1] + d[2]); }
    ];
    var E = 1e-9;
    var oris = [
      function (o1, o2) { return o1[2] - o2[2]; },
      function (o1, o2) { return o2[2] - o1[2]; },
      function (o1, o2) { return (o2[0] - o1[0]) || (o1[2] - o2[2]); },
      function (o1, o2) { return (o1[0] - o2[0]) || (o1[2] - o2[2]); },
      function (o1, o2) { return (o2[1] - o1[1]) || (o1[2] - o2[2]); },
      function (o1, o2) { return (o2[2] - o1[2]) || (o2[0] - o1[0]); }
    ];
    for (var k = 0; k < keys.length * oris.length; k++) {
      var kk = k % keys.length, oi = Math.floor(k / keys.length);
      var its = items.slice().sort(function (x, y) { return keys[kk](x) - keys[kk](y); });
      var pts = [[0, 0, 0]];
      var placed = [];
      var ok = true;
      for (var i = 0; i < its.length && ok; i++) {
        var done = false;
        var sp = pts.slice().sort(function (p, q) { return (p[2] - q[2]) || (p[1] - q[1]) || (p[0] - q[0]); });
        for (var a = 0; a < sp.length && !done; a++) {
          var p = sp[a];
          var os = pkPerms(its[i]).sort(oris[oi]);
          for (var b = 0; b < os.length; b++) {
            var o = os[b];
            if (p[0] + o[0] > bx[0] + E || p[1] + o[1] > bx[1] + E || p[2] + o[2] > bx[2] + E) continue;
            var hit = placed.some(function (q) {
              return p[0] < q[0] + q[3] - E && p[0] + o[0] > q[0] + E &&
                     p[1] < q[1] + q[4] - E && p[1] + o[1] > q[1] + E &&
                     p[2] < q[2] + q[5] - E && p[2] + o[2] > q[2] + E;
            });
            if (hit) continue;
            placed.push([p[0], p[1], p[2], o[0], o[1], o[2]]);
            pts.push([p[0] + o[0], p[1], p[2]], [p[0], p[1] + o[1], p[2]], [p[0], p[1], p[2] + o[2]]);
            done = true;
            break;
          }
        }
        if (!done) ok = false;
      }
      if (ok) return true;
    }
    return false;
  }
  function paketBox(items) {
    if (items.length === 1 && items[0].size !== 'gb') {
      var eff = items[0].size;
      if (items[0].frucht) eff = eff === '06' ? '12' : eff === '12' ? '24' : '48';
      if (eff === '06' || eff === '12') return 1;
    }
    var dims = items.map(function (it) { return it.size === 'gb' ? PK_GB : PK_SET[it.size]; });
    for (var i = 1; i < PK_ORDER.length; i++) {
      var n = PK_ORDER[i];
      if (pkFits(dims, PK_BOX[n])) return n;
    }
    return 'EXTRA';
  }

  function paintPaketBar() {
    var page = document.querySelector('s-internal-page');
    var main = page && page.querySelector(':scope > div:not([slot])');
    if (!main) return;
    var bar = main.querySelector(':scope > .eli-pkarton');
    var lines = orderLines(main).filter(function (l) { return !l.gift && l.qty > 0; });
    var c = { '06': 0, '12': 0, '24': 0, '48': 0 };
    var gb = 0;
    var items = [];
    var known = lines.length > 0;
    lines.forEach(function (l) {
      var m = /^ELI-(.+)-(06|12|24|48)$/i.exec(l.sku);
      if (m) {
        c[m[2]] += l.qty;
        for (var i = 0; i < l.qty; i++) items.push({ size: m[2], frucht: /^FRUCHT$/i.test(m[1]) });
      } else if (/^ELI-GESCHENKBOX$/i.test(l.sku)) {
        gb += l.qty;
        for (var j = 0; j < l.qty; j++) items.push({ size: 'gb', frucht: false });
      } else known = false;
    });
    var addr = shippingSection();
    var blocks = addr ? addr.querySelectorAll(':scope > div') : [];
    var al = leafTexts(blocks[blocks.length - 1]).filter(function (t) { return !/^Adresse\b/i.test(t); });
    var country = al.length ? al[al.length - 1] : '';
    var tags = leafTexts(section('Tags')).map(function (t) { return t.toLowerCase(); });
    var tagKlein = tags.some(function (t) { return t === 'kleinpaket' || /^kp\d/.test(t); });
    var tagPaket = tags.some(function (t) { return t === 'paket' || /^p\d/.test(t); });
    var tagAk = tags.indexOf('adventskalender') !== -1;
    var klein = !tagPaket && !tagAk && (tagKlein || (!gb && country === 'Deutschland' && fitsKlein(c['06'], c['12'], c['24'], c['48'])));
    if (!known || tagAk || klein || !items.length) { if (bar) bar.remove(); return; }
    var num = paketBox(items);
    var parts = [];
    ['48', '24', '12', '06'].forEach(function (k) { if (c[k]) parts.push(c[k] + '× ' + (k === '06' ? '6' : k) + 'er'); });
    if (gb) parts.push(gb + '× Geschenkbox');
    var text = 'PAKET: ' + parts.join(' + ') + ' →';
    var key = text + '|' + num;
    if (bar && bar.dataset.key === key) return;
    if (bar) bar.remove();
    bar = document.createElement('div');
    bar.className = 'eli-pkarton';
    bar.dataset.key = key;
    Object.assign(bar.style, {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px',
      background: '#dbeafe', color: '#1e3a8a', padding: '7px 16px', borderRadius: '10px',
      margin: '0 0 12px 0', border: '3px solid #1d4ed8'
    });
    var left = document.createElement('span');
    var pb = wBadge('#0f172a', '#ffffff');
    pb.textContent = 'P';
    Object.assign(pb.style, { color: '#1d4ed8', border: '2px solid #1d4ed8' });
    left.appendChild(pb);
    left.appendChild(document.createTextNode(text));
    Object.assign(left.style, { fontWeight: '800', fontSize: '17px', lineHeight: '1.2' });
    var sq = document.createElement('span');
    Object.assign(sq.style, { display: 'flex', alignItems: 'center', gap: '10px', background: '#1d4ed8', color: '#ffffff', borderRadius: '8px', padding: '3px 12px', border: '2px solid #1d4ed8' });
    var lab = document.createElement('span');
    lab.textContent = 'PAKET-VERSANDKARTON';
    Object.assign(lab.style, { fontWeight: '800', fontSize: '12px', letterSpacing: '0.5px' });
    var nn = document.createElement('span');
    nn.textContent = String(num);
    Object.assign(nn.style, { fontWeight: '800', fontSize: num === 'EXTRA' ? '20px' : '28px', lineHeight: '1' });
    sq.appendChild(lab); sq.appendChild(nn);
    if (num !== 'EXTRA') {
      var bd = PK_BOX[num];
      var dm = document.createElement('span');
      dm.textContent = bd[0] + ' × ' + bd[1] + ' × ' + bd[2] + ' cm';
      Object.assign(dm.style, { fontWeight: '700', fontSize: '12px', opacity: '0.85' });
      sq.appendChild(dm);
    }
    bar.appendChild(left); bar.appendChild(sq);
    main.insertBefore(bar, main.firstChild);
  }

  function paintAddressName() {
    var addr = shippingSection();
    if (!addr) return;
    var blocks = addr.querySelectorAll(':scope > div');
    var last = blocks[blocks.length - 1];
    if (!last) return;
    var spans = Array.prototype.slice.call(last.querySelectorAll('span'));
    var nameEl = null;
    for (var i = 0; i < spans.length; i++) {
      var e = spans[i];
      if (e.children.length === 0 && e.textContent.trim() && e.nextElementSibling && e.nextElementSibling.tagName === 'BR') { nameEl = e; break; }
    }
    if (!nameEl || nameEl.dataset.eliName === '1') return;
    nameEl.dataset.eliName = '1';
    Object.assign(nameEl.style, { display: 'inline-block', background: '#facc15', color: '#111111', fontWeight: '800', fontSize: '18px', lineHeight: '1.25', padding: '3px 10px', borderRadius: '6px', border: '2px solid #111111', margin: '2px 0 4px 0' });
  }

  function paintMehrfachBar() {
    var page = document.querySelector('s-internal-page');
    var main = page && page.querySelector(':scope > div:not([slot])');
    if (!main) return;
    var bar = main.querySelector(':scope > .eli-mehrfach');
    var tags = leafTexts(section('Tags')).map(function (t) { return t.toLowerCase(); });
    var nums = [];
    tags.forEach(function (t) { var m = /^mehrfach-(\d+)$/.exec(t); if (m) nums.push(m[1]); });
    var ak = tags.indexOf('ak') !== -1 || tags.indexOf('adventskalender') !== -1 || isAkOnly(orderLines(main));
    if (!nums.length || ak) { if (bar) bar.remove(); return; }
    var key = nums.join(',');
    if (bar && bar.dataset.key === key) return;
    if (bar) bar.remove();
    bar = document.createElement('div');
    bar.className = 'eli-mehrfach';
    bar.dataset.key = key;
    Object.assign(bar.style, { background: '#7c3aed', color: '#ffffff', fontWeight: '800', fontSize: '20px', lineHeight: '1.3', padding: '14px 22px', borderRadius: '12px', margin: '0 0 16px 0', border: '3px solid #4c1d95' });
    var head = document.createElement('div');
    head.appendChild(document.createTextNode('⚠ KUNDE HAT NOCH ' + (nums.length === 1 ? 'EINE WEITERE OFFENE BESTELLUNG' : nums.length + ' WEITERE OFFENE BESTELLUNGEN') + ': '));
    nums.forEach(function (n, i) {
      var a = document.createElement('a');
      a.href = 'https://admin.shopify.com/store/a84622-2/orders?query=' + n;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = '#' + n;
      Object.assign(a.style, { color: '#fde68a', textDecoration: 'underline', fontWeight: '800' });
      head.appendChild(a);
      if (i < nums.length - 1) head.appendChild(document.createTextNode(', '));
    });
    var sub = document.createElement('div');
    sub.textContent = 'Prüfen, ob zusammen verschickt wird (Adventskalender nie zusammenlegen).';
    Object.assign(sub.style, { fontSize: '15px', fontWeight: '700', marginTop: '4px' });
    bar.appendChild(head); bar.appendChild(sub);
    main.insertBefore(bar, main.firstChild);
  }

  function arrangeBars() {
    var page = document.querySelector('s-internal-page');
    var main = page && page.querySelector(':scope > div:not([slot])');
    if (!main) return;
    var nb = main.querySelector(':scope > .eli-note');
    var order = (nb && nb.dataset.stop === '1')
      ? ['eli-note', 'eli-total', 'eli-mehrfach', 'eli-karton', 'eli-pkarton', 'eli-gift', 'eli-zoll', 'eli-kukus']
      : ['eli-total', 'eli-mehrfach', 'eli-karton', 'eli-pkarton', 'eli-gift', 'eli-note', 'eli-zoll', 'eli-kukus'];
    var desired = order.map(function (c) { return main.querySelector(':scope > .' + c); })
      .filter(Boolean);
    var current = Array.prototype.slice.call(main.children, 0, desired.length);
    var same = desired.every(function (b, i) { return current[i] === b; });
    if (same) return; // nichts aendern, sonst loest sich der Beobachter selbst aus
    for (var i = desired.length - 1; i >= 0; i--) main.insertBefore(desired[i], main.firstChild);
  }

  function isOrderPage() {
    return /\/(draft_)?orders\/\d+/.test(location.pathname);
  }

  function wBadge(bg, fg) {
    var w = document.createElement('span');
    w.textContent = 'W';
    Object.assign(w.style, { display: 'inline-block', background: '#ffffff', color: '#000000', border: '2px solid #000000', fontFamily: 'Arial Black, Arial, sans-serif', fontWeight: '900', fontSize: '1.1em', lineHeight: '1', padding: '2px 8px', borderRadius: '4px', marginRight: '8px', verticalAlign: 'middle' });
    return w;
  }
  var DHL_APP_URL = 'https://admin.shopify.com/store/a84622-2/apps/dhl-shipping/a84622-2.myshopify.com/generalSettings';
  function isListPage() { return /\/orders\/?$/.test(location.pathname); }
  function paintListInfo() {
    var page = document.querySelector('s-internal-page');
    var content = page && page.querySelector(':scope > .Polaris-BlockStack');
    if (!content) return;
    if (content.querySelector(':scope > .eli-list')) return;
    var box = document.createElement('div');
    box.className = 'eli-list';
    Object.assign(box.style, { background: '#f1f5f9', color: '#0f172a', border: '3px solid #334155', borderRadius: '12px', padding: '14px 20px', margin: '0 0 16px 0', fontSize: '17px', lineHeight: '1.4' });
    function line(label, bg, fg, text, weight) {
      var row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 14px', margin: '8px 0' });
      var tag = document.createElement('span');
      if (label.indexOf('W ') === 0) { tag.appendChild(wBadge(fg, bg)); tag.appendChild(document.createTextNode(label.slice(2))); } else tag.textContent = label;
      Object.assign(tag.style, { background: bg, color: fg, fontWeight: '800', padding: '5px 12px', borderRadius: '8px', whiteSpace: 'nowrap' });
      var t = document.createElement('span');
      t.textContent = text;
      t.style.fontWeight = '700';
      var w = document.createElement('span');
      w.textContent = 'Standardpaket-Gewicht: ' + weight;
      Object.assign(w.style, { background: '#facc15', color: '#111111', fontWeight: '800', padding: '5px 12px', borderRadius: '8px', whiteSpace: 'nowrap' });
      var link = document.createElement('a');
      link.href = DHL_APP_URL;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = '→ DHL-App öffnen';
      Object.assign(link.style, { fontWeight: '800', color: '#1d4ed8', textDecoration: 'underline', whiteSpace: 'nowrap' });
      row.appendChild(tag); row.appendChild(t); row.appendChild(w); row.appendChild(link);
      return row;
    }
    box.appendChild(line('W KLEINPAKET', '#0f766e', '#ffffff', 'nur Deutschland, max. 1 kg', '0,0 kg'));
    box.appendChild(line('📦 PAKET', '#1d4ed8', '#ffffff', 'International und Deutschland über 1 kg', '0,3 kg'));
    content.insertBefore(box, content.firstChild);
  }

  function run() {
    if (!isOrderPage()) {
      document.querySelectorAll('.eli-zoll, .eli-kukus, .eli-total, .eli-note, .eli-size, .eli-gift, .eli-giftrow, .eli-karton, .eli-pkarton, .eli-mehrfach').forEach(function (b) { b.remove(); });
      if (isListPage()) paintListInfo();
      else document.querySelectorAll('.eli-list').forEach(function (b) { b.remove(); });
      return;
    }
    document.querySelectorAll('.eli-list').forEach(function (b) { b.remove(); });
    paintQuantities();
    paintZollBanner();
    paintKukusBanner();
    paintTotalBar();
    paintNoteBar();
    paintSizes();
    paintGiftBanner();
    paintKartonBar();
    paintPaketBar();
    paintAddressName();
    paintMehrfachBar();
    arrangeBars();
  }

  var timer = null;
  new MutationObserver(function () {
    if (timer) return;
    timer = setTimeout(function () { timer = null; run(); }, 150);
  }).observe(document.body, { childList: true, subtree: true });

  run();
})();
