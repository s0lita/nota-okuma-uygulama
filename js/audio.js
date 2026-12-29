/* Ses: gerçek piyano kayıtları (yüklenene kadar yedek sentez), metronom ve çalıcı */
(function (NO) {
  'use strict';

  const SAMPLE_STEPS = { C: 0, Ds: 3, Fs: 6, A: 9 };
  const SAMPLE_NAMES = [];
  for (let o = 1; o <= 7; o++) for (const n in SAMPLE_STEPS) SAMPLE_NAMES.push(n + o);
  SAMPLE_NAMES.push('C8');
  const sampleMidi = (nm) => {
    const m = /^([A-Za-z]+)(\d)$/.exec(nm);
    return (+m[2] + 1) * 12 + SAMPLE_STEPS[m[1]];
  };

  class Audio {
    /* Gerçek piyano seslerini arka planda yükler (yaklaşık 1 MB). */
    loadPiano() {
      if (this.pianoLoading || !this.ensure(true)) return;
      this.pianoLoading = true;
      this.samples = new Map();
      const names = SAMPLE_NAMES.slice().sort((a, b) => Math.abs(sampleMidi(a) - 62) - Math.abs(sampleMidi(b) - 62));
      let done = 0, failed = 0;
      const total = names.length;
      const decode = (ab) => new Promise((res, rej) => {
        const p = this.ctx.decodeAudioData(ab, res, rej);
        if (p && p.then) p.then(res, rej);
      });
      const next = () => {
        const nm = names.shift();
        if (!nm) return Promise.resolve();
        const get = () => fetch((NO.AUDIO_BASE || 'audio/piano/') + nm + '.mp3').then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
        return get().catch(() => new Promise((res) => setTimeout(res, 2500)).then(get)) // bağlantı koptuysa bir kez daha dene
          .then(decode)
          .then((buf) => { this.samples.set(sampleMidi(nm), buf); })
          .catch(() => { failed++; })
          .then(() => { done++; if (this.onProgress) this.onProgress(done, total, failed); return next(); });
      };
      Promise.all([next(), next(), next(), next()]);
    }

    nearestSample(midi) {
      if (!this.samples || !this.samples.size) return null;
      let best = null, bd = Infinity;
      for (const [m, buf] of this.samples) {
        const d = Math.abs(m - midi);
        if (d < bd) { bd = d; best = { midi: m, buf }; }
      }
      return bd <= 5 ? best : null;
    }

    ensure(noResume) {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.6;
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 4;
        this.master.connect(comp).connect(this.ctx.destination);
      }
      if (!noResume && this.ctx.state !== 'running' && this.ctx.state !== 'closed') {
        try { const r = this.ctx.resume(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* yok */ }
      }
      return true;
    }

    /* Çalıcının sıraya koyduğu sesleri hemen sustur (Durdur'a basınca uzun notalar çalmaya devam etmesin) */
    silence() {
      if (!this.ctx) return;
      this.busyUntil = Math.min(this.busyUntil || 0, this.ctx.currentTime + 0.4); // mikrofon hemen dinlemeye dönsün
      if (!this.voices) return;
      const t = this.ctx.currentTime;
      for (const v of this.voices) {
        try {
          v.g.gain.cancelScheduledValues(t);
          v.g.gain.setValueAtTime(v.g.gain.value, t);
          v.g.gain.setTargetAtTime(0, t, 0.03);
          for (const s of v.src) s.stop(t + 0.2);
        } catch (e) { /* zaten bitmiş */ }
      }
      this.voices.clear();
    }

    /* sing: kayıt çabuk söndüğü için uzun tutulan nota yavaş yavaş açılır (1 sn'de +9, 2 sn'de +15 dB), arada sessizlik kalmaz */
    note(midi, when, dur, vel, track, sing) {
      if (!this.ensure()) return;
      const reg = (g, srcs) => {
        if (!track) return;
        if (!this.voices) this.voices = new Set();
        const v = { g, src: srcs };
        this.voices.add(v);
        srcs[0].onended = () => this.voices && this.voices.delete(v);
      };
      const ctx = this.ctx;
      when = Math.max(when, ctx.currentTime);
      vel = vel == null ? 1 : vel;
      const s = this.nearestSample(midi);
      if (s) {
        const src = ctx.createBufferSource();
        src.buffer = s.buf;
        src.playbackRate.value = Math.pow(2, (midi - s.midi) / 12);
        const g = ctx.createGain();
        const peak = 0.75 * (vel < 1 ? Math.max(0.15, vel) : 1);
        const end = when + Math.max(0.15, dur);
        g.gain.setValueAtTime(peak, when);
        if (sing) {
          const db = (t) => (t < 1 ? 9 * t : Math.min(15, 9 + 6 * (t - 1))), len = end - when;
          for (const t of [1, 2]) if (t < len) g.gain.exponentialRampToValueAtTime(peak * Math.pow(10, db(t) / 20), when + t);
          g.gain.exponentialRampToValueAtTime(peak * Math.pow(10, db(len) / 20), end);
        } else g.gain.setValueAtTime(peak, end);
        g.gain.setTargetAtTime(0, end, 0.1); // tuş bırakılınca ses kesilir (piyanodaki keçe gibi)
        src.connect(g).connect(this.master);
        src.start(when);
        src.stop(end + 0.8);
        reg(g, [src]);
        this.busyUntil = Math.max(this.busyUntil || 0, end + 0.35);
        return;
      }
      const f = 440 * Math.pow(2, (midi - 69) / 12);
      const o1 = ctx.createOscillator();
      o1.type = 'triangle';
      o1.frequency.value = f;
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = f * 2;
      const g2 = ctx.createGain();
      g2.gain.value = 0.22;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(Math.min(9000, f * 9), when);
      filt.frequency.setTargetAtTime(Math.max(400, f * 2), when, 0.4);
      const env = ctx.createGain();
      const peak = 0.32 * vel * (midi < 48 ? 1.15 : 1);
      env.gain.setValueAtTime(0, when);
      env.gain.linearRampToValueAtTime(peak, when + 0.006);
      env.gain.setTargetAtTime(peak * 0.12, when + 0.006, 0.7);
      const end = when + Math.max(0.12, dur);
      this.busyUntil = Math.max(this.busyUntil || 0, end + 0.35);
      env.gain.setTargetAtTime(0, end, 0.07);
      o1.connect(filt);
      o2.connect(g2).connect(filt);
      filt.connect(env).connect(this.master);
      o1.start(when);
      o2.start(when);
      o1.stop(end + 0.6);
      o2.stop(end + 0.6);
      reg(env, [o1, o2]);
    }

    click(when, accent) {
      if (!this.ensure()) return;
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = accent ? 1600 : 1000;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(accent ? 0.18 : 0.1, when + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
      o.connect(g).connect(this.master);
      o.start(when);
      o.stop(when + 0.06);
    }

    latency() {
      const c = this.ctx;
      if (!c) return 0;
      return Math.min(0.4, Math.max(0, c.outputLatency || c.baseLatency || 0));
    }

    now() {
      return this.ctx ? this.ctx.currentTime : 0;
    }
  }

  /* Notaları zamanında çalar, döngü ve metronom destekler. */
  class Player {
    constructor(audio) {
      this.audio = audio;
      this.playing = false;
    }

    play(o) {
      this.stop();
      if (!this.audio.ensure()) return;
      this.o = o;
      this.spb = o.spb;
      const t0 = this.audio.now() + 0.12;
      this.segments = [{ t: t0, beat: o.from, spb: o.spb }]; this.hT = t0;
      this.idx = this.firstIdx(o.from);
      this.tickIdx = this.firstTick(o.from);
      this.playing = true;
      this.timer = setInterval(() => this.pump(), 25);
      this.pump();
    }

    firstIdx(beat) {
      const ev = this.o.events;
      let i = 0;
      while (i < ev.length && ev[i].start < beat - 1e-6) i++;
      return i;
    }

    firstTick(beat) {
      const t = this.o.ticks;
      let i = 0;
      while (i < t.length && t[i].beat < beat - 1e-6) i++;
      return i;
    }

    pump() {
      if (!this.playing) return;
      const o = this.o, a = this.audio;
      const horizonT = Math.max(this.hT, a.now() + 0.15); this.hT = horizonT;
      const limit = o.loop ? o.loop[1] : o.end;
      for (let guard = 0; guard < 4; guard++) {
        const seg = this.segments[this.segments.length - 1], spb = seg.spb;
        const horizonBeat = seg.beat + (horizonT - seg.t) / spb;
        const target = Math.min(horizonBeat, limit);
        const ev = o.events;
        while (this.idx < ev.length && ev[this.idx].start < target - 1e-9) {
          const e = ev[this.idx++];
          if (e.start < seg.beat - 1e-9) continue;
          const d = Math.min(e.dur, limit - e.start);
          a.note(e.midi, seg.t + (e.start - seg.beat) * spb, d * spb * 0.97, e.vel, true, e.sing);
        }
        if (o.metronome) {
          while (this.tickIdx < o.ticks.length && o.ticks[this.tickIdx].beat < target - 1e-9) {
            const tk = o.ticks[this.tickIdx++];
            if (tk.beat >= seg.beat - 1e-9) a.click(seg.t + (tk.beat - seg.beat) * spb, tk.accent);
          }
        }
        if (horizonBeat < limit) break;
        const tEnd = seg.t + (limit - seg.beat) * spb;
        if (o.loop) {
          this.segments.push({ t: tEnd, beat: o.loop[0], spb });
          if (this.segments.length > 8) this.segments.shift();
          this.idx = this.firstIdx(o.loop[0]);
          this.tickIdx = this.firstTick(o.loop[0]);
          continue;
        }
        if (a.now() >= tEnd + 0.2 + a.latency()) {
          this.stop();
          if (o.onEnd) o.onEnd();
        }
        break;
      }
    }

    /* çalarken hız değiştir: yer korunur, sıraya konmuş sesler bozulmaz */
    setSpeed(spb) {
      if (!this.playing || Math.abs(spb - this.spb) < 1e-9) return;
      this.pump(); if (!this.playing) return;
      this.spb = spb;
      const seg = this.segments[this.segments.length - 1], T = this.hT;
      if (T <= seg.t) { seg.spb = spb; return; }
      this.segments.push({ t: T, beat: seg.beat + (T - seg.t) / seg.spb, spb });
      if (this.segments.length > 8) this.segments.shift();
    }

    currentBeat() {
      if (!this.playing) return null;
      // tabletlerde ses hoparlörden gecikmeli çıkar: imleç duyulan sesle aynı yerde olsun
      const now = this.audio.now() - this.audio.latency();
      let seg = this.segments[0];
      for (const s of this.segments) if (s.t <= now) seg = s;
      if (now < seg.t) return seg.beat;
      const limit = this.o.loop ? this.o.loop[1] : this.o.end;
      return Math.min(limit, seg.beat + (now - seg.t) / seg.spb);
    }

    stop() {
      if (this.playing) this.audio.silence();
      this.playing = false;
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  NO.Audio = Audio;
  NO.Player = Player;
})(window.NO = window.NO || {});
