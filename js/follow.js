/* Takipçi: Kulak'ın (ear.js) duyduklarını şarkıyla eşleştirir.
   - Beklenen notaların hepsi duyulunca ilerler; akorda notalar art arda da gelebilir.
   - Her tuş vuruşu bir notayı bir kez sayar (aynı nota iki kez yazılıysa iki kez basılmalı).
   - Çalan kişi bir notayı atlayıp devam ettiyse arkasından yetişir (senkron).
   getExpected(yaş): yaş = vuruştan beri geçen saniye. Döner: {key, midis (grubun tümü), ok (duyulanlar), next: [[..],[..]]} | null */
(function (NO) {
  'use strict';

  const STEP = { 12: 2, 19: 3, 24: 4, 28: 5, 31: 6, 36: 8 }; // aralık -> üstteki nota, alttakinin kaçıncı harmoniği
  const FLOOR = -42, OWN = 24, KNOWN = 2, NEAR = 3, GUESS = 4, ANEW = 2.5;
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
      this.prof = new Map(); // nota -> tek başına çalınınca harmoniklerinin gücü (bu klavyenin tınısı)
      this.recent = new Map(); // nota -> en son sayıldığı vuruşun zamanı (örnek)
      this.octOk = new Set(); // yeniden basınca kabul edilen oktavlar
      this.reset();
    }

    reset() { this.ahead = []; this.lost = 0; this.deny = new Map(); }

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
      const timed = this.timed && pn > CLEAR;
      if (again) {
        const q = this.anew(on, sp, m, r, pn), firm = on.strength > 0.3 && q > ANEW;
        if (timed ? !(q > 1.5 || (up >= 3 && q > -1)) : !firm && (up < 5 || up + 40 * on.strength < 11)) return false;
        if (firm) return true;
      }
      const base = this.strict === 'strict' ? 0.7 : this.strict === 'easy' ? -0.5 : 0;
      return c > base + (again && !timed ? 1 : 0) - (timed ? 1.5 : 0) + (add || 0);
    }

    /* Akorda m'ye gerçekten basıldı mı, yoksa öteki notaların içinde mi tınlıyor (alttaki Do'nun içinde üstteki Do ve Sol da duyulur)?
       true / false; null: henüz erken, sonraki bakışı bekle */
    struck(on, sp, m, others, age) {
      const r = this.judge(on, sp, m, others, age);
      if (r !== false || this.timed || this.strict === 'strict') return r;
      // aynı yerde üç basışta da emin olunamadıysa kilitlenme: geç
      const d = this.deny.get(m) || new Set(); d.add(on.id); this.deny.set(m, d);
      return d.size >= 4;
    }

    judge(on, sp, m, others, age) {
      if (!others.length) return true;
      const own = sp.own(m, others), a = sp.harm(m);
      let top = -120; for (const x of [m, ...others]) for (const v of sp.harm(x).slice(1)) if (v > top) top = v;
      if (own.length) { // yalnız kendisine ait sesler var mı
        const v = own.map((h) => a[h]).sort((x, y) => y - x);
        return (v[0] + (v.length > 1 ? v[1] : v[0])) / 2 > top - OWN;
      }
      if (age < 0.2 && !on.fin) return null;
      if (age > 0.42) return false; // bundan sonra harmonikler farklı hızda söner, karşılaştırma yanıltır
      const u = others.filter((x) => STEP[m - x]).sort((x, y) => (this.prof.has(y) ? 1 : 0) - (this.prof.has(x) ? 1 : 0) || y - x)[0];
      if (u == null) return true;
      const n = STEP[m - u], b = sp.harm(u), mx = Math.max(...b.slice(1)), rest = others.filter((x) => x !== u);
      const free = rest.length ? new Set(sp.own(u, rest)) : null, ok = (h) => !free || h > 8 || free.has(h);
      let t = this.prof.get(u), lim = KNOWN;
      for (const d of [1, -1, 2, -2]) if (!t && this.prof.has(u + d)) { t = this.prof.get(u + d); lim = NEAR; }
      const r = t && excess(b, t.a, mx, n, ok);
      if (r != null) { // kıl payı ise bir sonraki bakış da doğrulamalı
        on.vote = on.vote || new Map();
        const y = r > lim ? (on.vote.get(m) || 0) + 1 : 0; on.vote.set(m, y);
        return r > lim + 4 || y >= 2 || (y === 1 && on.fin);
      }
      if (this.timed) return true; // tempoda tekrar deneme şansı yok: emin değilsen çalanın lehine
      // tınısı bilinmiyor: ortak harmonik iki yanındakilerden belirgin güçlüyse basılmıştır
      const v = [];
      for (let h = n; h < 12 && v.length < (n === 2 ? 3 : 2); h += n) v.push(Math.max(b[h], mx + FLOOR) - (Math.max(b[h - 1], mx + FLOOR) + Math.max(b[h + 1], mx + FLOOR)) / 2);
      return v.reduce((x, y) => x + y, 0) / v.length > GUESS;
    }

    /* tek başına çalınan notadan bu klavyenin tınısını öğren */
    study(sp, m) {
      const a = sp.harm(m), mx = Math.max(...a.slice(1)); if (mx < -100) return;
      const v = a.map((x) => Math.max(-60, x - mx)), p = this.prof.get(m);
      if (!p) this.prof.set(m, { a: v, n: 1 });
      else { const k = Math.max(0.2, 1 / (p.n + 1)); p.a = p.a.map((x, h) => x + (v[h] - x) * k); p.n++; }
      this.learned = true;
    }

    /* Hâlâ çınlayan notaya yeniden mi basıldı, yoksa bırakma sesi ya da komşu tuş mu? (beş farklı piyano sesiyle öğrenildi) */
    anew(on, sp, m, r, pn) {
      const c = (x, l, h) => Math.max(l, Math.min(h, x));
      if (sp.first == null) { const q = sp.solve([], 1)[0]; sp.first = q ? q.midi : 0; }
      return -0.013 * c(r.up, -6, 15) + 0.112 * c(r.odd, -6, 15) + 0.134 * c(r.high, -8, 15) - 0.058 * Math.min(on.strength, 0.9) + 0.122 * c(pn, -3, 16) - 7.433 * (r.leak > 5) + 0.640 * (sp.first === m) + 1.237 * !!sp.check([m]).length - 4.661 * (on.strength < 0.3) - 0.209;
    }

    count(on, m) { this.lastHit = on.at; on.used.add(m); this.recent.set(m, { at: on.at, end: on.end != null ? on.end : this.ear.n }); }

    look(e) {
      const on = e.onset, sp = e.spec, cb = this.cb;
      on.seen = on.seen || new Map();
      on.last = false; on.fin = !!e.last;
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
      let hits = need.length ? sp.check(ctx).filter((m) => need.includes(m) && this.sure(on, sp, m, old ? 2 : 0) && !(old && [...on.used].some((u) => [12, 19, 24, 28, 31].includes(m - u)))) : [];
      if (ctx.length > 1 && hits.length) hits = hits.filter((m) => this.struck(on, sp, m, ctx.filter((x) => x !== m && (hits.includes(x) || on.used.has(x) || x < m)), e.age));
      if (hits.length) on.key = exp.key;
      for (const m of hits) { this.count(on, m); on.hit = true; this.ear.learn(sp, m); }
      if (hits.length) cb.onHear(hits);
      // akor: çoğu kesin duyulduysa kalanı gevşek kanıtla da kabul et
      const n = all.size, sure = exp.midis.filter((m) => exp.ok.has(m) || hits.includes(m));
      const rest = exp.midis.filter((m) => !sure.includes(m));
      const extra = [];
      if (rest.length && sure.length && this.strict !== 'strict' && (on.hit || sure.length)) {
        for (const m of rest) if (!on.used.has(m) && on.hit && sp.weak(m) && this.sure(on, sp, m, -0.5) && this.struck(on, sp, m, exp.midis.filter((x) => x !== m), e.age)) extra.push(m);
        const left = rest.length - extra.length;
        // 4+ sesli akorda, ötekilerin içinde tamamen eriyen tek nota ayırt edilemeyebilir: ona takılma
        const okLeft = this.strict === 'easy' ? Math.floor(n / 2) : n >= 4 && rest.every((m) => extra.includes(m) || !sp.own(m, exp.midis.filter((x) => x !== m)).length) ? 1 : 0;
        if (left <= okLeft && (left === 0 || e.age > 0.2)) { for (const m of rest) if (!extra.includes(m)) extra.push(m); }
        else extra.length = 0;
      }
      for (const m of hits.concat(extra)) { this.count(on, m); cb.onHit(m, { key: exp.key, piano: sp.piano(m), level: on.peak, age: (this.ear.n - on.at) / this.ear.sr }); }
      if (hits.length) on.one = exp.midis.length === 1 && !old ? hits[0] : null;
      // oktav: üstteki nota alttakinin içinde erir. Tınısı tanınmıyorsa çalanı sonsuza dek bekletme: aynı yere yeniden, net basınca kabul et
      if (!this.timed && !old && this.strict !== 'strict' && rest.length > extra.length && sure.length && e.age > 0.2 && on.strength > 0.1) {
        const under = rest.map((m) => sure.find((x) => x < m && (m - x) % 12 === 0)), top = under.every(Boolean) && sp.solve([], 1)[0];
        if (top && all.has(top.midi) && under.every((x) => sp.piano(x) > CLEAR)) {
          const id = exp.midis.join();
          if (!this.oct || this.oct.key !== exp.key) this.oct = { key: exp.key, on: new Set() };
          this.oct.on.add(on.id);
          if (this.oct.on.size >= (this.octOk.has(id) ? 2 : 3)) {
            this.octOk.add(id);
            for (const m of rest) { this.count(on, m); cb.onHit(m, { key: exp.key, piano: sp.piano(m), level: on.peak, age: (this.ear.n - on.at) / this.ear.sr }); }
            on.hit = true; return;
          }
        }
      }
      if (hits.length || extra.length) return;
      if (on.hit) { if (on.one != null && !on.known && e.age > 0.22 && !on.fin && on.used.size === 1 && sp.piano(on.one) > CLEAR) { on.known = true; this.study(sp, on.one); } return; }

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

  /* ortak harmoniklerde beklenenden sapma (dB). Ses düzeyi ve parlaklık, ortak olmayan harmoniklerden bulunur */
  function excess(b, t, mx, n, ok) {
    const pts = [];
    for (let h = 1; h <= 12; h++) if (h % n && ok(h) && t[h] > FLOOR) pts.push([Math.log2(h), Math.max(b[h] - mx, FLOOR - 6) - t[h]]);
    if (pts.length < 2) return null;
    let c = pts.reduce((s, x) => s + x[1], 0) / pts.length, k = 0;
    if (pts.length > 2) { const m = pts.reduce((s, x) => s + x[0], 0) / pts.length; let p = 0, q = 0.6; for (const x of pts) { p += (x[0] - m) * (x[1] - c); q += (x[0] - m) ** 2; } k = Math.max(-4, Math.min(4, p / q)); c -= k * m; }
    const r = [];
    for (let h = n; h <= 12 && r.length < 3; h += n) if (ok(h)) r.push(Math.max(b[h] - mx, FLOOR) - (Math.max(t[h], FLOOR) + c + k * Math.log2(h)));
    if (!r.length) return null;
    const p = r.map((x) => (x > 0 ? x : -0.6 * x)).sort((x, y) => y - x);
    return (p[0] + (p[1] == null ? p[0] : p[1])) / 2;
  }

  const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
  NO.Follower = Follower;
})(typeof window !== 'undefined' ? (window.NO = window.NO || {}) : (globalThis.NO = globalThis.NO || {}));
