/* Notaları sadeleştirme: Kolay / Orta / Orijinal */
(function (NO) {
  'use strict';

  function clone(n) {
    return Object.assign({}, n, { origId: n.id });
  }

  /* Her ızgara noktasında tek nota bırakır (sağ el: en üstteki = melodi, sol el: en alttaki = bas). */
  function lineReduce(notes, hand, grid, score) {
    const byStart = new Map();
    for (const n of notes) {
      const qs = Math.round(n.start / grid) * grid;
      const cur = byStart.get(qs);
      if (!cur || (hand === 'R' ? n.midi > cur.midi : n.midi < cur.midi)) byStart.set(qs, n);
    }
    const starts = [...byStart.keys()].sort((a, b) => a - b);
    const out = [];
    starts.forEach((s, i) => {
      const n = byStart.get(s);
      const next = i + 1 < starts.length ? starts[i + 1] : Infinity;
      let d = Math.max(grid, Math.round(n.dur / grid) * grid);
      d = Math.min(d, next - s);
      const m = score.measures[NO.measureIndexAt(score, s)];
      const mEnd = m.start + m.length;
      if (s + d > mEnd + 1e-6 && mEnd - s > 1e-6) d = mEnd - s;
      if (d <= 1e-6) return;
      out.push(Object.assign(clone(n), { start: s, dur: d }));
    });
    return out;
  }

  /* Sol el (kolay): her yarım ölçüde (ya da ölçüde) tek bir uzun bas notası. */
  function bassReduce(notes, score) {
    const out = [];
    const sorted = notes.slice().sort((a, b) => a.start - b.start);
    let idx = 0;
    for (const m of score.measures) {
      const halves = m.beats % 2 === 0 || m.beats === 6;
      const parts = halves && m.length >= 2 ? 2 : 1;
      const wl = m.length / parts;
      for (let k = 0; k < parts; k++) {
        const ws = m.start + k * wl, we = ws + wl;
        while (idx < sorted.length && sorted[idx].start < ws - 0.01) idx++;
        let j = idx, best = null, first = Infinity;
        while (j < sorted.length && sorted[j].start < we - 0.01) {
          const n = sorted[j];
          if (!best || n.midi < best.midi) best = n;
          first = Math.min(first, n.start);
          j++;
        }
        if (!best) continue;
        let s = Math.max(ws, Math.round(first));
        if (s >= we - 1e-6) s = ws;
        out.push(Object.assign(clone(best), { start: s, dur: we - s }));
      }
    }
    return out;
  }

  NO.LEVELS = {
    easy: { label: 'Kolay', desc: 'Sağ el sadece melodi (dörtlük ritimle), sol el her yarım ölçüde tek bas notası.' },
    medium: { label: 'Orta', desc: 'Sağ el melodi (sekizlik ritimle), sol el her vuruşta bas notası.' },
    original: { label: 'Orijinal', desc: 'Dosyadaki tüm notalar, değiştirilmeden.' },
  };

  NO.simplify = function (score, level) {
    let out;
    if (level === 'original') {
      out = score.notes.map(clone);
    } else if (score.arr && score.arr[level]) { // bestecinin kendi düzenlemesi: parmaklarıyla birlikte
      out = score.arr[level]().map(clone);
    } else {
      const R = score.notes.filter((n) => n.hand === 'R');
      const L = score.notes.filter((n) => n.hand === 'L');
      if (level === 'medium') out = lineReduce(R, 'R', 0.5, score).concat(lineReduce(L, 'L', 1, score));
      else out = lineReduce(R, 'R', 1, score).concat(bassReduce(L, score));
    }
    // Azaltılan nota dizisinde parmaklar yeniden hesaplanır ama şarkıda öğretilen el yeri korunmaya çalışılır (pref)
    if (level !== 'original' && !score.arr) { const full = score.notes.map(clone); NO.assignFingers(full); const f = new Map(full.map((n) => [n.origId, n.finger])); out.forEach((n) => { n.pref = n.fix || f.get(n.origId) || 0; n.prefW = n.fix ? 0.4 : 0.05; }); }
    if (!score.arr) for (const h of ['R', 'L']) if (out.filter((n) => n.hand === h).length !== score.notes.filter((n) => n.hand === h).length) out.forEach((n) => { if (n.hand === h) n.fix = 0; });
    out.sort((a, b) => a.start - b.start || a.midi - b.midi);
    out.forEach((n, i) => (n.id = i));
    return out;
  };
})(window.NO = window.NO || {});
