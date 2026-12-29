/* El pozisyonları: hangi parmak hangi tuşun üstünde durur, el nerede kayar, tuş Orta Do'ya göre nerede */
(function (NO) {
  'use strict';

  const MID_C = 60;

  /* İki parmak arasında elin rahatça açılabileceği en fazla yarım ses */
  function maxSpan(f, g) {
    const d = Math.abs(f - g);
    return d * 3 + (Math.min(f, g) === 1 ? 2 : 0);
  }

  // parmak f, tuş m bu pozisyona sığar mı?
  function fits(map, f, m, hand) {
    if (map.has(f)) return map.get(f) === m;
    const dir = hand === 'R' ? 1 : -1;
    for (const [g, k] of map) {
      if (k === m) return false; // aynı tuşa başka parmak: el kaymış
      if ((g - f) * (k - m) * dir <= 0) return false; // parmak sırası bozuluyor
      if (Math.abs(k - m) > maxSpan(f, g)) return false; // el o kadar açılamaz
    }
    return true;
  }

  /* Bir elin notalarını pozisyonlara böler. Her pozisyonun ilk notası (el kayınca) n.shift = true olur. */
  function positionsOf(notes, hand, fifths) {
    const hn = notes.filter((n) => n.hand === hand && n.finger).sort((a, b) => a.start - b.start || a.midi - b.midi);
    const out = [];
    let cur = null;
    for (let i = 0; i < hn.length;) {
      let j = i;
      while (j < hn.length && Math.abs(hn[j].start - hn[i].start) < 1e-6) j++;
      const grp = hn.slice(i, j);
      i = j;
      let ok = !!cur;
      if (cur) {
        const tmp = new Map(cur.map);
        for (const n of grp) {
          if (!fits(tmp, n.finger, n.midi, hand)) { ok = false; break; }
          tmp.set(n.finger, n.midi);
        }
      }
      if (!ok) {
        cur = { hand, start: grp[0].start, notes: [], map: new Map() };
        out.push(cur);
        cur.first = grp;
      }
      for (const n of grp) { cur.map.set(n.finger, n.midi); cur.notes.push(n); }
    }
    // küçük ayarlamalar (parmak geçişi, bir iki tuş kayma) işaretlenmez; el gerçekten yer değiştiriyorsa işaretle
    const WP = [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6];
    const wpos = (m) => Math.floor(m / 12) * 7 + WP[m % 12];
    const anchor = (p) => {
      const [f, m] = [...p.map.entries()][0];
      return wpos(m) - (f - 1) * (hand === 'R' ? 1 : -1);
    };
    let prev = null;
    for (const p of out) {
      p.keys = fillHand(p.map, hand, fifths);
      p.anchor = anchor(p);
      p.moved = prev != null && Math.abs(p.anchor - prev) >= 3;
      if (p.moved) p.first.forEach((n) => { if (!n.cross) n.shift = true; }); // başparmak geçişi ayrı anlatılır
      prev = p.anchor;
    }
    return out;
  }

  /* tonun sesleri (Mi majörde Fa♯ gibi): boşta bekleyen parmaklar o tuşların üstünde durur */
  function scaleOf(fifths) {
    const w = [0, 2, 4, 5, 7, 9, 11], f = fifths || 0;
    for (let i = 0; i < Math.min(7, Math.abs(f)); i++) { const k = f > 0 ? [5, 0, 7, 2, 9, 4, 11][i] : [11, 4, 9, 2, 7, 0, 5][i]; w[w.indexOf(k)] = (k + (f > 0 ? 1 : 11)) % 12; }
    return new Set(w);
  }
  function step(m, steps, sc) {
    const dir = steps > 0 ? 1 : -1; let x = m;
    for (let s = 0; s < Math.abs(steps); s++) { x += dir; for (let t = 0; t < 3 && !sc.has(((x % 12) + 12) % 12); t++) x += dir; }
    return x;
  }

  /* 5 parmağın hepsine tuş bul: çalınan tuşlar bilinir, ötekiler aradaki ya da yandaki tuşların üstünde bekler.
     Arada boş tuş yoksa (Do'da 1, Re'de 3) o parmak havadadır: gösterilmez. */
  function fillHand(map, hand, fifths) {
    const dir = hand === 'R' ? 1 : -1, sc = scaleOf(fifths), keys = new Map();
    for (const [f, m] of map) keys.set(f, { midi: m, plays: true });
    const known = [...map.keys()].sort((a, b) => a - b); if (!known.length) return keys;
    const put = (f, m) => {
      if (f === 1 && NO.isBlack(m)) m -= dir; // başparmak beyaz tuşta bekler
      if (m < 21 || m > 108) return;
      for (const [h, k] of keys) if (k.midi === m || (h - f) * (k.midi - m) * dir <= 0) return;
      keys.set(f, { midi: m, plays: false });
    };
    // iki çalan parmağın arasındakiler: araya eşit dağıt
    for (let i = 1; i < known.length; i++) {
      const a = known[i - 1], b = known[i], A = map.get(a), B = map.get(b), mid = [];
      if (b - a < 2) continue;
      for (let m = A + dir; (B - m) * dir > 0; m += dir) if (sc.has(((m % 12) + 12) % 12)) mid.push(m);
      if (mid.length < b - a - 1) for (let m = A + dir; (B - m) * dir > 0; m += dir) if (!mid.includes(m) && !NO.isBlack(m)) mid.push(m);
      mid.sort((x, y) => (x - y) * dir);
      const n = b - a - 1; for (let q = 1; q <= n; q++) { const j = mid.length <= n ? q - 1 : Math.round((q * (mid.length + 1)) / (n + 1)) - 1; if (mid[j] != null) put(a + q, mid[j]); }
    }
    for (let f = known[0] - 1; f >= 1; f--) put(f, step(map.get(known[0]), (f - known[0]) * dir, sc));
    const z = known[known.length - 1]; for (let f = z + 1; f <= 5; f++) put(f, step(map.get(z), (f - z) * dir, sc));
    return new Map([...keys].sort((a, b) => a[0] - b[0]));
  }

  /* Do'ların numarası: 88 tuşlu klavyede "Do 4 = soldan 4. Do = Orta Do" */
  const doNo = (m) => Math.floor(m / 12) - 1;
  function doName(m, style) { return (style === 'letter' ? 'C' : 'Do') + ' ' + doNo(m) + (m === MID_C ? ' (Orta Do)' : ''); }

  /* Do'nun yeri hep Orta Do'ya göre anlatılır: piyanonun üstünde numara yazmaz */
  function doPlace(m, D) {
    const k = doNo(m) - 4;
    return k ? 'Orta ' + D + '’nun ' + (k > 0 ? 'sağındaki ' : 'solundaki ') + (Math.abs(k) === 1 ? 'ilk ' : Math.abs(k) + '. ') + D : 'Orta ' + D;
  }
  const cName = (n, D) => (n === 4 ? 'Orta ' + D : D + ' ' + n);
  /* Kısa yer tarifi: tuş hangi Do'ların arasında */
  function whereShort(m, style) {
    const D = style === 'letter' ? 'C' : 'Do', n = doNo(m);
    if (m % 12 === 0) return doPlace(m, D);
    if (n < 1) return D + ' 1’in solunda';
    return cName(n, D) + ' ile ' + cName(n + 1, D) + ' arasında';
  }
  function whereFromMiddleC(m, style) {
    const n = doNo(m), t = whereShort(m, style);
    return t + (m % 12 === 0 || n === 3 || n === 4 ? '' : ', Orta Do’nun ' + (n > 4 ? 'sağında' : 'solunda'));
  }
  /* Uzun tarif: en yakın Do'yu bul, oradan beyaz tuş say */
  function whereLong(m, style) {
    const D = style === 'letter' ? 'C' : 'Do', SUF = { 1: 'den', 2: 'den', 3: 'ten', 4: 'ten', 5: 'ten', 6: 'dan', 7: 'den', 8: 'den' };
    if (m % 12 === 0) return doPlace(m, D) + '.';
    const w = NO.isBlack(m) ? m - 1 : m; // siyah tuş: solundaki beyazdan tarif edilir
    let lo = w - (w % 12), n = 0; for (let x = lo; x < w; x++) if (!NO.isBlack(x)) n++;
    let side = 'sağa', c = doNo(lo);
    if (n > 4 || c < 1) { n = 7 - n; side = 'sola'; c++; }
    const from = c === 4 ? 'Orta ' + D + '’dan ' : D + ' ' + c + '’' + SUF[c] + ' (' + doPlace((c + 1) * 12, D) + ') ';
    if (w !== m && !n) return (c === 4 ? 'Orta ' + D : D + ' ' + c + ' (' + doPlace((c + 1) * 12, D) + ')') + ' tuşunun hemen sağındaki siyah tuş.';
    return from + n + ' beyaz tuş ' + side + ' say' + (w !== m ? ', hemen sağındaki siyah tuş.' : '.');
  }

  /* Klavyenin tamamı, bütün Do'lar numaralı. marks: midi -> {hand, name} */
  function doMap(marks, o) {
    const lo = o.lo, hi = o.hi, W = 20, top = 34, H = 84, D = o.style === 'letter' ? 'C' : 'Do', x = new Map(); let n = 0, s = '', b = '';
    for (let m = lo; m <= hi; m++) if (!NO.isBlack(m)) x.set(m, n++ * W);
    const tag = (m, cx) => { const k = marks.get(m); return k && k.name ? '<path d="M' + (cx - 8) + ' ' + (top - 13) + 'h16l-8 11z" class="dm-a ' + k.hand + '"/><text x="' + cx + '" y="' + (top - 17) + '" class="dm-n ' + k.hand + '">' + k.name + '</text>' : ''; };
    for (let m = lo; m <= hi; m++) {
      const k = marks.get(m), c = k ? ' ' + k.hand + (k.soft ? '' : ' plays') : '';
      if (NO.isBlack(m)) { if (!x.has(m - 1)) continue; const q = x.get(m - 1) + W - 6; b += '<rect x="' + q + '" y="' + top + '" width="12" height="50" rx="2" class="mk-b' + (k ? ' ' + k.hand + (k.soft ? ' soft' : '') : '') + '"/>' + tag(m, q + 6); continue; }
      const q = x.get(m), C = m % 12 === 0;
      s += '<rect x="' + (q + 0.5) + '" y="' + top + '" width="' + (W - 1) + '" height="' + H + '" rx="2" class="mk-w' + (C ? ' dm-c' : '') + (m === MID_C ? ' midc' : '') + c + '"/>' + tag(m, q + W / 2);
      if (C) s += '<text x="' + (q + W / 2) + '" y="' + (top + H + 24) + '" class="dm-t' + (m === MID_C ? ' midc' : '') + '">' + cName(doNo(m), D) + (m === MID_C ? ' (4)' : '') + '</text>';
    }
    return '<svg class="domap" viewBox="-22 0 ' + (n * W + 44) + ' ' + (top + H + 32) + '" role="img" aria-label="Klavyenin tamamı, Do’lar numaralı">' + s + b + '</svg>';
  }

  /* Gerçek klavyede Orta Do'yu bulma tarifi */
  function middleCHelp(kbSize) {
    const which = { 88: 'soldan 4. Do', 76: 'soldan 3. Do', 61: 'soldan 3. Do', 49: 'soldan 3. Do (tam ortadaki)' }[kbSize];
    let t = 'Do tuşu: 2’li siyah tuş grubunun hemen solundaki beyaz tuştur. ';
    t += which ? kbSize + ' tuşlu klavyede Orta Do, ' + which + '’dur. Genelde klavyenin ortasında, marka yazısının altındadır.' : 'Orta Do, klavyenin ortasına en yakın Do’dur (genelde marka yazısının altında).';
    return t;
  }

  /* Küçük klavye çizimi (SVG). marks: midi -> {hand, finger, plays} */
  function miniKeyboard(marks, opts) {
    opts = opts || {};
    const mids = [...marks.keys(), MID_C];
    let lo = Math.min(...mids), hi = Math.max(...mids);
    lo = lo - (((lo % 12) + 12) % 12);
    hi = hi + (11 - (((hi % 12) + 12) % 12));
    const W = 20, Hh = 78, bw = 12, bh = 48;
    const whites = [];
    for (let m = lo; m <= hi; m++) if (!NO.isBlack(m)) whites.push(m);
    const xOf = new Map();
    whites.forEach((m, i) => xOf.set(m, i * W));
    let s = '';
    const label = (m, x, y, mk, black) => {
      if (!mk || !mk.finger) return '';
      const cls = 'mk-f ' + mk.hand + (mk.plays ? ' plays' : '');
      return '<circle cx="' + x + '" cy="' + y + '" r="7.5" class="' + cls + '"/><text x="' + x + '" y="' + (y + 3.6) + '" class="mk-ft' + (mk.plays ? ' plays' : '') + (black ? ' bk' : '') + '">' + mk.finger + '</text>';
    };
    for (const m of whites) {
      const x = xOf.get(m), mk = marks.get(m);
      const cls = 'mk-w' + (mk ? ' ' + mk.hand + (mk.plays ? ' plays' : '') : '') + (m === MID_C ? ' midc' : '');
      s += '<rect x="' + (x + 0.5) + '" y="16" width="' + (W - 1) + '" height="' + Hh + '" rx="3" class="' + cls + '"/>';
      s += label(m, x + W / 2, 16 + Hh - 14, mk, false);
      if (m % 12 === 0) s += '<text x="' + (x + W / 2) + '" y="' + (16 + Hh + 13) + '" class="mk-c' + (m === MID_C ? ' midc' : '') + '">' + (m === MID_C ? 'Orta Do ' : NO.midiName(m, opts.nameStyle, 0, false) + ' ') + doNo(m) + '</text>';
    }
    for (let m = lo; m <= hi; m++) {
      if (!NO.isBlack(m)) continue;
      const x = xOf.get(m - 1) + W - bw / 2, mk = marks.get(m);
      s += '<rect x="' + x + '" y="16" width="' + bw + '" height="' + bh + '" rx="2" class="mk-b' + (mk ? ' ' + mk.hand + (mk.plays ? ' plays' : '') : '') + '"/>';
      s += label(m, x + bw / 2, 16 + bh - 11, mk, true);
    }
    const mx = xOf.get(MID_C);
    if (mx != null) s += '<path d="M' + (mx + W / 2 - 6) + ' 3 L' + (mx + W / 2 + 6) + ' 3 L' + (mx + W / 2) + ' 12 Z" class="mk-arrow"/>';
    const width = whites.length * W;
    return '<svg class="minikb" viewBox="0 0 ' + width + ' ' + (Hh + 34) + '" style="width:100%;height:auto;max-width:' + width + 'px;min-width:' + whites.length * 13 + 'px" role="img" aria-label="' + (opts.label || 'El pozisyonu') + '">' + s + '</svg>';
  }

  NO.Hands = { doNo, doName, whereShort, whereLong, doMap, positionsOf, fillHand, whereFromMiddleC, middleCHelp, miniKeyboard, MID_C };
})(window.NO = window.NO || {});
