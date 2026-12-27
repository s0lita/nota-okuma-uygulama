/* Sağ pedal (sustain): nerede basılır, nerede yenilenir. Her şarkıda notalara bakarak bulunur.
   Kural: armoni değişince ya da sesler birbirine karışınca yenile; ayak yetişemeyecekse ya da hep karışıyorsa hiç basma. */
(function (NO) {
  'use strict';

  /* iki ses birlikte çınlayınca ne kadar bulanık: yarım ve tam ses aralıkları; kalında daha çok */
  function rub(a, b) {
    const d = Math.abs(a - b) % 12, r = d === 1 || d === 11 ? 1 : d === 2 || d === 10 ? 0.55 : 0;
    const lo = Math.min(a, b), near = Math.abs(a - b) < 12 ? 1 : 0.5;
    return r * near * (lo < 55 ? 1.5 : lo < 60 ? 1.1 : lo < 72 ? 0.9 : 0.45);
  }

  /* a–b arası tek basışta: önceki sesler sonrakilerin üstünde ne kadar kirli kalır */
  function mud(ns, a, b) {
    const first = new Map(); let s = 0;
    for (const n of ns) if (n.start >= a - 0.01 && n.start < b - 0.01 && !first.has(n.midi)) first.set(n.midi, n.start);
    const v = [...first];
    for (let i = 0; i < v.length; i++) for (let j = 0; j < v.length; j++) {
      const dt = v[j][1] - v[i][1]; if (dt < 0.1) continue;
      s += rub(v[i][0], v[j][0]) * Math.exp(-dt / 3) * Math.min(1, b - v[j][1]);
    }
    return s;
  }

  /* [{a, b}] vuruş olarak; bir aralığın sonu ötekinin başıysa orada pedal yenilenir */
  NO.pedalSpans = function (score, notes) {
    if (score.rhythm || (score.fixed && !score.drill)) return [];
    const own = (score.pedals || []).map((p) => ({ a: p[0], b: p[1] }));
    // dosyada pedal yazılıysa o geçerli; yalnız 4 ölçüden uzun işaretsiz yerler hesapla doldurulur
    const free = (m) => { let a = 0, b = score.endBeat; for (const p of own) { if (p.b <= m.start + 0.01) a = Math.max(a, p.b); else if (p.a >= m.start + m.length - 0.01) b = Math.min(b, p.a); else return false; } return b - a > 4 * m.length - 0.01; };
    const spb = 60 / (score.tempo || 100), out = [], all = notes.slice().sort((p, q) => p.start - q.start);
    let i0 = 0;
    for (const m of score.measures) {
      const a = m.start, b = a + m.length, u = 4 / m.beatType, k = Math.round(m.length / u);
      while (i0 < all.length && all[i0].start < a - 0.01) i0++;
      if (own.length && !free(m)) continue;
      const ns = []; for (let i = i0; i < all.length && all[i].start < b - 0.01; i++) ns.push(all[i]);
      if (!ns.length) continue;
      // en az ayak hareketiyle temiz kalan bölünüş; ayak bundan sık oynamaz
      const cut = (n) => Array.from({ length: n }, (_, i) => a + (m.length * i) / n), opts = [[a]];
      const quick = (len) => len * spb < 1.1;
      if (quick(m.length)) continue; // eksik ölçü (auftakt) ya da çok hızlı parça
      if (k % 2 === 0 && !quick(m.length / 2)) opts.push(cut(2));
      if (k === 3 && !quick(2 * u)) opts.push([a, a + 2 * u]);
      if (k === 3 && !quick(u)) opts.push(cut(3));
      if (k % 4 === 0 && !quick(m.length / 4)) opts.push(cut(4));
      const o = opts.find((x) => x.every((t, q) => mud(ns, t, x[q + 1] || b) < 1));
      if (!o) continue; // hep karışıyor: burada pedalsız daha temiz
      // ölçü sonunda iki el de susuyorsa ayak da kalkar
      const last = Math.max(...ns.map((n) => n.start + n.dur)), end = b - last > 0.9 * u ? last : b;
      o.forEach((t, i) => { const e = Math.min(end, o[i + 1] || b); if (!quick(e - t + 0.01) || (e - t) * spb > 0.7) out.push({ a: t, b: e }); });
    }
    return own.concat(out).sort((p, q) => p.a - q.a);
  };

  /* bu anda ayak ne yapar: down | change | hold | up | '' */
  NO.pedalAt = function (spans, t) {
    for (let i = 0; i < spans.length; i++) {
      const s = spans[i], p = spans[i - 1];
      if (Math.abs(s.a - t) < 0.05) return p && s.a - p.b < 0.05 ? 'change' : 'down';
      if (Math.abs(s.b - t) < 0.05) return spans[i + 1] && spans[i + 1].a - s.b < 0.05 ? 'change' : 'up';
      if (s.a < t && t < s.b) return 'hold';
      if (s.a > t) break;
    }
    return '';
  };

  /* pedalla çalınca nota ne kadar çınlar: basıldığı aralığın sonuna ya da aynı tuşa yeniden basılana kadar */
  NO.pedalRing = function (spans, notes) {
    const m = new Map(), next = new Map(), list = notes.slice().sort((p, q) => q.start - p.start);
    for (const n of list) {
      const e = n.start + n.dur, s = spans.find((x) => x.a <= e - 0.02 && e < x.b), nx = next.get(n.midi);
      let end = s ? s.b : e; if (nx != null && nx > n.start) end = Math.min(end, Math.max(nx, Math.min(e, nx)));
      m.set(n.id, Math.max(0.1, end - n.start)); next.set(n.midi, n.start);
    }
    return m;
  };

  /* Pedal çalışıyor mu? Aynı tuşa iki kez kısaca basılır: önce pedalsız, sonra pedal basılıyken. Sesin ne kadar sürdüğü karşılaştırılır. */
  NO.PedalTest = class {
    constructor() { this.t = 0; this.floor = null; this.q = []; this.len = []; this.on = null; this.still = 0; }
    /* r: ses şiddeti, sec: parçanın süresi. Dönen: null | 'ready' | 'heard' | 'one' | 'done' */
    feed(r, sec) {
      this.t += sec;
      if (this.floor == null) { this.q.push(r); if (this.t < 0.7) return null; this.q.sort((a, b) => a - b); this.floor = Math.max(1e-5, this.q[this.q.length >> 1]); return 'ready'; }
      if (!this.on) {
        const quiet = r < Math.max(this.floor * 2.5, (this.top || 0) * 0.08);
        this.still = quiet ? this.still + sec : this.go ? this.still : 0;
        if (this.still > 0.35) this.go = true; // önceki ses tam bitsin
        if (this.go && r > Math.max(this.floor * 6, 0.002)) { this.on = { t: 0, max: r }; return 'heard'; }
        return null;
      }
      const o = this.on; o.t += sec; o.max = Math.max(o.max, r); o.low = r < Math.max(o.max * 0.1, this.floor * 2) ? (o.low || 0) + sec : 0;
      if (o.low < 0.08 && o.t < 4) return null;
      this.on = null; this.go = false; this.still = 0;
      const d = o.t - (o.low || 0); if (d < 0.09) return null; // tıkırtı
      this.top = o.max; this.len.push(d);
      return this.len.length < 2 ? 'one' : 'done';
    }
    /* ok | reverse (ters çalışıyor) | long (ilkinde de uzadı) | none */
    result() { const [a, b] = this.len; return b >= 0.9 && b >= a * 1.7 ? 'ok' : a >= 0.9 && a >= b * 1.7 ? 'reverse' : a >= 0.9 ? 'long' : 'none'; }
  };

  /* pedal alıştırmaları */
  const drill = (id, title, desc, tip, def, up) => ({
    id, title, desc, level: 'Pedal',
    make: () => { const s = NO.buildSong(Object.assign({ title: 'Pedal: ' + title, tempo: 60 }, def)); s.pedals = s.measures.map((m) => [m.start, m.start + (up || m.length)]); return Object.assign(s, { fixed: true, drill: true, tip }); },
  });
  NO.PEDAL = [
    drill('p1', 'Bas ve kaldır', 'Tek nota ve ayağın. Parmağını kaldırsan bile ses sürer.', 'Notayı çal, hemen ardından pedala bas. Sonra <b>parmağını kaldır:</b> ses sürmeli. Mor çizgi bitince ayağını kaldır: ses susmalı.',
      { R: ['C4:1:1 r:3', 'E4:1:3 r:3', 'G4:1:5 r:3', 'E4:1:3 r:3', 'C4:1:1 r:3', 'G4:1:5 r:3', 'E4:1:3 r:3', 'C4:1:1 r:3'], L: [] }, 3),
    drill('p2', 'Temiz yenile', 'Pedalın asıl sırrı: yeni notayla ayağını kaldır, hemen geri bas.', 'Yeni notaya bastığın <b>anda ayağını kaldır, hemen geri bas</b>. Ses hiç kesilmez ama eski nota silinir. İki ses birbirine karışıyorsa ayağını geç kaldırıyorsun demektir.',
      { R: ['C4:4:1', 'D4:4:2', 'E4:4:3', 'F4:4:4', 'G4:4:5', 'F4:4:4', 'E4:4:3', 'D4:4:2', 'C4:4:1'], L: [] }),
    drill('p3', 'İki elle pedal', 'Sol el yürür, sağ el şarkı söyler, ayağın hepsini birbirine bağlar.', 'Ayağın hep <b>sol elin kalın notasıyla</b> birlikte yenilenir: her ölçünün ilk vuruşunda kaldır, hemen geri bas.',
      { R: ['E4:4:3', 'E4:2:3 C4:2:1', 'F4:4:4', 'D4:4:2', 'E4:2:3 G4:2:5', 'E4:4:3', 'F4:2:4 D4:2:2', 'C4:4:1'], L: ['C3:2:5 G3:2:1', 'A2:2:5 E3:2:1', 'F2:2:5 C3:2:1', 'G2:2:5 D3:2:1', 'C3:2:5 G3:2:1', 'A2:2:5 E3:2:1', 'G2:2:5 D3:2:1', 'C3:2:5 G3:2:1'] }),
  ];

  /* dersteki örnek: aynı ezgi pedalsız, temiz pedallı ve hiç yenilenmeden */
  NO.pedalDemo = function (kind) {
    const bars = [[48, 55, 60, 64, 67, 64], [45, 52, 57, 60, 64, 60], [41, 48, 57, 60, 65, 60], [43, 50, 59, 62, 67, 62], [48, 55, 60, 64, 72]], ev = [];
    bars.forEach((b, i) => b.forEach((m, k) => { const t = i * 3 + k * 0.5, last = i === bars.length - 1; ev.push({ midi: m, start: t, dur: kind === 'dry' ? 0.32 : kind === 'mud' ? 16.5 - t : (i + 1) * 3 - t + (last ? 1.5 : 0), vel: k ? 0.6 : 0.8, sing: kind !== 'dry' }); }));
    return ev;
  };
})(window.NO = window.NO || {});
