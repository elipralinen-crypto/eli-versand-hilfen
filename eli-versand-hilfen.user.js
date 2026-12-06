// ==UserScript==
// @name         ELI Pralinen - Versand-Hilfen in Shopify-Bestellungen
// @namespace    https://eli-pralinen.de
// @version      1.10.0
// @description  Versand-Hilfen: Mengenfarben, Zoll-, Kukus-, Notiz-, Gratis-Praline-Balken, Set-Farben, Versandkarton-Empfehlung (Kleinpaket), Hinweisbox in der Bestelluebersicht.
// @match        https://admin.shopify.com/store/*
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/elipralinen-crypto/eli-versand-hilfen/main/eli-versand-hilfen.user.js
// @downloadURL  https://raw.githubusercontent.com/elipralinen-crypto/eli-versand-hilfen/main/eli-versand-hilfen.user.js
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  var COLORS = { 2: ['#1d4ed8', '#ffffff'], 3: ['#dc2626', '#ffffff'] };
  var HIGH = ['#facc15', '#111111']; // ab 4

  function paintQuantities() {
    document.querySelectorAll('s-chip').forEach(function (chip) {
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
    Array.prototype.slice.call(main.querySelectorAll('s-chip')).forEach(function (chip) {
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
      var heading = link.closest('s-internal-heading');
      var badge = row.querySelector('.eli-size');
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
    Array.prototype.slice.call(main.querySelectorAll('s-chip')).forEach(function (chip) {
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
      var tag = row.querySelector('.eli-giftrow');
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
    var known = lines.length > 0;
    lines.forEach(function (l) {
      var m = /^ELI-.+-(06|12|24|48)$/i.exec(l.sku);
      if (m) c[m[1]] += l.qty; else known = false;
    });

    var addr = shippingSection();
    var blocks = addr ? addr.querySelectorAll(':scope > div') : [];
    var al = leafTexts(blocks[blocks.length - 1]).filter(function (t) { return !/^Adresse\b/i.test(t); });
    var country = al.length ? al[al.length - 1] : '';
    var tags = leafTexts(section('Tags')).map(function (t) { return t.toLowerCase(); });
    var tagKlein = tags.some(function (t) { return t === 'kleinpaket' || /^kp\d/.test(t); });
    var tagPaket = tags.some(function (t) { return t === 'paket' || /^p\d/.test(t) || t === 'adventskalender'; });

    var klein = known && !tagPaket && (tagKlein || (country === 'Deutschland' && fitsKlein(c['06'], c['12'], c['24'], c['48'])));
    if (!klein) { if (bar) bar.remove(); return; }

    var num = 4;
    var only6 = !c['12'] && !c['24'] && !c['48'];
    var only12 = c['12'] === 1 && !c['06'] && !c['24'] && !c['48'];
    if (only6 && c['06'] === 1) num = 1;
    else if (only6 && c['06'] === 2) num = 2;
    else if (only12) num = 3;

    var parts = [];
    ['48', '24', '12', '06'].forEach(function (k) { if (c[k]) parts.push(c[k] + '× ' + (k === '06' ? '6' : k) + 'er'); });
    var text = '✉ KLEINPAKET: ' + parts.join(' + ') + ' →';
    var key = text + '|' + num;
    if (bar && bar.dataset.key === key) return;
    if (bar) bar.remove();

    bar = document.createElement('div');
    bar.className = 'eli-karton';
    bar.dataset.key = key;
    Object.assign(bar.style, {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px',
      background: '#334155', color: '#ffffff', padding: '12px 22px', borderRadius: '12px',
      margin: '0 0 16px 0', border: '3px solid #1e293b'
    });
    var left = document.createElement('span');
    left.textContent = text;
    Object.assign(left.style, { fontWeight: '800', fontSize: '20px', lineHeight: '1.2' });
    var sq = document.createElement('span');
    Object.assign(sq.style, { display: 'flex', flexDirection: 'column', alignItems: 'center', background: '#ffffff', color: '#0f172a', borderRadius: '10px', padding: '6px 22px', minWidth: '120px', border: '3px solid #0f172a' });
    var lab = document.createElement('span');
    lab.textContent = 'VERSANDKARTON NR.';
    Object.assign(lab.style, { fontWeight: '800', fontSize: '11px', letterSpacing: '0.5px' });
    var nn = document.createElement('span');
    nn.textContent = String(num);
    Object.assign(nn.style, { fontWeight: '800', fontSize: '38px', lineHeight: '1' });
    sq.appendChild(lab); sq.appendChild(nn);
    bar.appendChild(left); bar.appendChild(sq);
    main.insertBefore(bar, main.firstChild);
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
      ? ['eli-note', 'eli-total', 'eli-mehrfach', 'eli-karton', 'eli-gift', 'eli-zoll', 'eli-kukus']
      : ['eli-total', 'eli-mehrfach', 'eli-karton', 'eli-gift', 'eli-note', 'eli-zoll', 'eli-kukus'];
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
      tag.textContent = label;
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
    box.appendChild(line('✉ KLEINPAKET', '#0f766e', '#ffffff', 'nur Deutschland, max. 1 kg', '0,0 kg'));
    var leg = document.createElement('div');
    Object.assign(leg.style, { display: 'flex', flexWrap: 'wrap', gap: '6px 18px', margin: '0 0 8px 0', padding: '8px 0', borderTop: '1px solid #94a3b8', borderBottom: '1px solid #94a3b8', fontSize: '16px', fontWeight: '700' });
    [['1', '1× 6er'], ['2', '2× 6er'], ['3', '1× 12er (auch mit Gratis-Praline)'], ['4', 'alles darüber']].forEach(function (x) {
      var it = document.createElement('span');
      var n = document.createElement('b');
      n.textContent = x[0];
      Object.assign(n.style, { background: '#334155', color: '#ffffff', borderRadius: '6px', padding: '1px 9px', marginRight: '6px', fontWeight: '800' });
      it.appendChild(n); it.appendChild(document.createTextNode('Versandkarton Nr. ' + x[0] + ' = ' + x[1]));
      leg.appendChild(it);
    });
    box.appendChild(leg);
    box.appendChild(line('📦 PAKET', '#1d4ed8', '#ffffff', 'International und Deutschland über 1 kg', '0,3 kg'));
    content.insertBefore(box, content.firstChild);
  }

  function run() {
    if (!isOrderPage()) {
      document.querySelectorAll('.eli-zoll, .eli-kukus, .eli-total, .eli-note, .eli-size, .eli-gift, .eli-giftrow, .eli-karton, .eli-mehrfach').forEach(function (b) { b.remove(); });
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
