/* Ses: basit piyano sesi, metronom ve çalıcı */
(function (NO) {
  'use strict';

  class Audio {
    ensure() {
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
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }

    note(midi, when, dur, vel) {
      if (!this.ensure()) return;
      const ctx = this.ctx;
      when = Math.max(when, ctx.currentTime);
      vel = vel == null ? 1 : vel;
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
      this.segments = [{ t: t0, beat: o.from }];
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
      const o = this.o, a = this.audio, spb = this.spb;
      const horizonT = a.now() + 0.15;
      const limit = o.loop ? o.loop[1] : o.end;
      for (let guard = 0; guard < 4; guard++) {
        const seg = this.segments[this.segments.length - 1];
        const horizonBeat = seg.beat + (horizonT - seg.t) / spb;
        const target = Math.min(horizonBeat, limit);
        const ev = o.events;
        while (this.idx < ev.length && ev[this.idx].start < target - 1e-9) {
          const e = ev[this.idx++];
          if (e.start < seg.beat - 1e-9) continue;
          const d = Math.min(e.dur, limit - e.start);
          a.note(e.midi, seg.t + (e.start - seg.beat) * spb, d * spb * 0.97, e.vel);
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
          this.segments.push({ t: tEnd, beat: o.loop[0] });
          if (this.segments.length > 4) this.segments.shift();
          this.idx = this.firstIdx(o.loop[0]);
          this.tickIdx = this.firstTick(o.loop[0]);
          continue;
        }
        if (a.now() >= tEnd + 0.2) {
          this.stop();
          if (o.onEnd) o.onEnd();
        }
        break;
      }
    }

    currentBeat() {
      if (!this.playing) return null;
      const now = this.audio.now();
      let seg = this.segments[0];
      for (const s of this.segments) if (s.t <= now) seg = s;
      if (now < seg.t) return seg.beat;
      const limit = this.o.loop ? this.o.loop[1] : this.o.end;
      return Math.min(limit, seg.beat + (now - seg.t) / this.spb);
    }

    stop() {
      this.playing = false;
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  NO.Audio = Audio;
  NO.Player = Player;
})(window.NO = window.NO || {});
