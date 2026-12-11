/* Otomatik parmak numarası önerisi (1 = başparmak, 5 = serçe parmak) */
(function (NO) {
  'use strict';

  // [rahat en az, rahat en çok, zorlanarak en çok] yarım ses — parmak çiftleri için
  const SPAN = {
    '1-2': [1, 5, 8], '1-3': [3, 7, 10], '1-4': [5, 9, 12], '1-5': [7, 10, 13],
    '2-3': [1, 2, 4], '2-4': [3, 4, 6], '2-5': [5, 6, 8],
    '3-4': [1, 2, 4], '3-5': [3, 4, 6], '4-5': [1, 2, 3],
  };

  // Çok zorlayan bir uzanış ya da parmak geçişi yerine eli kaydırmak hep mümkün: maliyet bundan fazla olmasın
  function pairCost(f1, p1, f2, p2, hand) {
    const c = rawPairCost(f1, p1, f2, p2, hand);
    if (p1 === p2 || (f1 === f2 && Math.abs(p2 - p1) <= 4)) return c;
    return Math.min(c, 3.2 + Math.abs(p2 - p1) * 0.04);
  }

  function rawPairCost(f1, p1, f2, p2, hand) {
    let d = p2 - p1;
    if (hand === 'L') d = -d;
    if (d === 0) return f1 === f2 ? 0 : 4; // aynı notada parmak değiştirmek gereksiz
    if (f1 === f2) return 7 + Math.abs(d) * 0.5;
    if (Math.abs(d) > 12) return 3; // büyük atlama: el zaten yer değiştirir
    let a = f1, b = f2, x = d;
    if (a > b) { a = f2; b = f1; x = -d; }
    if (x > 0) {
      const [mn, mx, mc] = SPAN[a + '-' + b];
      if (x < mn) return (mn - x) * 1.2;
      if (x <= mx) return 0.1 * Math.abs(x - (mn + mx) / 2);
      if (x <= mc) return (x - mx) * 1.2;
      return (mc - mx) * 1.2 + (x - mc) * 3;
    }
    // parmak geçişi
    if (a === 1) {
      const ax = -x;
      if (ax <= 5) return 2 + (b >= 4 ? 1.5 : 0) + ax * 0.25;
      return 6 + ax;
    }
    return 9 + Math.abs(x);
  }

  // beyaz tuş cinsinden konum (siyah tuş iki beyazın ortası)
  const WPOS = [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6];
  const wpos = (m) => Math.floor(m / 12) * 7 + WPOS[m % 12];
  // bu parmakla bu notaya basınca başparmağın düştüğü yer: elin "pozisyonu"
  const handPos = (opt, hand) => {
    let best = null;
    for (const [m, f] of opt.pairs) if (!best || f < best[1]) best = [m, f];
    return hand === 'R' ? wpos(best[0]) - (best[1] - 1) : wpos(best[0]) + (best[1] - 1);
  };

  function nodeCost(f, midi) {
    let c = 0;
    if (NO.isBlack(midi)) {
      if (f === 1) c += 1.5;
      if (f === 5) c += 0.5;
    }
    if (f === 4) c += 0.15;
    return c;
  }

  function chordFingers(midis, hand) {
    const s = midis.slice().sort((a, b) => a - b);
    const n = s.length;
    const span = s[n - 1] - s[0];
    let outer = span >= 7 ? 5 : span >= 5 ? 4 : span >= 3 ? 3 : 2;
    if (n >= outer) outer = Math.min(5, n);
    const res = new Map();
    s.forEach((m, i) => {
      let f;
      if (n === 1) f = 1;
      else {
        const rel = span ? (m - s[0]) / span : i / (n - 1);
        f = 1 + Math.round(rel * (outer - 1));
      }
      res.set(i, f);
    });
    // aynı parmak iki kez kullanılmasın
    const arr = s.map((m, i) => res.get(i));
    for (let i = 1; i < arr.length; i++) if (arr[i] <= arr[i - 1]) arr[i] = Math.min(5, arr[i - 1] + 1);
    for (let i = arr.length - 2; i >= 0; i--) if (arr[i] >= arr[i + 1]) arr[i] = Math.max(1, arr[i + 1] - 1);
    // sol elde parmak sırası ters: en alttaki nota en büyük numara
    return s.map((m, i) => [m, hand === 'R' ? arr[i] : outer + 1 - arr[i]]);
  }

  function fingerHand(notes, hand) {
    const hn = notes.filter((n) => n.hand === hand).sort((a, b) => a.start - b.start || a.midi - b.midi);
    if (!hn.length) return;
    const groups = [];
    for (const n of hn) {
      const g = groups[groups.length - 1];
      if (g && Math.abs(g.start - n.start) < 1e-6) g.notes.push(n);
      else groups.push({ start: n.start, end: n.start + n.dur, notes: [n] });
      const last = groups[groups.length - 1];
      last.end = Math.max(last.end, n.start + n.dur);
    }
    // her grup için seçenekler
    const opts = groups.map((g) => {
      if (g.notes.length === 1) {
        const m = g.notes[0].midi;
        return [1, 2, 3, 4, 5].map((f) => ({ pairs: [[m, f]], cost: nodeCost(f, m) }));
      }
      const pairs = chordFingers(g.notes.map((n) => n.midi), hand);
      return [{ pairs, cost: 0 }];
    });
    const trans = (A, B, gap) => {
      let best = Infinity;
      for (const [pa, fa] of A.pairs) for (const [pb, fb] of B.pairs) best = Math.min(best, pairCost(fa, pa, fb, pb, hand));
      best += 0.3 * Math.abs(handPos(A, hand) - handPos(B, hand)); // el gereksiz yere kaymasın
      return gap >= 1 ? best * 0.35 : gap >= 0.24 ? best * 0.5 : best;
    };
    // Viterbi
    const cost = [opts[0].map((o) => o.cost)];
    const back = [opts[0].map(() => -1)];
    for (let i = 1; i < groups.length; i++) {
      const gap = groups[i].start - groups[i - 1].end;
      const ci = [], bi = [];
      opts[i].forEach((o) => {
        let best = Infinity, arg = 0;
        opts[i - 1].forEach((po, j) => {
          const c = cost[i - 1][j] + trans(po, o, gap);
          if (c < best) { best = c; arg = j; }
        });
        ci.push(best + o.cost);
        bi.push(arg);
      });
      cost.push(ci);
      back.push(bi);
    }
    let k = cost[cost.length - 1].indexOf(Math.min(...cost[cost.length - 1]));
    for (let i = groups.length - 1; i >= 0; i--) {
      const o = opts[i][k];
      const used = new Set();
      for (const n of groups[i].notes) {
        const pr = o.pairs.find(([m, f]) => m === n.midi && !used.has(f));
        if (pr) { n.finger = pr[1]; used.add(pr[1]); }
      }
      k = back[i][k];
    }
  }

  NO.assignFingers = function (notes) {
    fingerHand(notes, 'R');
    fingerHand(notes, 'L');
    return notes;
  };
  NO.pairCost = pairCost;
})(window.NO = window.NO || {});
