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
  function positionsOf(notes, hand) {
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
      p.keys = fillHand(p.map, hand);
      p.anchor = anchor(p);
      p.moved = prev != null && Math.abs(p.anchor - prev) >= 3;
      if (p.moved) p.first.forEach((n) => { if (!n.cross) n.shift = true; }); // başparmak geçişi ayrı anlatılır
      prev = p.anchor;
    }
    return out;
  }

  // beyaz tuşlar üzerinde adım at
  function whiteStep(m, steps) {
    const dir = steps > 0 ? 1 : -1;
    let x = m;
    for (let s = 0; s < Math.abs(steps); s++) {
      x += dir;
      while (NO.isBlack(x)) x += dir;
    }
    return x;
  }

  /* 5 parmağın hepsine tuş bul: çalınan tuşlar bilinir, diğer parmaklar yandaki beyaz tuşların üstünde durur. */
  function fillHand(map, hand) {
    const dir = hand === 'R' ? 1 : -1;
    const keys = new Map();
    for (const [f, m] of map) keys.set(f, { midi: m, plays: true });
    const known = [...map.keys()];
    if (!known.length) return keys;
    for (let f = 1; f <= 5; f++) {
      if (keys.has(f)) continue;
      let g = known[0];
      for (const k of known) if (Math.abs(k - f) < Math.abs(g - f)) g = k;
      const m = whiteStep(map.get(g), (f - g) * dir);
      // sıra bozuluyor ya da tuş doluysa bu parmak boşta kalsın
      let bad = false;
      for (const [h, k] of keys) if (k.midi === m || (h - f) * (k.midi - m) * dir <= 0) bad = true;
      if (!bad) keys.set(f, { midi: m, plays: false });
    }
    return keys;
  }

  /* Do'ların numarası: 88 tuşlu klavyede "Do 4 = soldan 4. Do = Orta Do" */
  const doNo = (m) => Math.floor(m / 12) - 1;
  function doName(m, style) { return (style === 'letter' ? 'C' : 'Do') + ' ' + doNo(m) + (m === MID_C ? ' (Orta Do)' : ''); }

  /* Kısa yer tarifi: tuş hangi Do'ların arasında */
  function whereShort(m, style) {
    const D = style === 'letter' ? 'C ' : 'Do ';
    if (m % 12 === 0) return m === MID_C ? 'Orta Do' : 'soldan ' + (doNo(m) - (NO.Hands.firstDo || 1) + 1) + '. Do';
    if (doNo(m) < 1) return D + '1’in solunda';
    return D + doNo(m) + ' ile ' + D + (doNo(m) + 1) + ' arasında';
  }
  function whereFromMiddleC(m, style) {
    const t = whereShort(m, style), side = m === MID_C ? '' : m > MID_C ? 'Orta Do’nun sağında' : 'Orta Do’nun solunda';
    return t + (side ? ', ' + side : '');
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

  NO.Hands = { doNo, doName, whereShort, positionsOf, fillHand, whereFromMiddleC, middleCHelp, miniKeyboard, MID_C };
})(window.NO = window.NO || {});
