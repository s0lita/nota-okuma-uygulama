/* Parmak numaraları (1 = başparmak, 5 = serçe).
   Her basış için olası bütün parmaklar denenir, şarkının tamamında elin en rahat ettiği sıra seçilir.
   Kurallar: el yerinde kalsın; parmaklar birbirinin üstünden atlamasın (yalnız başparmak alttan geçebilir);
   akor tek elle tutulabilsin; başparmak ve serçe mümkünse siyah tuşa gelmesin. */
(function (NO) {
  'use strict';

  // parmak çifti: [en az, rahat en çok, zorlanarak en çok] yarım ses
  const SPAN = {
    12: [1, 5, 8], 13: [3, 7, 10], 14: [5, 9, 12], 15: [7, 12, 15],
    23: [1, 2, 4], 24: [3, 4, 6], 25: [5, 7, 9],
    34: [1, 2, 4], 35: [3, 4, 7], 45: [1, 2, 4],
  };
  const W = [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6];
  const wpos = (m) => Math.floor(m / 12) * 7 + W[m % 12]; // beyaz tuş cinsinden yer

  /* aynı anda basılan notalar için bütün parmak seçenekleri. Sol el aynadaki sağ el gibi hesaplanır (perde ters çevrilir). */
  function options(ms) {
    const n = ms.length, out = [];
    (function rec(from, f) {
      if (f.length === n) { out.push(f.slice()); return; }
      for (let x = from; x <= 5 - (n - f.length - 1); x++) { f.push(x); rec(x + 1, f); f.pop(); }
    })(1, []);
    return out.map((f) => {
      let c = 0;
      for (let i = 0; i < n; i++) {
        const black = ms[i].black;
        if (black) c += f[i] === 1 ? (n > 1 ? 0.5 : 1.6) : f[i] === 5 ? 0.4 : 0;
        if (f[i] === 4) c += 0.12;
        if (n === 1 && f[i] === 5) c += 0.08;
        for (let j = i + 1; j < n; j++) {
          const [mn, mx, mc] = SPAN[f[i] * 10 + f[j]], x = ms[j].p - ms[i].p, near = j === i + 1 ? 1 : 0.5;
          c += near * (x < mn ? (mn - x) * 0.7 : x <= mx ? 0 : x <= mc ? (x - mx) * 0.8 : (mc - mx) * 0.8 + (x - mc) * 4);
        }
      }
      // iki ucu geniş akor 1 ile 5 arasında tutulur
      if (n > 1 && ms[n - 1].p - ms[0].p >= 7) c += (f[0] - 1 + 5 - f[n - 1]) * 0.8;
      const pos = f.reduce((s, x, i) => s + ms[i].w - (x - 1), 0) / n; // başparmağın durduğu yer
      return { f, c, pos };
    });
  }

  /* A'dan B'ye geçiş. ioi: iki basış arası süre (vuruş), rest: arada boşluk (vuruş) */
  function move(a, A, b, B, ioi, rest) {
    const d = Math.abs(B.pos - A.pos), slow = rest >= 0.5 ? 0.45 : ioi >= 2 ? 0.7 : 1;
    let c = d < 0.3 ? 0 : (0.45 + 0.5 * Math.min(d, 7)) * slow;
    let worst = 0;
    for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
      const f = A.f[i], g = B.f[j], x = b[j].p - a[i].p, X = Math.abs(x);
      let k = 0;
      if (x === 0) k = f === g ? 0 : 2.6;
      else if (f === g) k = a.length + b.length > 2 ? 0.6 : 3.4 * (X <= 2 ? 0.8 : 1) + (b[j].black && !a[i].black ? 1 : 0); // aynı parmak başka tuşa kayar
      else if ((g - f) * x > 0) {
        const lo = Math.min(f, g), hi = Math.max(f, g), [mn, mx, mc] = SPAN[lo * 10 + hi];
        k = X < mn ? Math.min((mn - X) * 0.35, d >= 3 ? 0.4 : 9) : X <= mx ? 0 : X <= mc ? (X - mx) * 0.35 : 1.4; // daha uzağı zaten el taşımadır
      } else if (a.length === 1 && b.length === 1 && X <= 5 && ((f === 1 && g <= 4 && x < 0) || (g === 1 && f <= 4 && x > 0))) {
        k = 2.1 + (X <= 2 ? 0.25 * X : 0.7 * X) + (Math.max(f, g) === 4 ? 0.3 : Math.max(f, g) === 2 ? 0.5 : 0) + ((f === 1 ? a[i] : b[j]).black ? 2 : 0) - Math.min(d, 7) * 0.5 * slow; // başparmak geçişi: el akarak yer değiştirir
      } else k = X > 7 ? 2.5 : 7; // parmaklar çapraz: olmaz
      worst = Math.max(worst, k * (rest >= 0.5 && k < 7 ? 0.5 : 1) * (f === g && x && ioi >= 1.5 ? 0.6 : 1));
    }
    return c + worst;
  }

  /* iki basış önceki notaya dönülüyorsa aynı parmak; el açıkken parmak sırası bozulmasın */
  function recall(z, Z, b, B) {
    let c = 0;
    for (let i = 0; i < z.length; i++) for (let j = 0; j < b.length; j++) {
      const x = b[j].p - z[i].p, f = Z.f[i], g = B.f[j];
      if (!x) c += f === g ? 0 : 1.5;
      else if (f === g) c += Math.abs(x) <= 4 ? 0.3 : 0;
      else if ((g - f) * x < 0 && f !== 1 && g !== 1) c += 0.6;
    }
    return Math.min(c, 2.5);
  }

  function hand(notes, h) {
    const list = notes.filter((n) => n.hand === h).sort((a, b) => a.start - b.start || a.midi - b.midi), gs = [];
    for (const n of list) {
      const g = gs[gs.length - 1];
      if (g && n.start - g.start < 0.04) { g.notes.push(n); g.end = Math.max(g.end, n.start + n.dur); } else gs.push({ start: n.start, end: n.start + n.dur, notes: [n] });
    }
    if (!gs.length) return;
    for (const g of gs) {
      const uniq = [...new Set(g.notes.map((n) => n.midi))].sort((a, b) => (h === 'R' ? a - b : b - a));
      const use = uniq.length > 5 ? uniq.slice(0, 4).concat(uniq[uniq.length - 1]) : uniq; // 5'ten fazla nota tek elle basılmaz
      g.ms = use.map((m) => ({ m, p: h === 'R' ? m : -m, w: h === 'R' ? wpos(m) : -wpos(m), black: NO.isBlack(m) }));
      g.op = options(g.ms);
      // dosyada (ya da şarkıda) yazılı parmak varsa ona uy
      const fix = new Map(g.notes.filter((n) => n.fix).map((n) => [n.midi, n.fix]));
      if (fix.size) { const ok = g.op.filter((o) => g.ms.every((q, i) => !fix.has(q.m) || fix.get(q.m) === o.f[i])); if (ok.length) g.op = ok; }
    }
    // Kolay/Orta: tam sürümdeki parmağa yakın dur, seviye atlayınca el yeri değişmesin
    for (const g of gs) { const pr = new Map(g.notes.filter((n) => n.pref && !n.fix).map((n) => [n.midi, n])); if (pr.size) g.op = g.op.map((o) => { let c = o.c; g.ms.forEach((q, i) => { if (pr.has(q.m) && pr.get(q.m).pref !== o.f[i]) c += pr.get(q.m).prefW; }); return { f: o.f, c, pos: o.pos }; }); }
    // durum = (önceki basışın parmakları, bu basışın parmakları)
    const first = gs[0].op.map((o) => o.c + Math.abs(o.f[0] - 1) * 0.02), F = new Array(gs.length);
    const pick = (i, k) => { const g = gs[i], o = g.op[k]; for (const n of g.notes) { const j = g.ms.findIndex((q) => q.m === n.midi); n.finger = j >= 0 ? o.f[j] : 0; } };
    if (gs.length === 1) { pick(0, first.indexOf(Math.min(...first))); return; }
    let cost = null;
    for (let i = 1; i < gs.length; i++) {
      const A = gs[i - 1], B = gs[i], na = A.op.length, nb = B.op.length, nc = new Float64Array(na * nb), bk = new Int32Array(na * nb), Z = i > 1 ? gs[i - 2] : null;
      const ioi = B.start - A.start, rest = B.start - A.end;
      const near = Z && B.start - Z.start <= 4 && rest < 0.5 && A.start - Z.end < 0.5;
      const mem = near ? Z.op.map((z) => B.op.map((o) => recall(Z.ms, z, B.ms, o))) : null;
      for (let x = 0; x < na; x++) for (let y = 0; y < nb; y++) {
        const m = move(A.ms, A.op[x], B.ms, B.op[y], ioi, rest) + B.op[y].c;
        if (!Z) { nc[x * nb + y] = first[x] + m; continue; }
        let best = Infinity, at = 0;
        for (let z = 0; z < Z.op.length; z++) { const c = cost[z * na + x] + (mem ? mem[z][y] : 0); if (c < best - 1e-9) { best = c; at = z; } }
        nc[x * nb + y] = best + m; bk[x * nb + y] = at;
      }
      cost = nc; F[i] = bk;
    }
    let q = 0; for (let k = 1; k < cost.length; k++) if (cost[k] < cost[q] - 1e-9) q = k;
    for (let i = gs.length - 1; i >= 1; i--) {
      const nb = gs[i].op.length, y = q % nb, x = (q - y) / nb;
      pick(i, y);
      if (i === 1) pick(0, x); else q = F[i][q] * gs[i - 1].op.length + x;
    }
    // başparmak geçişlerini işaretle: ekranda nasıl yapılacağı söylenir
    for (let i = 1; i < gs.length; i++) {
      const a = gs[i - 1], b = gs[i];
      if (a.ms.length > 1 || b.ms.length > 1 || b.start - a.end >= 0.5) continue;
      const f = a.notes[0].finger, g = b.notes[0].finger, x = b.ms[0].p - a.ms[0].p;
      if (x && f !== g && (g - f) * x < 0 && Math.abs(x) <= 5) b.notes.forEach((n) => { n.cross = g === 1 ? 'under' : 'over'; });
    }
  }

  NO.assignFingers = function (notes) {
    for (const n of notes) { n.finger = 0; n.cross = null; n.shift = false; }
    hand(notes, 'R'); hand(notes, 'L');
    return notes;
  };
})(window.NO = window.NO || {});
