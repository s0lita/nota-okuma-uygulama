/* Mikrofonla dinleme.
   Bekleme modunda uygulama hangi notaları beklediğini bilir: her yeni tuş vuruşundan sonra sesin frekanslarına bakıp
   beklenen her notanın (akorlarda her birinin ayrı ayrı) gerçekten çalınıp çalınmadığını kontrol eder.
   Ayrıca tek sesli perde bulucu (YIN) ile "ne duydum" gösterilir ve yanlış nota söylenir. */
(function (NO) {
  'use strict';

  function yin(buf, sr) {
    const n = Math.floor(buf.length / 2);
    const minLag = Math.floor(sr / 1500), maxLag = Math.min(n - 1, Math.floor(sr / 50));
    const d = new Float32Array(maxLag + 1);
    for (let tau = 1; tau <= maxLag; tau++) {
      let s = 0;
      for (let i = 0; i < n; i++) { const x = buf[i] - buf[i + tau]; s += x * x; }
      d[tau] = s;
    }
    let run = 0;
    for (let tau = 1; tau <= maxLag; tau++) {
      run += d[tau];
      d[tau] = run ? (d[tau] * tau) / run : 1;
    }
    let tau = -1;
    for (let t = Math.max(2, minLag); t <= maxLag; t++) {
      if (d[t] < 0.15) {
        while (t + 1 <= maxLag && d[t + 1] < d[t]) t++;
        tau = t;
        break;
      }
    }
    if (tau < 0) return null;
    const a = d[tau - 1], b = d[tau], c = tau + 1 <= maxLag ? d[tau + 1] : b;
    const den = a + c - 2 * b;
    const t2 = den ? tau + (a - c) / (2 * den) : tau;
    return sr / t2;
  }

  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const FFT = 16384; // ~3 Hz çözünürlük: pes notalar da ayrılır
  const YIN_N = 2048;
  const WINDOW = 0.75; // vuruştan sonra bu kadar saniye dinle

  /* Spektrumdan nota tanıma (test edilebilsin diye ayrı).
     long: uzun pencereli spektrum (ince perde ayrımı), rise(f): kısa pencerede vuruştan beri bu frekansın en çok kaç dB yükseldiği */
  function makeSpec(long, sr, riseFn) {
    const binHz = sr / (long.length * 2);
    const lo = Math.floor(60 / binHz), hi = Math.min(long.length - 1, Math.ceil(5000 / binHz));
    const arr = Array.from(long.subarray(lo, hi)).filter((v) => isFinite(v)).sort((a, b) => a - b);
    const floor = arr.length ? arr[Math.floor(arr.length * 0.5)] : -100;
    const level = (f) => peakIn(long, binHz, f, 0.008);
    // bu frekansta gerçekten bir kısmi ses (tepe) var mı: çeyrek ses ötesinden belirgin yüksek
    const local = (f) => {
      const off = Math.max(f * (Math.pow(2, 0.5 / 12) - 1), 3.5 * binHz); // pencerenin ana tepesinin dışına bak
      return level(f) - Math.max(peakIn(long, binHz, f - off, 0.004), peakIn(long, binHz, f + off, 0.004));
    };
    const partial = (f) => f < 7000 && local(f) >= 6 && level(f) - floor >= 18;
    return { floor, level, local, partial, rise: riseFn, binHz };
  }

  function peakIn(buf, binHz, f, w) {
    const a = Math.max(1, Math.floor((f * (1 - w)) / binHz)), b = Math.min(buf.length - 1, Math.ceil((f * (1 + w)) / binHz));
    let m = -Infinity;
    for (let k = a; k <= b; k++) if (buf[k] > m) m = buf[k];
    return isFinite(m) ? m : -200;
  }

  // vuruşta yükselişine bakılacak frekans: kısa pencerede ayrışabilen ilk harmonikler
  const riseFreqs = (f) => (f >= 220 ? [f] : f >= 110 ? [f, 2 * f] : [2 * f, 3 * f, 4 * f]);

  /* m notası bu vuruşta çalındı mı? expected: beklenen notalar */
  function notePresent(sp, m, expected, heard) {
    const f = hz(m);
    // tuşa yeni basıldı (çınlayan eski ses değil). Aynı nota yeniden basılınca yükseliş küçük olabilir: perde de o notayı duyuyorsa yeter
    const up = Math.max(...riseFreqs(f).map(sp.rise));
    // Aynı nota tekrar basıldıysa (hâlâ çınlıyorken) yükseliş az olur: YIN de aynı notayı
    // duyuyorsa ve komşu yarım sesler daha çok yükselmediyse kabul et.
    const nb = Math.max(sp.rise(f * 1.0595), sp.rise(f / 1.0595), sp.rise(f * 1.1225), sp.rise(f / 1.1225));
    const rose = up >= 5 || (up >= 2.5 && heard === m && nb < up + 1);
    if (!rose) return false;
    if (f >= 260) {
      if (!sp.partial(f)) return false;
      // aslında bir oktav aşağısı çalındıysa: onun 3. harmoniği (1.5f) de yeni yükselmiştir
      if (!expected.includes(m - 12) && !expected.includes(m + 7) && sp.partial(f / 2) && sp.partial(1.5 * f) && sp.rise(1.5 * f) >= 5 && sp.level(f / 2) >= sp.level(f) - 12) return false;
      return true;
    }
    // pes notalar: temel ses zayıf ya da ayrışmaz olabilir, harmoniklerine bak
    return sp.partial(2 * f) && (sp.partial(f) || sp.partial(3 * f));
  }

  class Mic {
    /* onHit(midi): beklenen bir nota duyuldu; onHear(midi): ne duyulduğu; onWrong(midi): yanlış nota; getExpected(): {key, midis} | null */
    constructor(audio, onHit, onHear, onWrong, getExpected) {
      this.audio = audio;
      this.onHit = onHit;
      this.onHear = onHear;
      this.onWrong = onWrong;
      this.getExpected = getExpected;
      this.on = false;
    }

    async start() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('unsupported');
      this.audio.ensure();
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const ctx = this.audio.ctx;
      this.src = ctx.createMediaStreamSource(this.stream);
      this.an = ctx.createAnalyser();
      this.an.fftSize = FFT;
      this.an.smoothingTimeConstant = 0;
      this.src.connect(this.an);
      this.anS = ctx.createAnalyser(); // kısa pencere: vuruş anındaki yükselişi net görür
      this.anS.fftSize = 4096;
      this.anS.smoothingTimeConstant = 0;
      this.src.connect(this.anS);
      this.tbuf = new Float32Array(FFT);
      this.fbuf = new Float32Array(FFT / 2);
      this.sbuf = new Float32Array(2048);
      this.riseMax = new Map();
      this.rmsHist = [];
      this.onsetT = -1;
      this.key = null;
      this.got = new Set();
      this.wrongSent = false;
      this.cand = null;
      this.count = 0;
      this.on = true;
      this.timer = setInterval(() => this.tick(), 30);
    }

    tick() {
      const ctx = this.audio.ctx;
      const now = ctx.currentTime;
      this.an.getFloatTimeDomainData(this.tbuf);
      this.an.getFloatFrequencyData(this.fbuf);
      this.anS.getFloatFrequencyData(this.sbuf);
      const tail = this.tbuf.subarray(FFT - YIN_N);
      let s = 0;
      for (let i = 0; i < tail.length; i++) s += tail[i] * tail[i];
      const rms = Math.sqrt(s / tail.length);
      const busy = now < (this.audio.busyUntil || 0); // uygulamanın kendi sesi çalıyor
      const prevRms = this.rmsHist.length ? this.rmsHist[this.rmsHist.length - 1] : 0;
      this.rmsHist.push(rms);
      if (this.rmsHist.length > 8) this.rmsHist.shift();

      const exp = this.getExpected ? this.getExpected() : null;
      const key = exp ? exp.key : null;
      if (key !== this.key) { this.key = key; this.got = new Set(); this.onsetT = -1; } // yeni notada yeni vuruş beklenir

      if (busy) { this.rmsHist = []; this.pre = null; return; }
      // vuruş (onset): ses kısa sürede belirgin şekilde yükseldi
      const minRecent = Math.min(...this.rmsHist);
      if (rms > 0.004 && rms > prevRms * 1.12 && rms > minRecent * 1.45 && now - this.onsetT > 0.12) {
        this.onsetT = now;
        this.pre = this.lastS ? this.lastS.slice() : null; // vuruştan önceki (kısa) spektrum
        this.riseMax = new Map();
        this.wrongSent = false;
        this.count = 0;
        this.cand = null;
        if (this.debug) this.debug({ t: now, onset: true, rms, minRecent });
      }
      const preS = this.pre;
      if (!this.lastS) this.lastS = new Float32Array(this.sbuf.length);
      this.lastS.set(this.sbuf);
      if (rms < 0.002) return;

      // ne duyuyorum (tek ses)
      const f = yin(tail, ctx.sampleRate);
      let heard = null;
      if (f) {
        const midi = Math.round(69 + 12 * Math.log2(f / 440));
        if (midi >= 21 && midi <= 108) {
          if (midi === this.cand) this.count++; else { this.cand = midi; this.count = 1; }
          if (this.count >= 2) { heard = midi; if (this.onHear) this.onHear(midi); }
        }
      }

      const since = now - this.onsetT;
      if (!exp || this.onsetT < 0 || since < 0.06 || since > WINDOW) return;
      const sBin = ctx.sampleRate / 4096;
      const riseFn = (fq) => {
        const k = Math.round(fq);
        const r = peakIn(this.sbuf, sBin, fq, 0.012) - (preS ? peakIn(preS, sBin, fq, 0.012) : -200);
        const best = Math.max(this.riseMax.has(k) ? this.riseMax.get(k) : -Infinity, r);
        this.riseMax.set(k, best);
        return best;
      };
      const sp = makeSpec(this.fbuf, ctx.sampleRate, riseFn);
      if (this.debug) this.debug({ t: now, since, rms, floor: sp.floor, heard, exp: exp.midis.map((m) => { const fq = hz(m); return { m, l: Math.round(sp.level(fq) - sp.floor), loc: Math.round(sp.local(fq)), r: Math.round(Math.max(...riseFreqs(fq).map(sp.rise))), l2: Math.round(sp.level(2 * fq) - sp.floor), r2: Math.round(sp.rise(1.5 * fq)), sub: Math.round(sp.level(fq / 2) - sp.floor), ok: notePresent(sp, m, exp.midis, heard) }; }) });
      let any = false;
      for (const m of exp.midis) {
        if (this.got.has(m)) { any = true; continue; }
        if (notePresent(sp, m, exp.midis, this.count >= 3 ? heard : null)) {
          this.got.add(m);
          any = true;
          this.onHit(m);
          if (this.key !== key) return; // ilerledi
        }
      }
      // vuruştan sonra beklenen hiçbir nota yoksa ve net bir perde duyuluyorsa: yanlış nota
      if (!any && !this.wrongSent && since > 0.3 && heard != null && this.count >= 3) {
        if (!exp.midis.includes(heard)) { this.wrongSent = true; if (this.onWrong) this.onWrong(heard); }
      }
    }

    stop() {
      this.on = false;
      clearInterval(this.timer);
      if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
      if (this.src) this.src.disconnect();
      this.stream = null;
    }
  }

  NO.Mic = Mic;
  NO.yin = yin;
  NO.micDetect = { makeSpec, notePresent, hz };
})(window.NO = window.NO || {});
