/* Müzik kulağı oyunları. Önce ton içinde duymak (ana ses, basamaklar), sonra akor, aralık, ritim; en sonda duyduğunu çalmak.
   Sıra ve yöntem: Foundations of Aural Skills (T. Chenette), An Introduction to Ear Training (D. Hart),
   Integrated Aural Skills (M. Wilson), ABRSM Piano 2025-26 kulak sınavları. Sorular burada rastgele üretilir. */
(function (NO) {
  'use strict';

  const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 11], SOL = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
  const semi = (min, d) => (min ? MIN : MAJ)[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  const seq = (list, t, d, v) => list.map((m, i) => ({ midi: m, start: t + i * d, dur: d * 0.98, vel: v || 0.9 }));
  const chord = (ms, t, d, v) => ms.map((m) => ({ midi: m, start: t, dur: d, vel: v || 0.75 }));
  const endOf = (ev) => Math.max(...ev.map((e) => e.start + e.dur));
  /* tonu kur: I IV V I */
  function cadence(t, min) {
    const T = min ? 3 : 4, A = min ? 8 : 9, b = 0.42;
    return [].concat(chord([t - 12, t, t + T, t + 7], 0, b), chord([t - 7, t, t + 5, t + A], b, b), chord([t - 5, t - 1, t + 2, t + 7], 2 * b, b), chord([t - 12, t, t + T, t + 7], 3 * b, 1));
  }
  const CAD = 2.7; // tonun kurulup bittiği an

  const AR = { 1: 'Küçük 2’li', 2: 'Büyük 2’li', 3: 'Küçük 3’lü', 4: 'Büyük 3’lü', 5: 'Tam 4’lü', 7: 'Tam 5’li', 8: 'Küçük 6’lı', 9: 'Büyük 6’lı', 10: 'Küçük 7’li', 11: 'Büyük 7’li', 12: 'Oktav' };
  const AK = { M: ['Majör', [0, 4, 7], 'aydınlık, açık'], m: ['Minör', [0, 3, 7], 'koyu, hüzünlü'], d: ['Eksik', [0, 3, 6], 'gergin, sıkışık'], a: ['Artık', [0, 4, 8], 'havada, bitmemiş'], 7: ['Yedili (V7)', [0, 4, 7, 10], 'eve dönmek ister'] };
  const RT = [
    [[1, 1, 1, 1], [2, 2], [2, 1, 1], [1, 1, 2], [1, 2, 1], [4], [3, 1], [1, 3]],
    [[1, 1, 1, 1], [0.5, 0.5, 1, 1, 1], [1, 1, 0.5, 0.5, 1], [1, 0.5, 0.5, 2], [0.5, 0.5, 0.5, 0.5, 2], [2, 0.5, 0.5, 1], [2, 1, 1], [1, 1, 1, 0.5, 0.5]],
    [[1.5, 0.5, 1, 1], [1, 0.5, 0.5, 1, 1], [1, -1, 1, 1], [1.5, 0.5, 2], [1, 1, -1, 1], [1, 1, 1.5, 0.5], [0.5, 0.5, 1, -1, 1], [2, 1.5, 0.5], [0.5, 1, 0.5, 2]],
  ];

  /* c: {rnd, pick(liste), want(şıklar)}: want zorlanılanı daha sık seçer. Döner: {q, ev, opts:[[değer, yazı]], ans, say, after, cmp} */
  const G = {
    yon: { t: 'İnce mi, kalın mı?', d: 'İkinci ses yukarı mı gitti, aşağı mı?', lv: ['Uzak sesler', 'Yakın sesler', 'Yan yana tuşlar'], make(l, c) {
      const a = c.want(['up', 'down', 'same']), m = 52 + c.int(24), s = [5 + c.int(8), 2 + c.int(3), 1 + c.int(2)][l], n = a === 'up' ? m + s : a === 'down' ? m - s : m;
      return { q: 'İkinci ses nereye gitti?', ev: seq([m, n], 0, 0.9), opts: [['up', '↗ Yukarı (ince)'], ['same', '= Aynı'], ['down', '↘ Aşağı (kalın)']], ans: a, say: a === 'same' ? 'İki ses aynıydı.' : 'Piyanoda ' + (a === 'up' ? 'sağa' : 'sola') + ', ' + s + ' yarım ses.' };
    } },
    ev: { t: 'Evde mi?', d: 'Ana sesi hisset: ezgi eve döndü mü, yolda mı kaldı?', lv: ['Tek ses', 'Kısa ezgi', 'Minör de var'], make(l, c) {
      const a = c.want(['ev', 'yol']), t = 57 + c.int(8), min = l === 2 && c.rnd() < 0.5;
      let list, last;
      if (!l) { last = a === 'ev' ? 0 : c.pick([1, 3, 4, 6]); list = [last]; } else {
        last = a === 'ev' ? c.pick([0, 7]) : c.pick(l === 1 ? [1, 4, 6] : [1, 2, 4, 6]);
        const up = last === 7 || last === 6; list = [last]; let p = last;
        for (let i = 0; i < 4; i++) { let n = p + (i === 0 ? c.pick(up ? [-1, -2] : [1, 2, -1]) : c.pick([-2, -1, 1, 2])); if (n < -1 || n > 7) n = p + (n < 0 ? 1 : -1); list.unshift(n); p = n; }
      }
      const ev = cadence(t, min).concat(seq(list.map((d) => t + semi(min, d)), CAD, l ? 0.42 : 1.2)); ev[ev.length - 1].dur = 1.3;
      const home = seq([t + semi(min, last), t + (last > 4 ? 12 : 0)], 0, 0.8);
      return { q: l ? 'Ezgi eve döndü mü?' : 'Akorlardan sonraki ses ev sesi mi?', ev, opts: [['ev', '⌂ Evde, bitti'], ['yol', '→ Yolda, devamı var']], ans: a, say: a === 'ev' ? 'Ana ses: her şey rahatladı.' : 'Son ses ' + (last + 1) + '. basamaktı. Şimdi eve götürüyorum, dinle.', after: a === 'ev' ? null : home };
    } },
    derece: { t: 'Kaçıncı ses?', d: 'Gamın hangi basamağı? Çalan kulağın en işe yarayan becerisi.', lv: ['1, 3, 5', '1’den 5’e', 'Bütün gam'], make(l, c) {
      const set = [[0, 2, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5, 6]][l], d = c.want(set.map(String)), n = +d, t = l < 2 ? 60 : 57 + c.int(8);
      const path = []; if (n <= 4) for (let i = n; i >= 0; i--) path.push(i); else for (let i = n; i <= 7; i++) path.push(i);
      return { q: 'Akorlardan sonraki ses kaçıncı basamak?', ev: cadence(t).concat(seq([t + semi(false, n)], CAD, 1.3)), opts: set.map((x) => [String(x), x + 1 + (l < 2 ? '<small>' + SOL[x] + '</small>' : '')]), ans: d, say: n + 1 + '. basamak. Eve yürüyüşünü dinle: ' + path.map((x) => (x % 7) + 1).join('–') + '.', after: seq(path.map((x) => t + semi(false, x)), 0, 0.5), cmp: (x) => cadence(t).concat(seq([t + semi(false, +x)], CAD, 1.2)) };
    } },
    akor: { t: 'Majör mü, minör mü?', d: 'Akorun rengi: aydınlık mı, koyu mu, gergin mi?', lv: ['Tek tek ve birlikte', 'Eksik de var', 'Beş çeşit akor'], make(l, c) {
      const set = [['M', 'm'], ['M', 'm', 'd'], ['M', 'm', 'd', 'a', '7']][l], a = c.want(set), r = 53 + c.int(12), mk = (k, br) => { const ms = AK[k][1].map((x) => r + x); return br ? seq(ms, 0, 0.45).concat(chord(ms, 0.45 * ms.length, 1.5, 0.8)) : chord(ms, 0, 1.8, 0.8); };
      return { q: 'Bu akor hangisi?', ev: mk(a, !l), opts: set.map((k) => [k, AK[k][0] + '<small>' + AK[k][2] + '</small>']), ans: a, say: AK[a][0] + ': ' + AK[a][2] + '. Yarım sesler: ' + AK[a][1].slice(1).map((x, i) => x - AK[a][1][i]).join(' + ') + '.', cmp: (x) => mk(x, !l) };
    } },
    aralik: { t: 'Aralıklar', d: 'İki ses arasındaki uzaklığı tanı.', lv: ['3’lü, 5’li, oktav', 'Büyük ve tam', 'Hepsi'], make(l, c) {
      const all = [[4, 7, 12], [2, 4, 5, 7, 12], Object.keys(AR).map(Number)][l], a = +c.want(all.map(String)), m = 55 + c.int(10), dn = l === 2 && c.rnd() < 0.35;
      const mk = (k) => { const p = dn ? [m + k, m] : [m, m + k]; return seq(p, 0, 0.8).concat(chord([m, m + k], 1.6, 1.4)); };
      let o = all; if (l === 2) { o = all.filter((x) => x !== a).sort((x, y) => Math.abs(x - a) - Math.abs(y - a) + (c.rnd() - 0.5) * 3).slice(0, 3).concat(a).sort((x, y) => x - y); }
      return { q: 'Bu iki ses arası ne kadar?', ev: mk(a), opts: o.map((k) => [String(k), AR[k] + '<small>' + k + ' yarım ses</small>']), ans: String(a), say: AR[a] + ': ' + a + ' yarım ses.' + (a === 7 ? ' Küçük Yıldız’ın başı gibi.' : ''), cmp: (x) => mk(+x) };
    } },
    yuru: { t: 'Akor yürüyüşü', d: 'Şarkının iskeletini duy: son akor I mi, IV mü, V mi?', lv: ['I ya da V', 'I, IV, V', 'vi de var'], make(l, c) {
      const set = [['I', 'V'], ['I', 'IV', 'V'], ['I', 'IV', 'V', 'vi']][l], N = { I: 'ev', IV: 'evden çıkış', V: 'dönmek istiyor', vi: 'hüzünlü yol' }, a = c.want(set), t = 57 + c.int(7);
      const C = { I: [-12, 0, 4, 7], IV: [-7, 0, 5, 9], V: [-5, -1, 2, 7], vi: [-15, 0, 4, 9] }, mk = (x) => cadence(t).concat(chord(C[x].map((k) => t + k), CAD + 0.2, 1.7));
      return { q: 'Aradan sonra gelen akor hangisi?', ev: mk(a), opts: set.map((x) => [x, x + '<small>' + N[x] + '</small>']), ans: a, say: a + ': ' + N[a] + '. En alttaki kalın sesi dinle, o akorun köküdür.', after: a === 'I' ? null : chord(C[a].map((k) => t + k), 0, 0.9).concat(chord(C.I.map((k) => t + k), 0.95, 1.5)), cmp: mk };
    } },
    olcu: { t: 'İki mi, üç mü?', d: 'Müzik kaçlı sayılıyor? Ayağınla vur, kuvvetli vuruşu bul.', lv: ['2 ya da 3', '3 ya da 4', 'Vurgular hafif'], make(l, c) {
      const set = l ? ['3', '4'] : ['2', '3'], a = c.want(set), n = +a, b = 0.5 - 0.05 * c.int(3), t = 55 + c.int(7), acc = l === 2 ? 0.72 : 1, ev = [], bars = n === 2 ? 6 : 4, H = [0, 3, 4, 0, 3, 0];
      const mel = [[7, 4, 7, 4], [9, 5, 9, 5], [7, 2, 5, 2], [4, 7, 4, 0], [5, 9, 5, 9], [4, 2, 4, 2]];
      for (let i = 0; i < bars; i++) { const h = i === bars - 1 ? 0 : H[i], root = [0, 0, 0, 5, 7][h], s = i * n * b; ev.push({ midi: t - 12 + (root > 5 ? root - 12 : root), start: s, dur: b, vel: acc }); for (let k = 1; k < n; k++) ev.push(...chord([t + (h === 4 ? 2 : h === 3 ? 5 : 4), t + (h === 3 ? 9 : 7)], s + k * b, b * 0.7, n === 4 && k === 2 ? 0.55 : 0.38)); for (let k = 0; k < n; k += c.rnd() < 0.4 ? 2 : 1) ev.push({ midi: t + 12 + mel[h === 4 ? 2 : h === 3 ? 1 : 0][k], start: s + k * b, dur: b, vel: k ? 0.5 : 0.8 }); }
      ev.push(...chord([t - 12, t, t + 4, t + 12], bars * n * b, 1.2, acc)); ev.sort((x, y) => x.start - y.start);
      return { q: 'Kaçlı sayılıyor?', ev, opts: set.map((x) => [x, x + '’' + { 2: 'li', 3: 'lü', 4: 'lü' }[x] + '<small>' + [...Array(+x).keys()].map((i) => (i ? i + 1 : '<b>1</b>')).join(' ') + '</small>']), ans: a, say: 'Kalın ses her ' + n + ' vuruşta bir geldi.' };
    } },
    yaz: { t: 'Hangi ritim?', d: 'Duyduğun ritmin notasını bul.', lv: ['Birlik, ikilik, dörtlük', 'Sekizlikler', 'Nokta ve sus'], make(l, c) {
      const L = RT[l].slice(), a = L.splice(c.int(L.length), 1)[0], o = [a]; while (o.length < 3) o.push(L.splice(c.int(L.length), 1)[0]);
      o.sort(() => c.rnd() - 0.5); const b = 0.6, mk = (r) => { let t = 4 * b; const ev = [0, 1, 2, 3].map((i) => ({ midi: 84, start: i * b, dur: 0.08, vel: i ? 0.35 : 0.6 })); for (const v of r) { if (v > 0) ev.push({ midi: 67, start: t, dur: v * b * 0.95, vel: 0.95 }); t += Math.abs(v) * b; } return ev; };
      return { q: 'Dört tıktan sonra hangi ritmi duydun?', wide: true, ev: mk(a), opts: o.map((r) => [r.join(), NO.ritimSvg(r)]), ans: a.join(), key: 'x', say: 'Vuruşları sayarak bir daha dinle.', cmp: (x) => mk(x.split(',').map(Number)) };
    } },
    fark: { t: 'Farkı bul', d: 'Ezgi iki kez çalınır; ikincisinde bir yer değişir.', lv: ['Başta mı, sonda mı?', 'Belki hiç değişmedi', 'Nota mı, ritim mi?'], make(l, c) {
      const set = [['b', 's'], ['b', 's', '0'], ['n', 'r']][l], T = { b: 'Başlarda', s: 'Sonlarda', 0: 'Hiç değişmedi', n: 'Bir nota değişti', r: 'Ritim değişti' }, a = c.want(set), t = 60 + c.int(6), b = 0.42;
      const ds = [0]; for (let i = 1; i < 7; i++) { let n = ds[i - 1] + c.pick([1, 1, -1, 2, -2]); if (n < 0 || n > 5) n = ds[i - 1] > 2 ? ds[i - 1] - 1 : ds[i - 1] + 1; ds.push(n); } ds.push(0);
      const len = [1, 1, 1, 1, 1, 1, 1, 2], d2 = ds.slice(), l2 = len.slice();
      if (a === 'r') { const i = c.pick([0, 2, 4]); l2[i] = 1.5; l2[i + 1] = 0.5; } else if (a !== '0') { const i = a === 'b' ? 1 + c.int(2) : a === 's' ? 5 + c.int(2) : 1 + c.int(6), up = d2[i] < 3; d2[i] += (up ? 1 : -1) * (l === 0 ? 3 : 2); }
      const mk = (D, N, t0) => { let x = t0; return D.map((d, i) => { const e = { midi: t + semi(false, d), start: x, dur: N[i] * b * 0.97, vel: 0.9 }; x += N[i] * b; return e; }); };
      const first = mk(ds, len, 0), gap = 9 * b + 0.8;
      return { q: l === 2 ? 'İkinci çalışta ne değişti?' : 'Değişen yer neredeydi?', ev: first.concat(mk(d2, l2, gap)), opts: set.map((x) => [x, T[x]]), ans: a, say: T[a] + '. Bir daha dinleyip yerini yakala.' };
    } },
    anlat: { t: 'Nasıl çalındı?', d: 'Gür mü hafif mi, bağlı mı kesik mi, hızlandı mı?', lv: ['Gürlük ve dokunuş', 'Giderek değişen', 'Küçük farklar'], make(l, c) {
      const A = l === 0 || (l === 2 && c.rnd() < 0.5), set = A ? ['pl', 'ps', 'fl', 'fs'] : ['cr', 'di', 'ac', 'ri'], T = { pl: 'Hafif ve bağlı', ps: 'Hafif ve kesik', fl: 'Gür ve bağlı', fs: 'Gür ve kesik', cr: 'Giderek gürleşti', di: 'Giderek hafifledi', ac: 'Giderek hızlandı', ri: 'Giderek yavaşladı' };
      const a = c.want(set), t = 57 + c.int(6), D = [0, 2, 4, 2, 3, 1, 2, 4, 5, 4, 2, 1, 0], ev = []; let x = 0;
      D.forEach((d, i) => { const k = i / (D.length - 1), z = l === 2 ? 0.6 : 1; let v = 0.6, s = 0.42, u = 0.98; if (A) { v = a[0] === 'p' ? (l === 2 ? 0.36 : 0.22) : (l === 2 ? 0.75 : 1); u = a[1] === 's' ? 0.28 : 1; } else if (a === 'cr') v = 0.6 - 0.4 * z + 0.8 * z * k; else if (a === 'di') v = 0.6 + 0.4 * z - 0.8 * z * k; else if (a === 'ac') s = 0.42 + 0.17 * z - 0.34 * z * k; else s = 0.42 - 0.17 * z + 0.34 * z * k; ev.push({ midi: t + 12 + semi(false, d), start: x, dur: s * u, vel: Math.min(1, v) }); if (i % 4 === 0) ev.push({ midi: t - 12 + (i === 4 ? 7 : 0), start: x, dur: A && a[1] === 's' ? s * 0.4 : s * 3, vel: Math.min(1, v * 0.8) }); x += s; });
      return { q: 'Müzik nasıl çalındı?', ev, opts: set.map((k) => [k, T[k]]), ans: a, say: T[a] + '.' };
    } },
  };
  const ORDER = ['yon', 'ev', 'derece', 'olcu', 'akor', 'yaz', 'fark', 'aralik', 'yuru', 'anlat'];

  /* bir soru üret. w: {şık: ağırlık} (zorlanılanlar) */
  function make(id, lv, w, rnd) {
    const R = rnd || Math.random, c = { rnd: R, int: (n) => Math.floor(R() * n) % n, pick: (a) => a[Math.floor(R() * a.length) % a.length] };
    c.want = (a) => { const q = a.map((x) => 1 + Math.min(4, (w && w[x]) || 0)); let r = R() * q.reduce((x, y) => x + y, 0), i = 0; while (i < a.length - 1 && (r -= q[i]) > 0) i++; return a[i]; };
    const q = G[id].make(lv, c); q.ev.sort((a, b) => a.start - b.start); q.id = id; q.lv = lv; return q;
  }

  /* Yankı: 6 kısa ezgi, her biri bir ölçü. İlk nota söylenir, gerisini kulağınla bulursun */
  NO.ECHO_LV = ['Üç ses: Do Re Mi', 'Beş ses: Do–Sol', 'Sol, Fa, Re majör', 'Bir oktav, minör de var'];
  NO.echoSong = function (lv, rnd) {
    const R0 = rnd || Math.random, pick = (a) => a[Math.floor(R0() * a.length) % a.length];
    const [k, min] = lv < 2 ? ['C'] : lv === 2 ? pick([['G'], ['F'], ['D']]) : pick([['C'], ['G'], ['A', true], ['D', true]]), hi = [2, 4, 4, 7][lv], oct = k === 'A' ? 3 : 4, R = [];
    const rh = [['1 1 2'], ['1 1 2', '1 1 1 1'], ['1 1 1 1', '1 .5 .5 2'], ['1 1 1 1', '1 .5 .5 1 1', '1 .5 .5 2']][lv];
    for (let i = 0; i < 6; i++) {
      const r = pick(rh).split(' '); let p = lv === 0 ? pick([0, 0, 2]) : pick([0, 0, 2, 4]), out = [];
      r.forEach((d, j) => {
        if (j) { const s = lv === 0 ? [-1, 1] : lv === 1 && i < 2 ? [-1, 1] : [-2, -1, -1, 1, 1, 2]; let n = p + pick(s); if (n < 0 || n > hi) n = p + (n < 0 ? 1 : -1); p = n; }
        out.push(NO.degNote(k, min, oct, p) + ':' + +d);
      });
      R.push(out.join(' '));
    }
    const s = NO.buildSong({ title: 'Yankı', tempo: 72, fifths: NO.keyFifths(k, min), R, L: [] });
    s.fixed = true; s.keyTr = NO.keyTr(k, min); s.tonic = NO.buildSong({ title: '', tempo: 60, R: [NO.degNote(k, min, oct, 0) + ':1'], L: [] }).notes[0].midi; s.min = !!min;
    return s;
  };

  /* ---------- ekran ---------- */
  /* c: {sheet, play(olaylar, bitince), over, unOver, store, saved(id), echo(lv), day(sn), card} */
  function UI(c) {
    const st = () => c.store.get('kn2-kulak', {}), of = (id) => Object.assign({ lv: 0, best: [], w: {} }, st()[id]);
    const put = (id, v) => { const a = st(); a[id] = v; c.store.set('kn2-kulak', a); };
    const stars = (n, tot) => (n >= tot ? 3 : n >= tot * 0.8 ? 2 : n >= tot * 0.6 ? 1 : 0);
    let r = null;

    function start(id, lv) {
      const mix = id === 'gun', list = mix ? mixList() : Array(10).fill([id, lv]);
      r = { id, lv, list, n: 0, ok: 0, w: null }; next();
    }
    function mixList() {
      const open = ORDER.filter((id, i) => i < 3 || of(ORDER[i - 1]).best[0] || of(id).best[0]), out = []; let last = '';
      for (let i = 0; i < 10; i++) { const a = open.filter((x) => x !== last), id = a[Math.floor(Math.random() * a.length)], v = of(id); last = id; out.push([id, Math.floor(Math.random() * (Math.min(2, v.lv) + 1)) || Math.min(2, v.lv)]); }
      return out;
    }
    function next() { const [id, lv] = r.list[r.n]; r.q = make(id, lv, of(id).w); r.a = null; r.t = Date.now(); draw(); hear(r.q.ev); }
    const hear = (ev) => c.play(ev, endOf(ev));
    function draw() {
      const q = r.q, done = r.a != null, right = r.a === q.ans;
      c.sheet(`<p class="mut">${G[q.id].t} · ${G[q.id].lv[q.lv]} · ${r.n + 1}/${r.list.length}</p><div class="kdots">${r.list.map((x, i) => `<i class="${i < r.n + (done ? 1 : 0) ? (r['r' + i] ? 'ok' : 'no') : i === r.n ? 'at' : ''}"></i>`).join('')}</div><h2>${q.q}</h2><div class="row mid"><button class="btn line" data-a="play">▶ ${done ? 'Soruyu tekrar dinle' : 'Tekrar dinle'}</button></div><div class="kopt${q.wide ? ' wide' : ''}">${q.opts.map(([v, t]) => `<button type="button" class="ko${done ? (v === q.ans ? ' ok' : v === r.a ? ' no' : ' dim') : ''}" data-a="o:${v}">${t}</button>`).join('')}</div><p class="heardbig" role="status" style="color:var(--${right ? 'ok' : 'bad'})">${done ? (right ? '✓ Doğru. ' : '✗ ') + q.say : ''}</p>${done && !right && q.cmp ? '<div class="row mid wrap"><button class="btn line" data-a="mine">▶ Senin seçtiğin</button><button class="btn line" data-a="play">▶ Doğrusu</button></div>' : ''}<div class="row end"><button class="btn line" data-a="x">Bitir</button>${done ? `<button class="btn" data-a="next">${r.n + 1 < r.list.length ? 'Sıradaki' : 'Sonuç'}</button>` : ''}</div>`, act);
    }
    function act(a) {
      if (a === 'x') { r = null; c.unOver(); c.saved(); return; }
      if (a === 'play') { draw(); hear(r.q.ev); return; }
      if (a === 'mine') { draw(); hear(r.q.cmp(r.a)); return; }
      if (a === 'next') { r.n++; if (r.n < r.list.length) next(); else finish(); return; }
      if (r.a != null) { draw(); return; }
      r.a = a.slice(2); const q = r.q, ok = r.a === q.ans; if (ok) r.ok++; r['r' + r.n] = ok;
      const v = of(q.id); if (!q.key) { v.w = Object.assign({}, v.w); v.w[q.ans] = +Math.max(0, (v.w[q.ans] || 0) * 0.8 + (ok ? -0.4 : 1.5)).toFixed(2); } put(q.id, v);
      c.day(Math.min(25, (Date.now() - r.t) / 1000)); draw(); if (q.after) hear(q.after);
    }
    function finish() {
      const mix = r.id === 'gun', tot = r.list.length, s = stars(r.ok, tot); let msg = '', up = false;
      if (!mix) {
        const v = of(r.id); v.best = v.best.slice(); v.best[r.lv] = Math.max(v.best[r.lv] || 0, s);
        if (s >= 2 && v.lv === r.lv && r.lv < 2) { v.lv++; up = true; msg = 'Yeni seviye açıldı: ' + G[r.id].lv[v.lv] + '.'; } else if (s < 2) msg = 'Sıradaki seviye için 10 soruda 8 doğru gerekiyor. Cevaplamadan önce sesi içinden söylemeyi dene.';
        put(r.id, v);
      } else msg = 'Karışık çalışmak o anda zor gelir ama daha kalıcı öğretir.';
      const id = r.id, lv = r.lv, n = r.ok; r = null; c.saved(mix ? 'gun' : id);
      c.sheet(`<p class="big3">${c.stars(s)}</p><h2 style="text-align:center">${s === 3 ? 'Kulağın çok iyi!' : s === 2 ? 'Güzel oldu' : s ? 'İyi gidiyorsun' : 'Bir daha deneyelim'}</h2><p style="text-align:center">${tot} sorudan ${n} doğru.<br>${msg}</p><div class="row end"><button class="btn line" data-a="x">Bitir</button><button class="btn${up ? ' line' : ''}" data-a="again">Tekrar</button>${up ? '<button class="btn" data-a="up">Yeni seviye</button>' : ''}</div>`, (a) => { if (a === 'x') { c.unOver(); c.saved(); } else start(id, a === 'up' ? lv + 1 : lv); });
    }
    /* oyunun kapağı: seviye seç */
    function open(id) {
      c.over(); if (id === 'gun') return start('gun', 0);
      const v = of(id), g = G[id];
      c.sheet(`<h2>${g.t}</h2><p>${g.d}</p><div class="sts">${g.lv.map((t, i) => `<button type="button" class="st${i === v.lv ? ' nx' : ''}" data-a="${i}"${i > v.lv ? ' disabled' : ''}>${i + 1}. ${t}${i > v.lv ? '<small>kilitli</small>' : c.stars(v.best[i])}</button>`).join('')}</div><p class="mut">10 soru. 8 doğru yapınca bir sonraki seviye açılır. İpucu: önce sesi içinden söyle, sonra seç.</p><div class="row end"><button class="btn line" data-a="x">Vazgeç</button><button class="btn" data-a="${v.lv}">Başla</button></div>`, (a) => { if (a === 'x') c.unOver(); else start(id, +a); });
    }
    function cards() {
      const all = [c.card('Günün kulağı', 'Açık oyunlardan karışık 10 soru. 3 dakika.', () => open('gun'), null, 'gun')];
      const e = of('yanki');
      all.push(c.card('Yankı: duyduğunu çal', 'Kısa bir ezgi çalarım, sen piyanonda bulup çalarsın. Kulakla eli birleştiren oyun.', () => { c.over(); c.sheet(`<h2>Yankı</h2><p>Ezgiyi dinle, içinden söyle, sonra piyanoda çal. <b>İlk notayı ben gösteririm</b>; gerisini kulağın bulsun: yukarı mı gidiyor, yanındaki tuş mu, atlıyor mu?</p><div class="sts">${NO.ECHO_LV.map((t, i) => `<button type="button" class="st${i === e.lv ? ' nx' : ''}" data-a="${i}"${i > e.lv ? ' disabled' : ''}>${i + 1}. ${t}${i > e.lv ? '<small>kilitli</small>' : c.stars(e.best[i])}</button>`).join('')}</div><div class="row end"><button class="btn line" data-a="x">Vazgeç</button><button class="btn" data-a="${e.lv}">Başla</button></div>`, (a) => { c.unOver(); if (a !== 'x') c.echo(+a); }); }, e.best, 'yanki'));
      for (const id of ORDER) all.push(c.card(G[id].t, G[id].d, () => open(id), of(id).best, id));
      return all;
    }
    /* Yankı bitti: seviye aç */
    function echoDone(lv, s) { const v = of('yanki'); v.best = v.best.slice(); v.best[lv] = Math.max(v.best[lv] || 0, s); let up = false; if (s >= 2 && v.lv === lv && lv < NO.ECHO_LV.length - 1) { v.lv++; up = true; } put('yanki', v); c.saved('yanki'); return up; }
    return { cards, open, start, echoDone, best: (id, lv) => of(id).best[lv] || 0, off() { r = null; }, get r() { return r; } };
  }

  NO.Kulak = { G, ORDER, make, UI, cadence };
})(window.NO = window.NO || {});
