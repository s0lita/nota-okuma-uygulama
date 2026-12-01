/* Mikrofonla dinleme: gerçek piyanonun sesinden hangi notaya basıldığını bulur (tek ses). */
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

  class Mic {
    constructor(audio, onNote, onHear) {
      this.audio = audio;
      this.onNote = onNote;
      this.onHear = onHear;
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
      this.an.fftSize = 2048;
      this.src.connect(this.an);
      this.buf = new Float32Array(this.an.fftSize);
      this.avg = 0;
      this.cand = null;
      this.count = 0;
      this.last = null;
      this.armed = true;
      this.on = true;
      this.timer = setInterval(() => this.tick(), 30);
    }

    tick() {
      const ctx = this.audio.ctx;
      this.an.getFloatTimeDomainData(this.buf);
      let s = 0;
      for (const x of this.buf) s += x * x;
      const rms = Math.sqrt(s / this.buf.length);
      const busy = ctx.currentTime < (this.audio.busyUntil || 0);
      if (rms < 0.008 || busy) {
        this.last = null;
        this.count = 0;
        this.armed = true;
        this.avg = this.avg * 0.8 + rms * 0.2;
        return;
      }
      if (rms > this.avg * 1.8 && rms > 0.015) this.armed = true; // yeni vuruş
      this.avg = this.avg * 0.8 + rms * 0.2;
      const f = yin(this.buf, ctx.sampleRate);
      if (!f) return;
      const midi = Math.round(69 + 12 * Math.log2(f / 440));
      if (midi < 21 || midi > 108) return;
      if (midi === this.cand) this.count++; else { this.cand = midi; this.count = 1; }
      if (this.onHear) this.onHear(midi);
      if (this.count >= 2 && (this.armed || midi !== this.last)) {
        this.last = midi;
        this.armed = false;
        this.onNote(midi);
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
})(window.NO = window.NO || {});
