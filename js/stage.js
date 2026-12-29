/* Akan nota: nota soldan akar, okuma çizgisi sabit durur. Canvas üstüne gerçek nota yazı tipiyle çizilir. */
(function (NO) {
  'use strict';

  const G = { whole: '\uE0A2', half: '\uE0A3', black: '\uE0A4', treble: '\uE050', bass: '\uE062', flat: '\uE260', nat: '\uE261', sharp: '\uE262', dsharp: '\uE263', dflat: '\uE264' };
  const FLAG = { 1: ['\uE240', '\uE241'], 2: ['\uE242', '\uE243'], 3: ['\uE244', '\uE245'] };
  const REST = { 4: '\uE4E3', 2: '\uE4E4', 1: '\uE4E5', 0.5: '\uE4E6', 0.25: '\uE4E7', 0.125: '\uE4E8' };
  const ACC = { '-2': G.dflat, '-1': G.flat, 0: G.nat, 1: G.sharp, 2: G.dsharp };
  const STAFF = { R: { top: 38, bot: 30, mid: 34 }, L: { top: 26, bot: 18, mid: 22 } };
  const KEYPOS = { R: { s: [38, 35, 39, 36, 33, 37, 34], f: [34, 37, 33, 36, 32, 35, 31] }, L: { s: [24, 21, 25, 22, 19, 23, 20], f: [20, 23, 19, 22, 18, 21, 17] } };
  const SHARPS = [3, 0, 4, 1, 5, 2, 6], FLATS = [6, 2, 5, 1, 4, 0, 3];
  const THEME = {
    warm: { paper: '#f6f0e1', R: '#1c62be', L: '#c0500c', ink: '#2b2a24', soft: '#8c8572', line: '#b9ae97', P: '#7a3fb5', ok: '#12814b', bad: '#c93434', now: '#f7bf2e' },
    dark: { paper: '#131b1e', R: '#74b0ff', L: '#ff9c57', ink: '#e6ebea', soft: '#87989c', line: '#56696f', P: '#c79bff', ok: '#52d495', bad: '#ff8276', now: '#ffcf4a' },
    light: { paper: '#ffffff', R: '#1f6fd6', L: '#d9661a', ink: '#17262b', soft: '#8b9a9f', line: '#b3bfc2', P: '#7d3fc4', ok: '#159a5b', bad: '#d43c3c', now: '#ffcf4a' },
  };
  const COL = Object.assign({}, THEME.dark);
  NO.stageTheme = (t) => Object.assign(COL, THEME[t]);
  // [süre, baş, bayrak sayısı, nokta]
  const VALS = [[4, 'whole', 0, 0], [3, 'half', 0, 1], [2, 'half', 0, 0], [1.5, 'black', 0, 1], [1, 'black', 0, 0], [0.75, 'black', 1, 1], [0.5, 'black', 1, 0], [0.375, 'black', 2, 1], [0.25, 'black', 2, 0], [0.125, 'black', 3, 0]];
  const near = (a, b) => Math.abs(a - b) < 0.03;

  function value(d) {
    for (const [t, v, n] of [[1 / 3, [1 / 3, 'black', 1, 0], 3], [2 / 3, [2 / 3, 'black', 0, 0], 3], [1 / 6, [1 / 6, 'black', 2, 0], 6]]) if (near(d, t)) return { d: v[0], head: v[1], flags: v[2], dot: v[3], tup: n };
    const v = VALS.find((x) => x[0] <= d + 0.03) || VALS[VALS.length - 1];
    return { d: v[0], head: v[1], flags: v[2], dot: v[3], tup: 0 };
  }

  class Stage {
    constructor(canvas) {
      this.cv = canvas; this.cx = canvas.getContext('2d'); this.opts = { names: true, fingers: true, style: 'solfege' };
      this.cam = 0; this.w = this.h = 0;
      this.ready = document.fonts && document.fonts.load ? document.fonts.load('40px KnNota', G.treble).catch(() => {}) : Promise.resolve();
    }

    /* score, notes: tüm şarkı; hand: gösterilecek el(ler); from-to: çalışılan bölüm */
    set(score, notes, hand, from, to, ped) {
      Object.assign(this, { score, hand, from, to, ped: ped || [] });
      this.staves = hand === 'both' ? ['R', 'L'] : [hand];
      this.notes = notes.filter((n) => this.staves.includes(n.hand));
      this.engrave();
      this.resize(true);
    }

    engrave() {
      const { score, notes } = this;
      this.bars = score.measures.map((m) => ({ m, R: [], L: [], rests: [], tups: [] }));
      const keyAlter = (step) => { const f = score.fifths, i = f > 0 ? SHARPS.indexOf(step) : FLATS.indexOf(step); return i >= 0 && i < Math.abs(f) ? Math.sign(f) : 0; };
      for (const h of this.staves) {
        const list = notes.filter((n) => n.hand === h).sort((a, b) => a.start - b.start || a.midi - b.midi);
        const gs = [];
        for (const n of list) { const g = gs[gs.length - 1]; if (g && n.start - g.start < 0.04) g.notes.push(n); else gs.push({ start: n.start, hand: h, notes: [n] }); }
        let heard = 0; // bu ana kadar ses var: sus yazma
        let gi = 0;
        for (const bar of this.bars) {
          const m = bar.m, end = m.start + m.length, state = new Map();
          let pos = m.start;
          const rest = (a, b) => { a = Math.max(a, heard); while (b - a > 0.2) { const off = a - m.start; let v = [2, 1, 0.5, 0.25].find((x) => x <= b - a + 0.03 && near(off / x, Math.round(off / x))); if (!v) break; bar.rests.push({ at: a, v, hand: h }); a += v; } };
          const mine = [];
          while (gi < gs.length && gs[gi].start < end - 0.02) mine.push(gs[gi++]);
          if (!mine.length) { if (heard < m.start + 0.1) bar.rests.push({ at: m.start + m.length / 2, v: 4, hand: h, full: true }); continue; }
          mine.forEach((g, i) => {
            const nx = i + 1 < mine.length ? mine[i + 1].start : end, gap = nx - g.start;
            let d = Math.min(gap, Math.max(...g.notes.map((n) => n.dur)));
            if (d >= gap * 0.6 && gap <= 4.03) d = gap; // kısa kesilen (staccato) notalar yanında gereksiz sus olmasın
            rest(pos, g.start);
            g.val = value(d);
            pos = g.start + g.val.d;
            heard = Math.max(heard, g.start + Math.max(d, ...g.notes.map((n) => n.dur)));
            g.dias = g.notes.map((n) => NO.diatonic(n));
            const mid = STAFF[h].mid, hi = Math.max(...g.dias), lo = Math.min(...g.dias);
            g.up = mid - lo > hi - mid;
            g.notes.forEach((n, k) => {
              const dia = g.dias[k], was = state.has(dia) ? state.get(dia) : keyAlter(NO.STEP_IDX[n.step]);
              n.acc = n.alter !== was ? ACC[n.alter] : null;
              state.set(dia, n.alter);
            });
            // yan yana iki nota üst üste binmesin
            g.side = g.dias.map(() => 0);
            const ord = g.up ? g.dias.map((_, k) => k) : g.dias.map((_, k) => g.dias.length - 1 - k);
            for (let q = 1; q < ord.length; q++) if (Math.abs(g.dias[ord[q]] - g.dias[ord[q - 1]]) <= 1 && !g.side[ord[q - 1]]) g.side[ord[q]] = 1;
          });
          rest(pos, end);
          bar[h] = mine;
          // kirişler: aynı vuruş içindeki sekizlik ve kısalar
          const beat = m.beatType === 8 && m.beats % 3 === 0 ? 1.5 : 1;
          let run = [];
          const flush = () => {
            if (run.length > 1) {
              const ds = [].concat(...run.map((g) => g.dias)), mid = STAFF[h].mid;
              const up = mid - Math.min(...ds) > Math.max(...ds) - mid;
              run.forEach((g) => { g.up = up; g.beam = run; });
              if (run.every((g) => g.val.tup)) bar.tups.push(run);
            }
            run = [];
          };
          mine.forEach((g) => {
            const b = Math.floor((g.start - m.start + 0.02) / beat);
            if (!g.val.flags) { flush(); return; }
            if (run.length && (run.b !== b || g.start - run[run.length - 1].start > run[run.length - 1].val.d + 0.05)) flush();
            run.push(g); run.b = b;
          });
          flush();
        }
      }
    }

    resize(force) {
      const r = this.cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      if (!r.width || !r.height || !this.score) return;
      if (!force && Math.abs(r.width - this.w) < 1 && Math.abs(r.height - this.h) < 1 && dpr === this.dpr) return;
      this.w = r.width; this.h = r.height; this.dpr = dpr;
      this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr);
      // dikey yerleşim: çalışılan bölümün en ince ve en kalın notasına göre
      const inR = this.notes.filter((n) => n.start >= this.from - 0.01 && n.start < this.to - 0.01);
      const lay = {}; let y = 1.6;
      for (const h of this.staves) {
        const S = STAFF[h], ns = inR.filter((n) => n.hand === h), ds = ns.map((n) => NO.diatonic(n));
        const cnt = {}; let stack = 1; ns.forEach((n) => { const k = n.start.toFixed(1); cnt[k] = (cnt[k] || 0) + 1; stack = Math.max(stack, cnt[k]); });
        stack = Math.min(stack, 4);
        // sap ve kirişler parmak numarasına ya da nota adına değmesin
        let above = Math.max(1.6, (Math.max(S.top, ...ds) - S.top) / 2 + 1.2), below = Math.max(1.6, (S.bot - Math.min(S.bot, ...ds)) / 2 + 1.2);
        for (const bar of this.bars) if (bar.m.start >= this.from - 0.01 && bar.m.start < this.to - 0.01) for (const q of bar[h]) {
          if (q.val.head === 'whole') continue;
          const all = q.beam ? [].concat(...q.beam.map((z) => z.dias)) : q.dias, len = q.beam ? 4.3 : 3.7;
          if (q.up) above = Math.max(above, (Math.max(...all) - S.top) / 2 + len); else below = Math.max(below, (S.bot - Math.min(...all)) / 2 + len);
        }
        const L = (lay[h] = {});
        const f = this.opts.fingers ? stack * 1.75 : 0, nm = this.opts.names ? stack * 1.55 : 0;
        L.fy = y + f - 0.9; y += f;
        y += above; L.top = y; y += 4 + below;
        L.ny = y + 0.9; y += nm + 0.6;
      }
      this.pedOn = this.ped.some((p) => p.a < this.to - 0.01 && p.b > this.from + 0.01);
      if (this.pedOn) { lay.P = y + 0.2; y += 2.5; }
      this.g = Math.max(4.2, Math.min(20, this.h / y, this.w / 42));
      this.off = Math.max(0, (this.h - y * this.g) / 2);
      this.lay = lay;
      // yatay yerleşim: her ölçüde en sık notalara göre genişlik
      const g = this.g, pad = 2.2 * g; this.pad = pad;
      let x = 0; this.X = [];
      for (const b of this.bars) {
        const st = [...new Set([...b.R, ...b.L].map((q) => q.start))].sort((p, q) => p - q);
        let gap = b.m.length; st.concat([b.m.start + b.m.length]).forEach((v, i, a) => { if (i && v - a[i - 1] > 0.05) gap = Math.min(gap, v - a[i - 1]); });
        const acc = [...b.R, ...b.L].some((q) => q.notes.some((n) => n.acc));
        this.X.push(x);
        x += Math.max(b.m.length * 5.5 * g, (b.m.length / gap) * (acc ? 4.4 : 3.6) * g) + (acc ? g : 0);
      }
      this.X.push(x);
      const nk = Math.abs(this.score.fifths);
      this.headW = (4.9 + nk * 1.05 + 2.4 + (this.score.measures[0].beats > 9 ? 1.6 : 0)) * g;
      this.play = Math.max(this.headW + 4 * g, this.w * 0.3);
    }

    x(beat) {
      const ms = this.score.measures;
      if (beat < 0) return this.pad + beat * 5.5 * this.g; // sayma payı
      const i = NO.measureIndexAt(this.score, beat), m = ms[i];
      return this.X[i] + this.pad + ((beat - m.start) / m.length) * (this.X[i + 1] - this.X[i]);
    }

    glyph(ch, x, y, size) { this.cx.font = (size || 4 * this.g) + 'px KnNota'; this.cx.fillText(ch, x, y); }

    /* v: {beat, state: Map(nota id -> 'ok'|'bad'|'now'|'wait'), pulse} */
    draw(v) {
      if (!this.w) return;
      const c = this.cx, g = this.g, lay = this.lay;
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.clearRect(0, 0, this.w, this.h);
      c.translate(0, this.off);
      const cam = this.x(v.beat) - this.play, first = this.staves[0], last = this.staves[this.staves.length - 1];
      const Y0 = lay[first].top * g, Y1 = (lay[last].top + 4) * g;
      // okuma çizgisi
      c.fillStyle = COL.now; c.globalAlpha = 0.34 + 0.3 * (v.pulse || 0);
      rr(c, this.play - 1.35 * g, Y0 - 1.5 * g, 2.7 * g, Y1 - Y0 + 3 * g, g * 0.8); c.fill(); c.globalAlpha = 1;
      // porte
      c.strokeStyle = COL.line; c.lineWidth = Math.max(1, g * 0.11);
      const sEnd = Math.min(this.w, this.X[this.X.length - 1] + 0.4 * g - cam + 0), sBeg = Math.max(0, this.x(0) - this.pad - cam - 40 * g);
      for (const h of this.staves) for (let k = 0; k < 5; k++) { const y = Math.round((lay[h].top + k) * g) + 0.5; c.beginPath(); c.moveTo(sBeg, y); c.lineTo(sEnd, y); c.stroke(); }
      c.textBaseline = 'alphabetic';
      for (let i = 0; i < this.bars.length; i++) {
        const xa = this.X[i] - cam, xb = this.X[i + 1] - cam;
        if (xb < -3 * g) continue;
        if (xa > this.w + 6 * g) break;
        const bar = this.bars[i], m = bar.m, out = m.start < this.from - 0.01 || m.start >= this.to - 0.01;
        c.globalAlpha = 1;
        if (i) line(c, xa, Y0, xa, Y1, COL.soft, Math.max(1, g * 0.14));
        if (i === this.bars.length - 1) { line(c, xb - 0.6 * g, Y0, xb - 0.6 * g, Y1, COL.soft, g * 0.14); line(c, xb, Y0, xb, Y1, COL.ink, g * 0.4); }
        c.fillStyle = COL.soft; c.font = '600 ' + Math.max(11, g * 0.95) + 'px system-ui, sans-serif'; c.textAlign = 'right';
        c.fillText(m.number, xa + 0.5 * g, Y0 - 0.5 * g);
        c.globalAlpha = out ? 0.28 : 1;
        for (const r of bar.rests) this.rest(r, cam);
        for (const h of this.staves) for (const q of bar[h]) this.group(q, cam, v.state, out);
        for (const h of this.staves) { const seen = new Set(); for (const q of bar[h]) if (q.beam && !seen.has(q.beam)) { seen.add(q.beam); this.beam(q.beam, cam); } }
        for (const t of bar.tups) { const a = t[0], b = t[t.length - 1], y = a.stemY + (a.up ? -0.6 : 1.3) * g; c.fillStyle = COL.ink; c.textAlign = 'center'; c.font = 'italic 700 ' + g * 1.1 + 'px system-ui, sans-serif'; c.fillText(a.val.tup, (this.x(a.start) + this.x(b.start)) / 2 - cam, y); }
      }
      if (this.pedOn) this.pedal(cam);
      c.globalAlpha = 1;
      this.head(Y0, Y1);
      if (this.pedOn) this.foot(v.beat);
    }

    /* pedal çizgisi: çizgi boyunca ayak basılı, sivri yerde yenilenir, sonunda kalkar */
    pedal(cam) {
      const c = this.cx, g = this.g, y = (this.lay.P + 1.7) * g, up = y - 1.1 * g, sp = this.ped, w = Math.max(1.5, g * 0.17);
      c.font = '700 ' + Math.max(11, g * 1.05) + 'px system-ui, sans-serif'; c.textAlign = 'left';
      sp.forEach((p, i) => {
        const xa = this.x(p.a) - cam, xb = this.x(Math.min(p.b, this.score.endBeat)) - cam;
        if (xb < 0 || xa > this.w + g) return;
        const out = p.a < this.from - 0.01 || p.a >= this.to - 0.01, was = i > 0 && p.a - sp[i - 1].b < 0.05, next = i + 1 < sp.length && sp[i + 1].a - p.b < 0.05;
        const s = xa + (was ? 0 : 0.3 * g), e = next ? xb : xb - 0.9 * g;
        c.globalAlpha = out ? 0.05 : 0.14; c.fillStyle = COL.P; c.fillRect(s, up, Math.max(0, e - s), y - up);
        c.globalAlpha = out ? 0.28 : 1; c.strokeStyle = COL.P; c.lineWidth = w; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(s, up);
        if (was) c.lineTo(s + 0.5 * g, y); else c.lineTo(s, y);
        c.lineTo(next ? e - 0.5 * g : e, y); c.lineTo(e, up); c.stroke();
        c.fillStyle = COL.P; const t = was ? 'yenile' : 'bas', tw = c.measureText(t).width, free = (l, r) => r < this.play - 3.2 * g || l > this.play + 3.2 * g; // okuma çizgisindeki yazıyla üst üste binmesin
        if (e - s > tw + 1.6 * g && free(s + 0.8 * g, s + 0.8 * g + tw)) c.fillText(t, s + 0.8 * g, y - 0.28 * g);
        if (!next && e - s > tw + c.measureText('kaldır').width + 3 * g && free(e - 0.5 * g - c.measureText('kaldır').width, e)) { c.textAlign = 'right'; c.fillText('kaldır', e - 0.5 * g, y - 0.28 * g); c.textAlign = 'left'; }
      });
    }

    /* okuma çizgisinde: ayağın şu an ne yapacağı */
    foot(beat) {
      const near = this.ped.reduce((b, p) => { for (const t of [p.a, p.b]) if (Math.abs(t - beat) < Math.abs(b - beat)) b = t; return b; }, 1e9);
      const a = NO.pedalAt(this.ped, Math.abs(near - beat) < 0.3 ? near : beat), t = { down: 'BAS', change: 'YENİLE', hold: 'TUT', up: 'KALDIR' }[a]; if (!t) return;
      const c = this.cx, g = this.g, fs = Math.max(12, 1.15 * g), y = Math.min((this.lay.P + 1.15) * g, this.h - (this.off || 0) - fs * 0.85);
      c.font = '800 ' + fs + 'px system-ui, sans-serif'; const w = c.measureText(t).width + 1.4 * g, strong = a !== 'hold';
      c.fillStyle = COL.paper; rr(c, this.play - w / 2, y - fs * 0.8, w, fs * 1.6, fs * 0.8); c.fill();
      c.globalAlpha = strong ? 1 : 0.3; c.fillStyle = COL.P; rr(c, this.play - w / 2, y - fs * 0.8, w, fs * 1.6, fs * 0.8); c.fill(); c.globalAlpha = 1;
      c.fillStyle = strong ? COL.paper : COL.P; c.textAlign = 'center'; c.fillText(t, this.play, y + fs * 0.36);
    }

    /* sabit duran anahtarlar */
    head(Y0, Y1) {
      const c = this.cx, g = this.g, w = this.headW;
      const gr = c.createLinearGradient(w - 1.6 * g, 0, w, 0); gr.addColorStop(0, COL.paper); gr.addColorStop(1, COL.paper + '00');
      c.fillStyle = gr; c.fillRect(0, -this.off, w, this.h);
      c.textAlign = 'left';
      const m = this.score.measures[0], f = this.score.fifths;
      for (const h of this.staves) {
        const top = this.lay[h].top * g;
        for (let k = 0; k < 5; k++) line(c, 0.8 * g, Math.round(top + k * g) + 0.5, w - 1.4 * g, Math.round(top + k * g) + 0.5, COL.line, Math.max(1, g * 0.11));
        c.fillStyle = COL[h];
        if (h === 'R') this.glyph(G.treble, 1.1 * g, top + 3 * g); else this.glyph(G.bass, 1.1 * g, top + g);
        c.fillStyle = COL.ink;
        for (let k = 0; k < Math.abs(f); k++) this.glyph(f > 0 ? G.sharp : G.flat, (4.2 + k * 1.05) * g, top + ((STAFF[h].top - KEYPOS[h][f > 0 ? 's' : 'f'][k]) / 2) * g);
        const dig = (n, y) => { const s = String(n).replace(/\d/g, (d) => String.fromCharCode(0xe080 + +d)); this.glyph(s, (4.4 + (f ? 0.5 : 0) + Math.abs(f) * 1.05 + (m.beats > 9 && n < 10 ? 0.8 : 0)) * g, y); };
        dig(m.beats, top + g); dig(m.beatType, top + 3 * g);
      }
      line(c, 0.8 * g, Y0, 0.8 * g, Y1, COL.ink, g * 0.16);
      if (this.pedOn) { c.fillStyle = COL.P; c.font = 'italic 800 ' + Math.max(13, 1.5 * g) + 'px Georgia, serif'; c.fillText('Ped.', 1.1 * g, (this.lay.P + 1.65) * g); }
    }

    rest(r, cam) {
      const c = this.cx, g = this.g, top = this.lay[r.hand].top;
      c.fillStyle = COL.soft; c.textAlign = 'center';
      this.glyph(REST[r.v], this.x(r.at) - cam, (top + (r.v === 4 ? 1 : 2)) * g);
    }

    group(q, cam, state, out) {
      const c = this.cx, g = this.g, h = q.hand, S = STAFF[h], top = this.lay[h].top, x = this.x(q.start) - cam, hw = q.val.head === 'whole' ? 0.84 : 0.59;
      const yOf = (d) => (top + (S.top - d) / 2) * g, a0 = c.globalAlpha;
      const hi = Math.max(...q.dias), lo = Math.min(...q.dias);
      for (let d = S.bot - 2; d >= lo; d -= 2) line(c, x - 1.05 * g, yOf(d), x + 1.05 * g, yOf(d), COL.soft, Math.max(1, g * 0.14));
      for (let d = S.top + 2; d <= hi; d += 2) line(c, x - 1.05 * g, yOf(d), x + 1.05 * g, yOf(d), COL.soft, Math.max(1, g * 0.14));
      const colOf = (n) => { const s = state && state.get(n.id); return s === 'ok' ? COL.ok : s === 'bad' ? COL.bad : COL[h]; };
      q.notes.forEach((n, k) => {
        const y = yOf(q.dias[k]), sx = q.side[k] ? (q.up ? 1 : -1) * 1.12 * g : 0, col = colOf(n);
        // ne kadar basılı tutulacağını gösteren iz
        const e = this.x(Math.min(n.start + n.dur, this.score.endBeat)) - cam - 0.9 * g;
        if (e > x + g) { c.fillStyle = col; c.globalAlpha = a0 * 0.17; rr(c, x, y - 0.36 * g, e - x, 0.72 * g, 0.36 * g); c.fill(); c.globalAlpha = a0; }
        c.fillStyle = col; c.textAlign = 'left';
        this.glyph(G[q.val.head], x - hw * g + sx, y);
        if (n.acc) { c.textAlign = 'right'; this.glyph(n.acc, x - 0.95 * g - (q.side.some(Boolean) && !q.up ? 1.1 * g : 0) - (k % 2 && q.notes[k - 1] && q.notes[k - 1].acc ? 1.1 * g : 0), y); }
        if (q.val.dot) { c.beginPath(); c.arc(x + 1.25 * g + Math.max(0, sx), y - (q.dias[k] % 2 === S.top % 2 ? 0.5 * g : 0), 0.2 * g, 0, 7); c.fill(); }
      });
      if (q.val.head !== 'whole') {
        const sx = x + (q.up ? 1 : -1) * (hw - 0.06) * g, yb = yOf(q.up ? lo : hi);
        if (!q.beam) {
          const len = 3.4 + (q.val.flags > 2 ? 0.8 : 0);
          q.stemY = yOf(q.up ? hi : lo) + (q.up ? -len : len) * g;
          // çok uzaktaki notaların sapı porte ortasına uzanır
          const mid = yOf(S.mid); if (q.up ? q.stemY > mid : q.stemY < mid) q.stemY = mid;
          line(c, sx, yb, sx, q.stemY, COL[h], g * 0.13);
          if (q.val.flags) { c.fillStyle = COL[h]; c.textAlign = 'left'; this.glyph(FLAG[q.val.flags][q.up ? 0 : 1], sx - 0.06 * g, q.stemY); }
        } else { q.sx = sx; q.yb = yb; q.ye = yOf(q.up ? hi : lo); }
      }
      // parmaklar üstte, isimler altta: gözün yeri hep aynı olsun
      const L = this.lay[h], ord = q.notes.slice().reverse();
      c.textAlign = 'center';
      if (this.opts.names) ord.slice(0, 4).forEach((n, k) => {
        const cnt = this.opts.count, t = cnt ? NO.countLabel(this.score, n) : NO.noteName(n, this.opts.style), y = (L.ny + k * 1.55) * g, fs = Math.max(11, 1.3 * g);
        // hangi Do: küçük numara (Do₄ = Orta Do)
        const o = cnt ? '' : this.opts.oct === 'all' || (this.opts.oct === 'on' && n.midi % 12 === 0) ? String(n.octave) : '';
        c.font = '700 ' + fs + 'px system-ui, sans-serif';
        const tw = c.measureText(t).width, ow = o ? fs * 0.5 : 0;
        const put = () => { c.textAlign = 'left'; c.fillText(t, x - (tw + ow) / 2, y); if (o) { c.font = '700 ' + fs * 0.74 + 'px system-ui, sans-serif'; c.fillText(o, x - (tw + ow) / 2 + tw + fs * 0.05, y + fs * 0.16); } c.textAlign = 'center'; };
        if (NO.isBlack(n.midi)) { const w = tw + ow + 0.7 * g; c.fillStyle = COL.ink; rr(c, x - w / 2, y - fs * 0.92, w, fs * 1.2, fs * 0.3); c.fill(); c.fillStyle = COL.paper; } else c.fillStyle = colOf(n);
        put();
      });
      if (this.opts.fingers) ord.slice(0, 4).forEach((n, k, a) => {
        if (!n.finger) return;
        const y = (L.fy - (a.length - 1 - k) * 1.75) * g, r = Math.max(8, 0.82 * g);
        c.fillStyle = COL[h]; c.globalAlpha = a0 * (n.shift ? 1 : 0.13); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.globalAlpha = a0;
        c.fillStyle = n.shift ? COL.paper : COL[h]; c.font = '700 ' + r * 1.45 + 'px system-ui, sans-serif'; c.fillText(n.finger, x, y + r * 0.52);
      });
    }

    beam(run, cam) {
      const c = this.cx, g = this.g, up = run[0].up, s = up ? -1 : 1, a = run[0], b = run[run.length - 1], h = a.hand;
      const deep = Math.max(...run.map((q) => q.val.flags)), len = (3 + deep * 0.3) * g;
      let y1 = a.ye + s * len, y2 = b.ye + s * len;
      const lim = 1.2 * g; if (Math.abs(y2 - y1) > lim) { if ((y2 - y1) * s > 0) y1 = y2 - s * lim; else y2 = y1 - s * lim; }
      const at = (x) => y1 + ((x - a.sx) / (b.sx - a.sx || 1)) * (y2 - y1);
      let push = 0; for (const q of run) push = Math.max(push, ((q.ye + s * (2.4 + deep * 0.3) * g) - at(q.sx)) * s);
      y1 += s * push; y2 += s * push;
      c.fillStyle = COL[h];
      const bar = (x1, x2, l) => { const o = -s * l * 0.78 * g, t = -s * 0.5 * g; c.beginPath(); c.moveTo(x1, at(x1) + o); c.lineTo(x2, at(x2) + o); c.lineTo(x2, at(x2) + o + t); c.lineTo(x1, at(x1) + o + t); c.fill(); };
      for (const q of run) { q.stemY = at(q.sx); line(c, q.sx, q.yb, q.sx, q.stemY, COL[h], g * 0.13); }
      for (let l = 0; l < deep; l++) for (let i = 0; i < run.length; i++) {
        if (run[i].val.flags <= l) continue;
        const nx = run[i + 1] && run[i + 1].val.flags > l, pv = run[i - 1] && run[i - 1].val.flags > l;
        if (nx) bar(run[i].sx - 0.06 * g, run[i + 1].sx + 0.06 * g, l); else if (!pv) bar(run[i].sx, run[i].sx + (i ? -1.1 : 1.1) * g, l);
      }
    }
  }

  function line(c, x1, y1, x2, y2, col, w) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
  function rr(c, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  NO.Stage = Stage;
})(window.NO = window.NO || {});
