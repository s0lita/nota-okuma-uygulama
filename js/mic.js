/* Mikrofon: sesi kesintisiz alır (AudioWorklet; yoksa ScriptProcessor) ve Takipçi'ye (follow.js) verir.
   Ekran takılsa bile ses parçaları sırada bekler, hiçbir vuruş kaybolmaz. */
(function (NO) {
  'use strict';

  const WORKLET = `registerProcessor('kn-tap', class extends AudioWorkletProcessor {
    constructor() { super(); this.b = new Float32Array(1024); this.n = 0; }
    process(inputs) {
      const ch = inputs[0] && inputs[0][0];
      if (ch) for (let i = 0; i < ch.length; i++) {
        this.b[this.n++] = ch[i];
        if (this.n === 1024) { this.port.postMessage(this.b, [this.b.buffer]); this.b = new Float32Array(1024); this.n = 0; }
      }
      return true;
    }
  });`;

  class Mic {
    /* cb: {onHit, onHear, onWrong, onSkip, getExpected, onLost} */
    constructor(audio, cb) {
      this.audio = audio;
      this.cb = cb;
      this.on = false;
      this.strict = 'normal';
      this.level = 0;
      this.peak = 0; // açıldığından beri duyulan en yüksek ses
    }

    async start() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('unsupported');
      this.audio.ensure();
      const run = (this.run = (this.run || 0) + 1);
      // telefon görüşmesi için yapılan "iyileştirmeler" piyano sesini bozar: hepsi kapalı
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
      });
      if (run !== this.run) { stream.getTracks().forEach((t) => t.stop()); return false; }
      this.stream = stream;
      this.audio.ensure();
      const ctx = this.audio.ctx;
      this.fol = new NO.Follower(ctx.sampleRate, this.cb);
      this.fol.strict = this.strict;
      this.apply();
      this.src = ctx.createMediaStreamSource(stream);
      this.sink = ctx.createGain();
      this.sink.gain.value = 0; // mikrofon hoparlöre verilmez
      this.sink.connect(ctx.destination);
      const feed = (d) => { if (this.on && run === this.run) this.feed(d); };
      let ok = false;
      if (ctx.audioWorklet && window.AudioWorkletNode) {
        try {
          if (!ctx.knTap) {
            const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
            await ctx.audioWorklet.addModule(url);
            URL.revokeObjectURL(url);
            ctx.knTap = true;
          }
          if (run !== this.run) { stream.getTracks().forEach((t) => t.stop()); return false; }
          this.node = new AudioWorkletNode(ctx, 'kn-tap', { numberOfInputs: 1, numberOfOutputs: 1 });
          this.node.port.onmessage = (e) => feed(e.data);
          ok = true;
        } catch (e) { /* aşağıdaki yedek yol */ }
      }
      if (!ok) {
        this.node = ctx.createScriptProcessor(1024, 1, 1);
        this.node.onaudioprocess = (e) => feed(new Float32Array(e.inputBuffer.getChannelData(0)));
      }
      this.src.connect(this.node);
      this.node.connect(this.sink);
      this.level = this.peak = 0;
      this.on = true;
      this.fedAt = performance.now(); // en son ses parçasının geldiği an
      const tr = stream.getAudioTracks()[0];
      if (tr) tr.onended = () => { if (this.on && run === this.run && this.cb.onLost) this.cb.onLost(); };
      return true;
    }

    /* "Klavyemi tanıt" sonucunu dinleyiciye uygula */
    apply(p) {
      if (p !== undefined) this.profile = p;
      const q = this.profile, f = this.fol;
      if (!f) return;
      f.minPiano = q ? q.minPiano : null;
      f.minLevel = q ? q.minLevel : 0;
      if (q && q.tune) f.ear.tune = q.tune;
      f.prof = this.prof; // klavyenin öğrenilen tınısı mikrofon kapanıp açılınca da kalsın
    }

    /* öğrenilen tını: {nota: [12 harmonik, dB]} */
    loadProf(o) { this.prof = new Map(); for (const m in o || {}) if (Array.isArray(o[m]) && o[m].length === 12) this.prof.set(+m, { a: [0].concat(o[m]), n: 3 }); if (this.fol) this.fol.prof = this.prof; }
    saveProf() { if (!this.fol || !this.fol.learned) return null; this.fol.learned = false; const o = {}; for (const [m, p] of this.prof) o[m] = p.a.slice(1).map((x) => Math.round(x * 10) / 10); return o; }

    setStrict(s) { this.strict = s; if (this.fol) this.fol.strict = s; }

    feed(d) {
      this.fedAt = performance.now();
      const ear = this.fol.ear;
      // uygulama kendisi ses çıkarıyorsa onu piyano sanma
      if (this.audio.ctx.currentTime < (this.audio.busyUntil || 0) + this.audio.latency()) ear.muteUntil(ear.n + d.length);
      this.fol.push(d);
      let p = 0, q = 0; for (let i = 0; i < d.length; i += 4) { p = Math.max(p, Math.abs(d[i])); q += d[i] * d[i]; }
      if (this.cb.onLevel) this.cb.onLevel(Math.sqrt((q * 4) / d.length), d.length / this.audio.ctx.sampleRate);
      this.level = Math.max(p, this.level * 0.85);
      this.peak = Math.max(this.peak, p);
    }

    /* sekme geri gelince: ses akışı ölmüşse false */
    alive() {
      const t = this.stream && this.stream.getAudioTracks()[0];
      return !!t && t.readyState === 'live';
    }

    stop() {
      this.on = false;
      this.run = (this.run || 0) + 1;
      if (this.stream) this.stream.getTracks().forEach((t) => { t.onended = null; t.stop(); });
      for (const n of [this.src, this.node, this.sink]) if (n) try { n.disconnect(); } catch (e) { /* yok */ }
      this.stream = this.src = this.node = this.sink = null;
      this.level = 0;
    }
  }

  NO.Mic = Mic;
})(window.NO = window.NO || {});
