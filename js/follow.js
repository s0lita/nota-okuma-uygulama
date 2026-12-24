/* Takipçi: Kulak'ın (ear.js) duyduklarını şarkıyla eşleştirir.
   - Beklenen notaların hepsi duyulunca ilerler; akorda notalar art arda da gelebilir.
   - Her tuş vuruşu bir notayı bir kez sayar (aynı nota iki kez yazılıysa iki kez basılmalı).
   - Çalan kişi bir notayı atlayıp devam ettiyse arkasından yetişir (senkron).
   getExpected(yaş): yaş = vuruştan beri geçen saniye. Döner: {key, midis (grubun tümü), ok (duyulanlar), next: [[..],[..]]} | null */
(function (NO) {
  'use strict';

  const CLEAR = 6; // piyano puanı bunun üstündeyse tek bakış yeter

  class Follower {
    constructor(sr, cb, opts) {
      this.ear = new NO.Ear(sr, opts);
      this.cb = cb; // onHit(midi), onHear([midi]), onWrong(midi), onSkip(n), getExpected()
      this.strict = 'normal';
      this.key = undefined;
      // "Klavyemi tanıt" ile öğrenilenler (yoksa genel ayar kullanılır)
      this.minPiano = null; // bu klavyenin sesi için gereken en az piyano puanı
      this.minLevel = 0; // bundan kısık sesler (televizyon, yan oda) dinlenmez
      this.faint = 0;
      this.recent = new Map(); // nota -> en son sayıldığı vuruşun zamanı (örnek)
      this.reset();
    }

    reset() { this.ahead = []; this.lost = 0; }

    push(chunk) {
      for (const e of this.ear.push(chunk)) if (e.type === 'look') this.look(e);
    }

    /* Bu vuruşta m notasına gerçekten yeni basıldığına güven (gerçek piyano kayıtlarıyla ayarlandı).
       Az önce çalınan nota yeniden sayılacaksa daha kesin kanıt ister: çınlama ikinci vuruş sanılmasın. */
    sure(on, sp, m, add) {
      // önce: bu ses gerçekten piyano mu? Konuşma, tıkırtı ve gürültü burada elenir.
      // Bir süredir piyano duyulmadıysa daha da emin olmak gerekir.
      const cold = this.lastHit == null || on.at - this.lastHit > 4 * this.ear.sr;
      const pn = sp.piano(m), min = (this.minPiano != null ? this.minPiano : 2) + (this.strict === 'strict' ? 1 : this.strict === 'easy' ? -1 : 0) + (cold ? 1 : 0);
      if (pn < min) { on.seen.delete(m); return false; }
      // çok net değilse bir sonraki bakışta (30 ms sonra) da aynı nota duyulmalı: konuşmanın perdesi kayar, piyanonunki durur
      if (!on.seen.has(m)) on.seen.set(m, sp.n);
      if (pn < CLEAR && on.seen.get(m) === sp.n && !on.last) return false;
      const r = sp.rise(m);
      const c = 0.29 * Math.max(-6, Math.min(30, r.up)) + 30 * Math.min(0.5, on.strength) + 0.02 * Math.max(-30, r.rel) - 3.6 - (r.leak > 5 ? 3 : 0);
      const t = this.recent.get(m), again = t != null && on.at - t.at < 2.5 * this.ear.sr;
      if (again && (on.at - t.at < 0.09 * this.ear.sr || on.at < t.end + 0.04 * this.ear.sr)) return false; // o vuruşta zaten sayıldı
      // Basılı tutulan nota dalgalanabilir (dijital klavyelerde çok olur); yeni basış ise belirgin bir darbeyle gelir
      const up = Math.max(r.up, r.odd);
      // Ritim dersi: hep aynı tuş çalınır. Net bir piyano sesi ve belirgin bir darbe yeter, yükseliş aranmaz
      if (this.solo && pn > CLEAR && on.strength > 0.25) return true;
      // Tempoda notanın zamanı bellidir: net duyulan tekrar için daha az kanıt yeter
      const timed = this.timed && pn > CLEAR;
      if (again && (timed ? up < 3 : up < 5 || up + 40 * on.strength < 11)) return false;
      const base = this.strict === 'strict' ? 0.7 : this.strict === 'easy' ? -0.5 : 0;
      return c > base + (again && !timed ? 1 : 0) - (timed ? 1.5 : 0) + (add || 0);
    }

    count(on, m) { this.lastHit = on.at; on.used.add(m); this.recent.set(m, { at: on.at, end: on.end != null ? on.end : this.ear.n }); }

    look(e) {
      const on = e.onset, sp = e.spec, cb = this.cb;
      on.seen = on.seen || new Map();
      on.last = false;
      sp.n = e.age;
      let exp = cb.getExpected ? cb.getExpected((this.ear.n - on.at) / this.ear.sr) : null;
      this.timed = !!(exp && exp.timed); this.solo = !!(exp && exp.solo);
      on.peak = Math.max(on.peak || 0, this.ear.level);
      if (on.peak < this.minLevel) {
        // hep kısık ama beklenen nota net geliyorsa tablet uzaklaşmıştır: eşiği kendiliğinden düşür
        if (exp && !on.fa && exp.midis.some((m) => sp.piano(m) > CLEAR) && sp.check(exp.midis).length) { on.fa = true; if (++this.faint >= 2) { this.minLevel = on.peak * 0.6; this.faint = 0; } }
        return;
      }
      if (!exp) {
        if (e.age > 0.17 && !on.told && on.strength > 0.05) { const h = sp.solve([], 4).filter((x) => x.rel > 0.4 && this.sure(on, sp, x.midi, 0.5)).map((x) => x.midi); if (h.length) { on.told = true; h.forEach((m) => this.count(on, m)); cb.onHear(h); } }
        return;
      }
      if (exp.key !== this.key) { this.key = exp.key; this.reset(); }
      const need = exp.midis.filter((m) => !exp.ok.has(m) && !on.used.has(m));
      const all = new Set(exp.midis);
      // bu vuruş önceki grubu tamamladıysa: onun notaları da hesaba katılır (harmonikleri yeni nota sanılmasın), daha kesin kanıt istenir
      const old = on.key != null && on.key !== exp.key, ctx = old ? [...new Set([...exp.midis, ...on.used])] : exp.midis;
      const hits = need.length ? sp.check(ctx).filter((m) => need.includes(m) && this.sure(on, sp, m, old ? 2 : 0) && !(old && [...on.used].some((u) => [12, 19, 24, 28, 31].includes(m - u)))) : [];
      if (hits.length) on.key = exp.key;
      for (const m of hits) { this.count(on, m); on.hit = true; this.ear.learn(sp, m); }
      if (hits.length) cb.onHear(hits);
      // akor: çoğu kesin duyulduysa kalanı gevşek kanıtla da kabul et
      const n = all.size, sure = exp.midis.filter((m) => exp.ok.has(m) || hits.includes(m));
      const rest = exp.midis.filter((m) => !sure.includes(m));
      const extra = [];
      if (rest.length && sure.length && this.strict !== 'strict' && (on.hit || sure.length)) {
        for (const m of rest) if (!on.used.has(m) && on.hit && sp.weak(m) && this.sure(on, sp, m, -0.5)) extra.push(m);
        const left = rest.length - extra.length;
        const okLeft = this.strict === 'easy' ? Math.floor(n / 2) : n >= 4 ? 1 : 0;
        if (left <= okLeft && (left === 0 || e.age > 0.2)) { for (const m of rest) if (!extra.includes(m)) extra.push(m); }
        else extra.length = 0;
      }
      for (const m of hits.concat(extra)) { this.count(on, m); cb.onHit(m, { key: exp.key, piano: sp.piano(m), level: on.peak, age: (this.ear.n - on.at) / this.ear.sr }); }
      if (hits.length || extra.length) return;
      if (on.hit) return;

      // atlama: çalan devam ettiyse yetiş. Art arda vuruşlar sıradaki gruplara art arda uyuyorsa oraya geçilir.
      const nx = exp.next || [];
      if (nx.length && this.strict !== 'strict' && this.lastHit != null && on.at - this.lastHit < 20 * this.ear.sr && e.age > 0.13 && on.strength > 0.07) {
        const half = sure.length >= n / 2 && sure.length > 0;
        if (on.strength > 0.06 && this.lostId !== on.id) { this.lostId = on.id; this.lost++; }
        const reach = Math.min(nx.length, this.lost >= 10 ? 60 : this.lost >= 4 ? 18 : 5);
        let free = null; // uzun süre bulamadıysa daha ileriye bak
        for (let j = 0; j < reach; j++) {
          const g = nx[j];
          if (same(g, exp.midis) || g.some((m) => on.used.has(m))) continue;
          if (j >= 5) {
            // uzaktaki gruplar için tek serbest çözüm yeter (hızlı eleme)
            free = free || new Set(sp.solve([], 6).map((x) => x.midi));
            if (g.filter((m) => free.has(m)).length < g.length * 0.75) continue;
          }
          if (sp.check(g).filter((m) => sp.piano(m) > 6 && this.sure(on, sp, m, 1.5)).length < Math.max(1, Math.ceil(g.length * 0.75))) continue;
          let run = 1;
          for (const h of this.ahead) if (h.id < on.id && (on.at > h.end - 0.03 * this.ear.sr || (h.str > 0.12 && on.strength > 0.12 && on.at - h.at > 0.07 * this.ear.sr)) && h.j < j && h.j >= j - 2) run = Math.max(run, h.run + 1);
          if (run >= (j <= 6 ? 3 : 4) || (j === 0 && half)) { g.forEach((m) => this.count(on, m)); on.hit = true; cb.onSkip(j + 2); return; }
          const old = this.ahead.find((h) => h.id === on.id && h.j === j);
          if (old) old.run = Math.max(old.run, run); else this.ahead.push({ id: on.id, at: on.at, str: on.strength, end: on.end != null ? on.end : this.ear.n, j, run });
        }
        if (this.ahead.length > 80) this.ahead.splice(0, 30);
      }
      // yanlış nota: vuruş belirgin, beklenen hiçbir şey yok, aynı perde iki bakışta da en güçlü
      if (on.strength > 0.06 && e.age > 0.16 && !on.wrong) {
        const top = sp.solve([], 1)[0];
        if (top && top.midi === on.top && sp.piano(top.midi) > 4 && this.sure(on, sp, top.midi, 1.5) && !all.has(top.midi) && !(exp.prev || []).includes(top.midi) && ![12, 19, 24].some((d) => all.has(top.midi - d) || all.has(top.midi + d) && exp.ok.has(top.midi + d))) {
          if (++on.topN >= 2) { on.wrong = true; cb.onWrong(top.midi); }
        } else { on.top = top ? top.midi : null; on.topN = 0; }
      }
    }
  }

  const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
  NO.Follower = Follower;
})(typeof window !== 'undefined' ? (window.NO = window.NO || {}) : (globalThis.NO = globalThis.NO || {}));
