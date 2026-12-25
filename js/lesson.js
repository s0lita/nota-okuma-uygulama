/* Ders motoru: ekrandan ve mikrofondan bağımsız. "Sırada ne var, doğru mu basıldı, kaç yıldız?" sorularını yanıtlar.
   wait  : doğru nota basılana kadar bekler
   tempo : zaman akar, basışlar zamana göre eşleştirilir */
(function (NO) {
  'use strict';

  let KEY = 0;
  const WINDOW = 0.3; // tempoda en fazla bu kadar saniye erken/geç kabul

  /* aynı anda basılan notaları grupla */
  function makeGroups(notes, hand, from, to) {
    const list = notes.filter((n) => (hand === 'both' || n.hand === hand) && n.start >= from - 1e-6 && n.start < to - 1e-6).sort((a, b) => a.start - b.start || a.midi - b.midi);
    const out = [];
    for (const n of list) {
      const g = out[out.length - 1];
      if (g && n.start - g.start < 0.04) { g.notes.push(n); if (!g.midis.includes(n.midi)) g.midis.push(n.midi); } else out.push({ start: n.start, notes: [n], midis: [n.midi] });
    }
    out.forEach((g) => { g.ok = new Set(); g.bad = 0; g.state = 0; g.key = ++KEY; });
    return out;
  }

  class Lesson {
    /* cb: onAdvance(grup, nasıl), onHit(midi, grup), onWrong(midi, grup), onDone(sonuç) */
    constructor(o) {
      this.mode = o.mode; this.spb = o.spb || 0.6; this.cb = o.cb || {};
      this.groups = o.groups; this.idx = 0; this.done = !o.groups.length; this.lag = o.lag == null ? 0.03 : o.lag; this.errs = []; this.win = o.win || WINDOW;
    }

    get cur() { return this.done ? null : this.groups[this.idx] || null; }

    /* tempo: verilen vuruş anına en yakın, tamamlanmamış grup */
    near(beat, midi) {
      let best = null, bd = this.win / this.spb;
      for (let i = this.idx; i < this.groups.length; i++) {
        const g = this.groups[i], d = Math.abs(g.start - beat);
        if (g.start - beat > bd) break;
        if (g.state === 1 || (midi != null && (!g.midis.includes(midi) || g.ok.has(midi)))) continue;
        if (d <= bd) { bd = d; best = g; }
      }
      return best;
    }

    /* Takipçi (mikrofon) için beklenen notalar. beat: vuruşun çalındığı an (sadece tempoda) */
    expected(beat) {
      if (this.done) return null;
      if (this.mode === 'tempo') {
        const g = this.near(beat - this.lag / this.spb);
        if (!g) return null;
        const i = this.groups.indexOf(g);
        return { key: g.key, midis: g.midis, ok: g.ok, timed: true, next: [], prev: i ? this.groups[i - 1].midis : [] };
      }
      const g = this.cur;
      return { key: g.key, midis: g.midis, ok: g.ok, next: this.groups.slice(this.idx + 1, this.idx + 61).map((x) => x.midis), prev: this.idx ? this.groups[this.idx - 1].midis : [] };
    }

    /* mikrofonun duyduğu, beklenen nota. key: hangi gruba ait olduğu */
    hit(midi, beat, key) {
      if (this.done) return false;
      const g = key != null ? this.groups.find((x) => x.key === key) : this.mode === 'tempo' ? this.near(beat, midi) : this.cur;
      if (!g || g.state === 1 || !g.midis.includes(midi) || g.ok.has(midi)) return false;
      g.ok.add(midi);
      if (this.mode === 'tempo' && beat != null) {
        const e = (beat - g.start) * this.spb;
        g.err = e;
        this.errs.push(e);
        if (key != null && this.errs.length >= 4) { // mikrofonun sabit gecikmesini kendiliğinden öğren
          const s = this.errs.slice(-12).sort((a, b) => a - b);
          this.lag = Math.max(-0.05, Math.min(0.2, s[s.length >> 1]));
        }
      }
      if (this.cb.onHit) this.cb.onHit(midi, g);
      if (g.midis.every((m) => g.ok.has(m))) {
        g.state = 1;
        if (this.mode === 'wait') this.next(g, 'ok');
        else { this.moveOn(); if (this.cb.onAdvance) this.cb.onAdvance(g, 'ok'); }
      }
      return true;
    }

    /* kesin giriş (MIDI kablosu ya da ekrandaki tuş): doğru/yanlış kararı burada verilir */
    press(midi, beat) {
      if (this.done) return null;
      if (this.hit(midi, beat)) return 'ok';
      const g = this.mode === 'tempo' ? this.near(beat) : this.cur;
      if (g && g.ok.has(midi)) return 'again';
      this.wrong(midi, beat);
      return 'wrong';
    }

    wrong(midi, beat) {
      if (this.done) return;
      const g = this.mode === 'tempo' ? this.near(beat) : this.cur;
      if (g) g.bad++;
      if (this.cb.onWrong) this.cb.onWrong(midi, g);
    }

    /* çalan ileri geçmiş: n grup atla. Son grup çalınmış, aradakiler kaçmış sayılır. */
    skip(n) {
      for (let i = 0; i < n && !this.done; i++) {
        const g = this.cur;
        g.state = i === n - 1 ? 1 : 2;
        if (g.state === 1) g.midis.forEach((m) => g.ok.add(m));
        this.next(g, g.state === 1 ? 'ok' : 'skip');
      }
    }

    /* "Atla" düğmesi: çalınmadı ama takılıp kalma */
    pass() { const g = this.cur; if (g && this.mode === 'wait') { g.state = 2; this.next(g, 'skip'); } }

    next(g, how) {
      this.idx++;
      const end = this.idx >= this.groups.length;
      if (end) this.done = true;
      if (this.cb.onAdvance) this.cb.onAdvance(g, how);
      if (end && this.cb.onDone) this.cb.onDone(this.result());
    }

    moveOn() { while (this.idx < this.groups.length && this.groups[this.idx].state) this.idx++; }

    /* tempo: zamanı geçen notaları "kaçtı" say. slack: mikrofonun geç haber verme payı (sn) */
    tick(beat, slack) {
      if (this.done || this.mode !== 'tempo') return;
      const late = (this.win + (slack || 0) + Math.max(0, this.lag)) / this.spb;
      for (let i = this.idx; i < this.groups.length; i++) {
        const g = this.groups[i];
        if (beat - g.start < late) break;
        if (!g.state) { g.state = 2; g.part = g.ok.size > 0; if (this.cb.onAdvance) this.cb.onAdvance(g, 'skip'); } // akorun bir kısmı basıldıysa tam sayılmaz
      }
      this.moveOn();
      if (this.idx >= this.groups.length) { this.done = true; if (this.cb.onDone) this.cb.onDone(this.result()); }
    }

    result() {
      const n = this.groups.length, hit = this.groups.filter((g) => g.state === 1).length;
      const clean = this.groups.filter((g) => g.state === 1 && !g.bad).length;
      const part = this.groups.filter((g) => g.part).length;
      const acc = n ? (this.mode === 'tempo' ? hit + part * 0.5 : hit * 0.4 + clean * 0.6) / n : 0;
      const [a, b] = this.mode === 'tempo' ? [0.9, 0.75] : [0.92, 0.78];
      return { total: n, hit, part, clean, acc, stars: acc >= a ? 3 : acc >= b ? 2 : acc >= 0.5 ? 1 : 0 };
    }
  }

  /* Şarkıyı küçük bölümlere ve adımlara ayır: her bölüm sağ → sol → iki el, sonunda tamamı */
  function buildSteps(score, notes) {
    const ms = score.measures, size = ms[0].length < 2 ? 8 : 4, secs = [];
    for (let i = 0; i < ms.length; i += size) secs.push([i, Math.min(ms.length, i + size) - 1]);
    if (secs.length > 1 && secs[secs.length - 1][1] - secs[secs.length - 1][0] + 1 <= size / 4) { const l = secs.pop(); secs[secs.length - 1][1] = l[1]; }
    const out = { sections: [], steps: [] };
    const end = (i) => ms[i].start + ms[i].length;
    const has = (h, a, b) => notes.some((n) => n.hand === h && n.start >= a - 1e-6 && n.start < b - 1e-6);
    const add = (sec, id, o) => { const s = Object.assign({ id, sec }, o); out.steps.push(s); return s; };
    for (const [a, b] of secs) {
      const from = ms[a].start, to = end(b), hs = ['R', 'L'].filter((h) => has(h, from, to));
      if (!hs.length) continue;
      const k = out.sections.length, sec = { k, a, b, from, to, steps: [] };
      out.sections.push(sec);
      if (hs.length === 2) hs.push('both');
      for (const h of hs) sec.steps.push(add(k, a + '-' + b + h, { hand: h, from, to, mode: 'wait', pct: 100 }));
    }
    const both = has('R', 0, 1e9) && has('L', 0, 1e9) ? 'both' : has('R', 0, 1e9) ? 'R' : 'L';
    const all = { hand: both, from: 0, to: end(ms.length - 1) };
    out.whole = [
      add(-1, 'all-wait', Object.assign({ mode: 'wait', pct: 100 }, all)),
      add(-1, 'all-60', Object.assign({ mode: 'tempo', pct: 60 }, all)),
      add(-1, 'all-100', Object.assign({ mode: 'tempo', pct: 100 }, all)),
    ];
    return out;
  }

  NO.Lesson = Lesson;
  NO.makeGroups = makeGroups;
  NO.buildSteps = buildSteps;
})(typeof window !== 'undefined' ? (window.NO = window.NO || {}) : (globalThis.NO = globalThis.NO || {}));
