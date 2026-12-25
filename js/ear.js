/* Kulak: ham mikrofon sesinden piyano notalarını tanıyan motor (tarayıcıdan bağımsız, test edilebilir).
   1) Kısa pencerede tuş vuruşlarını (onset) bulur; ses yüksekliğine değil, frekansların yükselişine bakar.
   2) Her vuruşta "vuruştan önce" ve "vuruştan sonra" ses karşılaştırılır: sadece YENİ gelen ses incelenir,
      yani çınlayan eski notalar ve pedal karıştırmaz.
   3) Yeni sesten en iyi açıklayan notalar tek tek çıkarılır (çok sesli perde bulma). */
(function (NO) {
  'use strict';

  function makeFFT(n) {
    const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), rev = new Uint32Array(n);
    for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos((2 * Math.PI * i) / n); sin[i] = Math.sin((2 * Math.PI * i) / n); }
    const bits = Math.log2(n);
    for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); rev[i] = r; }
    return function (re, im) {
      for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
      for (let size = 2; size <= n; size <<= 1) {
        const h = size >> 1, step = n / size;
        for (let i = 0; i < n; i += size) {
          for (let j = i, k = 0; j < i + h; j++, k += step) {
            const c = cos[k], s = sin[k], xr = re[j + h], xi = im[j + h];
            const tr = xr * c + xi * s, ti = xi * c - xr * s;
            re[j + h] = re[j] - tr; im[j + h] = im[j] - ti; re[j] += tr; im[j] += ti;
          }
        }
      }
    };
  }

  const LO = 21, HI = 108, NH = 14;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  const DEF = {
    ages: [0.11, 0.14, 0.18, 0.23, 0.29, 0.37, 0.46], // vuruştan sonra kaç saniyede bakılır
    nk: 10, fluxK: 0.8, fluxMin: 0.015, refractory: 0.05,
    before: 1.5, floorK: 3, nu: 0.33, sub: 0.85,
    minRel: 0.24, bonus: 1.1, minExp: 0.27, oddLow: 0.27, oddHigh: 0.45,
  };

  class Ear {
    constructor(sr, opts) {
      this.sr = sr;
      this.o = Object.assign({}, DEF, opts);
      const k = sr > 64000 ? 2 : 1;
      this.H = 512 * k; this.NS = 2048 * k; this.NL = 16384 * k;
      this.size = 1 << 17;
      this.ring = new Float32Array(this.size);
      this.n = 0; // şimdiye kadar gelen örnek
      this.nextHop = this.NS;
      this.fftS = makeFFT(this.NS); this.fftL = makeFFT(this.NL);
      this.sre = new Float64Array(this.NS); this.sim = new Float64Array(this.NS);
      this.re = new Float64Array(this.NL); this.im = new Float64Array(this.NL);
      this.winS = hann(this.NS);
      this.wins = new Map();
      // vuruş algılama bantları (yarım ses genişliğinde, 80-5000 Hz)
      this.bands = [];
      const bh = sr / this.NS;
      let prev = Math.max(2, Math.round(70 / bh));
      for (let f = 80; f < 5000; f *= Math.pow(2, 1 / 6)) { const b = Math.round(f / bh); if (b > prev) { this.bands.push([prev, b]); prev = b; } }
      this.hist = []; // son bant enerjileri
      this.noise = null;
      this.flux = [];
      this.onsets = [];
      this.lastOnset = -1e9;
      this.id = 0;
      this.level = 0;
      this.quietUntil = 0;
      this.tune = 1; // piyanonun akort kayması (kendiliğinden öğrenilir)
    }

    /* ses parçası ekle; bulunan olayları döndürür: [{type:'onset'|'look', onset, age, spec}] */
    push(chunk) {
      const out = [];
      let i = 0;
      while (i < chunk.length) {
        const c = Math.min(chunk.length - i, this.nextHop - this.n);
        for (let j = 0; j < c; j++) this.ring[(this.n + j) & (this.size - 1)] = chunk[i + j];
        this.n += c; i += c;
        if (this.n === this.nextHop) { this.hop(out); this.nextHop += this.H; }
      }
      return out;
    }

    /* uygulama kendisi ses çıkarıyorsa: bu ana (örnek sayısı) kadar olan vuruşları yok say */
    muteUntil(n) { this.quietUntil = Math.max(this.quietUntil, n); }

    hop(out) {
      const { NS, H, sr, ring, size, n } = this;
      const re = this.sre, im = this.sim;
      let e = 0;
      for (let i = 0; i < NS; i++) {
        const x = ring[(n - NS + i) & (size - 1)];
        re[i] = x * this.winS[i]; im[i] = 0;
        if (i >= NS - H) e += x * x;
      }
      this.level = Math.sqrt(e / H);
      // odanın sessizken ses düzeyi: vuruş bunun belirgin üstünde olmalı
      this.room = this.room == null ? this.level : this.level < this.room ? this.room * 0.9 + this.level * 0.1 : this.room * 1.0004 + 1e-9;
      this.loud = [this.level, ...(this.loud || [])].slice(0, 4);
      this.fftS(re, im);
      const nb = this.bands.length, cur = new Float32Array(nb);
      for (let b = 0; b < nb; b++) {
        const [a, z] = this.bands[b];
        let s = 0; for (let k = a; k < z; k++) s += re[k] * re[k] + im[k] * im[k];
        cur[b] = s / (z - a);
      }
      // gürültü tabanı: hızlı iner, yavaş çıkar
      if (!this.noise) this.noise = cur.slice();
      else for (let b = 0; b < nb; b++) { const v = cur[b]; this.noise[b] = v < this.noise[b] ? this.noise[b] * 0.93 + v * 0.07 : this.noise[b] * 1.004 + 1e-14; }
      const L = new Float32Array(nb);
      let mx = 0; for (let b = 0; b < nb; b++) mx = Math.max(mx, cur[b]);
      for (let b = 0; b < nb; b++) L[b] = Math.log10(1 + cur[b] / (this.noise[b] * this.o.nk + mx * 1e-4 + 1e-12));
      this.hist.push(L); if (this.hist.length > 4) this.hist.shift();
      let fl = 0;
      if (this.hist.length === 4) { const p = this.hist[0], q = this.hist[1]; for (let b = 0; b < nb; b++) { const d = L[b] - Math.max(p[b], q[b]); if (d > 0) fl += Math.min(d, 1.5); } fl /= nb; }
      const F = this.flux; F.push(fl); if (F.length > 24) F.shift();
      const f1 = F[F.length - 2] || 0, f0 = F[F.length - 3] || 0;
      const sorted = F.slice().sort((x, y) => x - y), med = sorted[sorted.length >> 1];
      // bir önceki adım yerel tepe mi
      if (f1 >= f0 && f1 > fl && f1 > this.o.fluxMin + med * this.o.fluxK) {
        const at = n - H * 2.5 - this.NS * 0.12;
        if (at - this.lastOnset > this.o.refractory * sr && n > this.quietUntil && Math.max(...this.loud) > 1.8 * this.room) {
          // tek vuruşun etrafındaki küçük titreşimler ayrı vuruş değildir
          const prevOn = this.lastOn;
          if (prevOn && at - prevOn.at < 0.2 * sr && f1 < 0.25 * prevOn.strength) return this.looks(out);
          this.lastOnset = at;
          const on = { id: ++this.id, at: Math.max(0, Math.round(at)), step: 0, used: new Set(), strength: f1 };
          for (const x of this.onsets.slice()) {
            if (x.strength >= f1) continue;
            if (at - x.at < 0.08 * sr && x.strength < 0.35 * f1 && !x.used.size) x.end = 0; // tuş bırakma tıkırtısı: yeni vuruşa karıştırma
            else if (at - x.at < 0.08 * sr) { on.at = x.at; on.B = x.B; x.used.forEach((m) => on.used.add(m)); x.end = 0; } // yayılmış akor: tek vuruş say
            else if (x.end == null) x.end = on.at; // eski (daha zayıf) vuruşa yeni notanın sesi karışmasın
          }
          this.onsets = this.onsets.filter((x) => x.end !== 0);
          this.lastOn = on;
          this.onsets.push(on);
          if (this.onsets.length > 4) this.onsets.shift();
          out.push({ type: 'onset', onset: on });
        }
      }
      this.looks(out);
    }

    looks(out) {
      const { n, sr } = this;
      for (const on of this.onsets.slice()) {
        const age = (n - on.at) / sr;
        if (on.step >= this.o.ages.length) { this.onsets.splice(this.onsets.indexOf(on), 1); continue; }
        if (on.end != null) {
          // araya daha güçlü vuruş girdi: elde kalan kısma son kez bak
          this.onsets.splice(this.onsets.indexOf(on), 1);
          if (on.end - on.at > 0.09 * sr) out.push({ type: 'look', onset: on, age: (on.end - on.at) / sr, last: true, spec: this.look(on) });
          continue;
        }
        if (age >= this.o.ages[on.step]) {
          while (on.step < this.o.ages.length && age >= this.o.ages[on.step]) on.step++;
          out.push({ type: 'look', onset: on, age, last: on.step >= this.o.ages.length, spec: this.look(on) });
        }
      }
    }

    /* kesin duyulan notadan akort kaymasını öğren (La=440'tan biraz farklı piyanolar için) */
    learn(look, m) {
      if (m < 55 || m > 90 || look.len < 0.2) return;
      const f = hz(m), v = look.peak(look.Y, f), k = look.at, Y = look.Y;
      if (!v || k < 2) return;
      const a = Y[k - 1], b = Y[k], c = Y[k + 1] || 0, den = a - 2 * b + c;
      const r = ((k + (den ? (a - c) / (2 * den) : 0)) * look.bin) / f; // tune'a göre kalan kayma
      if (Math.abs(r - 1) > 0.012) return;
      this.tune = Math.min(1.025, Math.max(0.975, this.tune * (1 + (r - 1) * 0.12)));
    }

    win(L) { let w = this.wins.get(L); if (!w) { w = hann(L); this.wins.set(L, w); } return w; }

    /* iki parçanın genlik spektrumu (tek FFT ile) */
    pair(aStart, aLen, bStart, bLen) {
      const { re, im, NL, ring, size } = this;
      re.fill(0); im.fill(0);
      const wa = this.win(aLen), wb = this.win(bLen);
      for (let i = 0; i < aLen; i++) { const p = aStart + i; if (p >= 0) re[i] = ring[p & (size - 1)] * wa[i] * (4 / aLen); }
      for (let i = 0; i < bLen; i++) { const p = bStart + i; if (p >= 0) im[i] = ring[p & (size - 1)] * wb[i] * (4 / bLen); }
      this.fftL(re, im);
      const K = Math.min(NL / 2, Math.ceil(6500 / (this.sr / NL)));
      const A = new Float32Array(K), B = new Float32Array(K);
      for (let k = 1; k < K; k++) {
        const xr = re[k], xi = im[k], yr = re[NL - k], yi = im[NL - k];
        A[k] = ((xr + yr) ** 2 + (xi - yi) ** 2) / 4; B[k] = ((xi + yi) ** 2 + (yr - xr) ** 2) / 4;
      }
      return [A, B];
    }

    /* vuruştan beri gelen yeni sesin beyazlatılmış spektrumu ve nota puanları */
    look(on) {
      const { sr, NL, o } = this, n = on.end != null ? on.end : this.n;
      const gap = Math.round(0.004 * sr);
      const q = 256, L = Math.min(NL, Math.floor((n - on.at - gap) / q) * q);
      if (!on.B) {
        const l1 = NL / 4, l2 = NL / 2;
        const [b1, b2] = this.pair(on.at - gap - l1, l1, on.at - gap - l2, l2);
        on.B = b1; for (let k = 0; k < b1.length; k++) on.B[k] = Math.min(b1[k], b2[k]);
      }
      const [A] = this.pair(n - L, L, n - L, 256);
      const K = A.length, bin = sr / NL, B = on.B;
      // yerel taban + beyazlatma (her 1/3 oktavda)
      const Y = new Float32Array(K);
      let k0 = Math.max(2, Math.floor(45 / bin));
      const bandsE = [];
      for (let f = 45; f < 6300; f *= 1.26) {
        const k1 = Math.min(K, Math.ceil((f * 1.26) / bin));
        if (k1 <= k0) continue;
        let s = 0; const tmp = [];
        for (let k = k0; k < k1; k++) { s += A[k]; tmp.push(A[k]); }
        tmp.sort((x, y) => x - y);
        bandsE.push({ c: (k0 + k1) / 2, k0, k1, p: s / (k1 - k0), med: tmp[tmp.length >> 2] });
        k0 = k1;
      }
      const top = Math.max(...bandsE.map((b) => b.p), 1e-20);
      for (const b of bandsE) {
        const g = Math.pow(Math.max(b.p, top * 1e-5), (o.nu - 1) / 2);
        const fl = Math.max(b.med * o.floorK * o.floorK, top * 1e-6);
        for (let k = b.k0; k < b.k1; k++) {
          const p = A[k] - o.before * B[k] - fl;
          if (p > 0) Y[k] = Math.sqrt(p) * g;
        }
      }
      const lk = new Look(Y, bin, L / sr, o, this.tune);
      lk.A = A; lk.B = B;
      // penceresinin ilk ve ikinci yarısı: piyano sesi aynı perdede sürer, konuşma ve gürültü oynar
      const half = L >> 1;
      const [H1, H2] = this.pair(n - L, half, n - half, half);
      lk.H1 = H1; lk.H2 = H2; lk.halfBins = 2.2 * sr / half / bin;
      return lk;
    }
  }

  class Look {
    constructor(Y, bin, len, o, tune) { this.Y = Y; this.bin = bin / tune; this.len = len; this.o = o; this.width = 1.2 / len; }

    peak(Y, f) {
      const w = Math.max(f * 0.008, Math.min(this.width * 0.5, f * 0.02));
      const a = Math.max(1, Math.floor((f - w) / this.bin)), b = Math.min(Y.length - 1, Math.ceil((f + w) / this.bin));
      let m = 0, at = 0; for (let k = a; k <= b; k++) if (Y[k] > m) { m = Y[k]; at = k; }
      this.at = at; return m;
    }

    salience(Y, m) {
      const f = hz(m), B = 0.0001 * Math.pow(2, Math.abs(m - 45) / 14);
      let s = 0;
      for (let h = 1; h <= NH; h++) {
        const fh = h * f * Math.sqrt(1 + B * h * h);
        if (fh > 6000) break;
        s += this.peak(Y, fh) * ((f + 52) / (h * f + 320));
      }
      return s;
    }

    /* çok sesli çözüm: [{midi, s}] ; expected: önce denenen (beklenen) notalar */
    solve(expected, maxN) {
      const o = this.o, Y = this.Y.slice(), out = [];
      const exp = new Set(expected || []);
      let first = 0;
      for (let it = 0; it < maxN; it++) {
        let best = -1, bs = 0, raw = 0;
        for (let m = LO; m <= HI; m++) {
          if (out.some((x) => x.midi === m)) continue;
          const s = this.salience(Y, m), v = s * (exp.has(m) ? o.bonus : 1);
          if (v > bs) { bs = v; best = m; raw = s; }
        }
        if (best < 0) break;
        if (!first) first = raw;
        if (raw < first * (exp.has(best) ? o.minExp : o.minRel)) break;
        out.push({ midi: best, s: raw, rel: raw / first });
        this.remove(Y, best);
      }
      return out;
    }

    /* h. harmonikteki yeni ses */
    part(m, h) { const f = hz(m), B = 0.0001 * Math.pow(2, Math.abs(m - 45) / 14); const fh = h * f * Math.sqrt(1 + B * h * h); return fh > 6000 ? 0 : this.peak(this.Y, fh); }

    /* beklenen notalardan hangileri gerçekten yeni çalındı */
    check(expected) {
      const o = this.o, got = this.solve(expected, expected.length + 2).map((x) => x.midi);
      const exp = new Set(expected);
      return expected.filter((m) => {
        if (!got.includes(m)) return false;
        // aslında bir oktav (ya da 12'li) yukarısı mı çalındı: tek harmonikler boş olur
        if (!expected.some((x) => x !== m && (x === m + 12 || x === m + 19 || x === m + 24))) {
          const odd = this.part(m, 1) + this.part(m, 3) + this.part(m, 5), even = this.part(m, 2) + this.part(m, 4) + this.part(m, 6);
          if (odd < o.oddLow * even) return false;
        }
        // aslında bir oktav aşağısı mı çalındı: onun tek harmonikleri dolu olur
        const d = m - 12;
        if (d >= LO && !exp.has(d) && !exp.has(m - 24) && !exp.has(m - 19) && !exp.has(m - 5) && !exp.has(m + 7) ) {
          const odd = this.part(d, 1) + this.part(d, 3) + this.part(d, 5), even = this.part(d, 2) + this.part(d, 4) + this.part(d, 6);
          if (odd > o.oddHigh * even) return false;
        }
        // aslında bir oktav + beşli aşağısı mı çalındı: onun üçe bölünmeyen harmonikleri doludur
        const e = m - 19;
        if (e >= LO && !expected.some((x) => x !== m && x >= e - 24 && x <= m + 12)) {
          const oth = this.part(e, 1) + this.part(e, 2) + this.part(e, 4) + this.part(e, 5), own = this.part(e, 3) + this.part(e, 6);
          if (oth > 0.8 * own) return false;
        }
        return true;
      });
    }

    /* bu nota için "piyano sesi mi" ölçüleri */
    feats(m) {
      const f = hz(m), B = 0.0001 * Math.pow(2, Math.abs(m - 45) / 14), A = this.A, bin = this.bin;
      let W = 0, ton = 0, off = 0, stab = 0, strong = 0, best = 0, own = 0;
      for (let h = 1; h <= 8; h++) {
        const fh = h * f * Math.sqrt(1 + B * h * h); if (fh > 5000) break;
        const c = fh / bin, r = Math.max(3, c * 0.04);
        // yarım sesin ötesine kadar en yüksek nokta: nota merkezinden ne kadar uzakta
        let pk = 0, at = 0; for (let k = Math.max(1, Math.floor(c - r)); k <= c + r && k < A.length; k++) { const v = A[k] - this.B[k]; if (v > pk) { pk = v; at = k; } }
        if (!pk) continue;
        const v = this.peak(A, fh), arr = [];
        const wide = Math.max(12, c * 0.12);
        for (let k = Math.max(1, Math.floor(c - wide)); k <= c + wide && k < A.length; k++) arr.push(A[k]);
        arr.sort((x, y) => x - y);
        const t = Math.min(45, 10 * Math.log10((v + 1e-20) / (arr[arr.length >> 2] + 1e-20)));
        const p1 = this.peak(this.H1, fh), p2 = this.peak(this.H2, fh);
        const w = Math.sqrt(v);
        W += w; ton += w * t; off += w * Math.min(1, Math.abs(at / c - 1) / 0.03); stab += w * Math.min(15, Math.abs(10 * Math.log10((p2 + 1e-20) / (p1 + 1e-20)) + 1));
        if (t > 20 && Math.abs(at / c - 1) < 0.013) strong++;
        if (h <= 2) best = Math.max(best, t);
        const hw = Math.ceil(2 / this.len / bin); for (let k = Math.max(1, Math.round(c) - hw); k <= c + hw && k < A.length; k++) own += Math.max(0, A[k] - this.B[k]);
      }
      if (this.all == null) { let x = 0; for (let k = Math.ceil(60 / bin); k < A.length; k++) x += Math.max(0, A[k] - this.B[k]); this.all = x; }
      return W ? [ton / W, off / W, stab / W, strong, best, Math.log10(own / (this.all + 1e-20) + 1e-3)] : null;
    }

    /* Piyano sesine benzerlik puanı (gerçek piyano kayıtları ile konuşma, oda gürültüsü ve tıkırtı karşılaştırılarak öğrenildi) */
    piano(m) {
      this.pc = this.pc || new Map();
      if (!this.pc.has(m)) {
        const q = this.feats(m);
        this.pc.set(m, q ? -0.0834 * q[0] - 4.215 * q[1] - 0.1583 * q[2] + 2.253 * q[3] + 0.0832 * q[4] + 1.086 * Math.max(-1.5, Math.min(0, q[5])) - 0.43 : -9);
      }
      return this.pc.get(m);
    }

    /* notanın ilk harmoniklerinde: vuruş sonrası/öncesi güç oranı (dB) ve yeni sesin o anki en güçlü sese göre payı (dB) */
    rise(m) {
      const f = hz(m), B = 0.0001 * Math.pow(2, Math.abs(m - 45) / 14);
      let a = 0, b = 0, a1 = 0, b1 = 0; // a1, b1: bir oktav yukarıdaki notayla ortak olmayan harmonikler
      for (let h = 1; h <= 6; h++) { const fh = h * f * Math.sqrt(1 + B * h * h); if (fh > 6000) break; const x = this.peak(this.A, fh), y = this.peak(this.B, fh); a += x; b += y; if (h % 2 && h <= 3) { a1 += x; b1 += y; } }
      if (this.maxA == null) { let x = 0; for (const v of this.A) if (v > x) x = v; for (const v of this.B) if (v > x) x = v; this.maxA = x; }
      // tuş bırakılınca ses yanındaki yarım seslere "yayılır"; bu yeni nota değildir
      let nb = 0, own = 0;
      for (let h = 1; h <= 2; h++) { own += this.peak(this.A, h * f); nb += Math.max(this.peak(this.B, h * f * 1.0595), this.peak(this.B, h * f / 1.0595)); }
      // üst harmonikler çabuk söner: yeniden basılınca belirgin yükselirler
      let hi = 0, hn = 0;
      for (let h = 3; h <= 9; h++) { const fh = h * f * Math.sqrt(1 + B * h * h); if (fh > 5500) break; hi += Math.max(-20, Math.min(25, 10 * Math.log10((this.peak(this.A, fh) + 1e-9) / (this.peak(this.B, fh) + 1e-9)))); hn++; }
      return { high: hn ? hi / hn : 0, leak: 10 * Math.log10((nb + 1e-20) / (own + 1e-20)), odd: 10 * Math.log10((a1 + 1e-20) / (b1 + 1e-20)), up: 10 * Math.log10((a + 1e-20) / (b + 1e-20)), rel: 10 * Math.log10(Math.max(a - b, 1e-20) / (this.maxA + 1e-20)) };
    }

    /* m notasının ilk 12 harmoniğinde YENİ gelen güç (dB) */
    harm(m) {
      this.hc = this.hc || new Map();
      if (!this.hc.has(m)) {
        const f = hz(m), I = 0.0001 * Math.pow(2, Math.abs(m - 45) / 14), a = [];
        for (let h = 1; h <= 12; h++) { const fh = h * f * Math.sqrt(1 + I * h * h); a[h] = fh > 5500 ? -120 : 10 * Math.log10(Math.max(0, this.peak(this.A, fh) - this.peak(this.B, fh)) + 1e-12); }
        this.hc.set(m, a);
      }
      return this.hc.get(m);
    }

    /* m'nin, öteki notaların hiçbir harmoniğiyle çakışmayan harmonikleri */
    own(m, others) {
      const f = hz(m), out = [];
      for (let h = 1; h <= 8; h++) if (h * f < 5000 && !others.some((u) => { const q = (h * f) / hz(u), k = Math.round(q); return k >= 1 && (k <= 12 || [12, 19, 24, 28, 31, 36].includes(m - u)) && Math.abs(q - k) * hz(u) < Math.max(h * f * 0.02, 1.6 / this.len); })) out.push(h);
      return out;
    }

    /* akorda gevşek kanıt: nota yeni seste var ama tek başına öne çıkmıyor */
    weak(m) {
      if (this.top == null) { this.top = 0; for (let x = LO; x <= HI; x++) this.top = Math.max(this.top, this.salience(this.Y, x)); }
      return this.top > 0 && this.salience(this.Y, m) >= 0.4 * this.top && (this.part(m, 1) > 0 || m < 50) && this.part(m, 2) > 0;
    }

    remove(Y, m) {
      const f = hz(m), B = 0.0001 * Math.pow(2, Math.abs(m - 45) / 14), hw = Math.ceil((2.2 / this.len) / this.bin);
      const amps = [], ks = [];
      for (let h = 1; h <= NH + 6; h++) { const fh = h * f * Math.sqrt(1 + B * h * h); if (fh > 6000) break; amps.push(this.peak(Y, fh)); ks.push(this.at || Math.round(fh / this.bin)); }
      for (let i = 0; i < amps.length; i++) {
        // harmonik zarfı yumuşat: ortak harmoniklerde başka notanın payı kalsın
        const nb = [amps[i - 1], amps[i + 1]].filter((x) => x != null);
        const sm = nb.length ? Math.min(amps[i], 1.3 * Math.max(...nb)) : amps[i];
        const r = amps[i] ? 1 - (this.o.sub * sm) / amps[i] : 1;
        for (let k = Math.max(0, ks[i] - hw); k <= Math.min(Y.length - 1, ks[i] + hw); k++) Y[k] *= r;
      }
    }
  }

  function hann(n) { const w = new Float32Array(n); for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / n); return w; }

  NO.Ear = Ear;
  NO.earHz = hz;
})(typeof window !== 'undefined' ? (window.NO = window.NO || {}) : (globalThis.NO = globalThis.NO || {}));
