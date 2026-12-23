/* "Klavyemi tanıt": kullanıcının kendi piyanosunun sesini öğrenir (ne kadar yüksek, ne kadar "piyano", akordu ne kadar kaymış). */
(function (NO) {
  'use strict';

  const KEYS = [60, 64, 67, 72, 55, 48];
  const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];

  /* hits: [{piano, level}], noise: sessizlikteki ses düzeyi. Döner: dinleme ayarı */
  function makeProfile(hits, noise, tune) {
    const p = hits.map((h) => h.piano).sort((a, b) => a - b), l = hits.map((h) => h.level).sort((a, b) => a - b);
    const lowP = p[0], lowL = l[Math.min(1, l.length - 1)];
    return {
      // bu piyano hep yüksek puan alıyorsa gürültüye karşı daha seçici ol; düşük alıyorsa gevşe
      minPiano: Math.max(0.5, Math.min(3, lowP - 2.5)),
      minLevel: Math.min(lowL * 0.12, Math.max(lowL * 0.06, noise * 1.3)),
      loud: med(l), noise, noisy: noise > lowL * 0.25, tune, n: hits.length, at: Date.now(),
    };
  }

  class Calib {
    /* ui: {step(i, toplam, midi), heard(midi, durum), level(x), done(profil|null), noise()} */
    constructor(ui) { this.ui = ui; this.phase = 'off'; }

    start(now) { this.phase = 'noise'; this.now = now; this.until = now + 3000; this.levels = []; this.hits = []; this.i = 0; this.off = []; this.ui.noise(); }

    get target() { return KEYS[this.i]; }

    tick(now, level) {
      this.now = now;
      if (this.phase === 'keys' && now - this.asked > 9000) { this.asked = now; this.ui.heard(this.target, 'slow'); }
      if (this.phase !== 'noise') return;
      this.levels.push(level);
      if (now >= this.until) { this.noise = this.levels.sort((a, b) => a - b)[Math.floor(this.levels.length * 0.7)] || 0; this.phase = 'keys'; this.ask(); }
    }

    ask() { this.asked = this.now; this.ok = new Set(); this.ui.step(this.i, KEYS.length, this.target); }

    expected() { return this.phase === 'keys' ? { key: 'cal' + this.i, midis: [this.target], ok: this.ok, next: [], prev: this.i ? [KEYS[this.i - 1]] : [] } : null; }

    hit(m, info) {
      if (this.phase !== 'keys' || m !== this.target) return;
      this.hits.push({ piano: info.piano, level: info.level });
      this.ui.heard(m, 'ok');
      this.go();
    }

    wrong(m) {
      if (this.phase !== 'keys') return;
      const d = m - this.target;
      this.off.push(d);
      const same = this.off.filter((x) => x === d).length;
      this.ui.heard(m, same >= 2 ? 'shift' : 'wrong', d);
    }

    skip() { if (this.phase === 'keys') this.go(); }

    go() {
      this.i++;
      if (this.i < KEYS.length) return this.ask();
      this.phase = 'off';
      this.ui.done(this.hits.length >= 3 ? makeProfile(this.hits, this.noise, this.tune ? this.tune() : 1) : null);
    }

    stop() { this.phase = 'off'; }
  }

  NO.Calib = Calib;
  NO.makeProfile = makeProfile;
})(typeof window !== 'undefined' ? (window.NO = window.NO || {}) : (globalThis.NO = globalThis.NO || {}));
