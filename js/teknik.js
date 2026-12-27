/* Teknik: gam, arpej, akor ve eşlik alıştırmaları + ilk bakışta çalma (deşifre) parçaları.
   Sıra: ABRSM Piano 2025-26 (Initial, Grade 1-3) ve Baylor "Piano Basics" (M. Clark, CC BY-NC-SA 4.0).
   Parmak numaraları: aynı kitabın parmak ekleri; kromatik gam klasik parmaklamayla. */
(function (NO) {
  'use strict';

  const LET = 'CDEFGAB', SEMI = [0, 2, 4, 5, 7, 9, 11];
  const MAJ = [0, 2, 4, 5, 7, 9, 11], HARM = [0, 2, 3, 5, 7, 8, 11];
  const FIFTHS = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, F: -1, Bb: -2, Eb: -3 };
  const TR = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si', Bb: 'Si bemol', Eb: 'Mi bemol' };
  const keyName = (k, min) => TR[k] + (min ? ' minör' : ' majör');
  const fifthsOf = (k, min) => FIFTHS[k] - (min ? 3 : 0);

  /* gamın d. basamağı (0 = ana ses, 7 = bir oktav üstü): doğru harfle yazılmış nota adı */
  function deg(k, min, oct, d) {
    const li = LET.indexOf(k[0]), o = Math.floor(d / 7), i = ((d % 7) + 7) % 7;
    const root = SEMI[li] + (k[1] === 'b' ? -1 : 0), l = li + i, want = root + (min ? HARM : MAJ)[i];
    const alt = want - (SEMI[l % 7] + 12 * Math.floor(l / 7));
    return LET[l % 7] + (alt > 0 ? '#' : alt < 0 ? 'b' : '') + (oct + o + Math.floor(l / 7));
  }

  /* notaları ölçülere böl; son nota ölçü sonuna kadar uzar */
  function bars(list, d, beats) {
    const out = [[]]; let t = 0;
    list.forEach(([n, f], i) => {
      if (t >= beats - 1e-6) { out.push([]); t = 0; }
      const dur = i === list.length - 1 ? beats - t : d;
      out[out.length - 1].push(n + ':' + dur + ':' + f); t += dur;
    });
    return out.map((b) => b.join(' '));
  }
  const updown = (a) => a.concat(a.slice(0, -1).reverse());

  /* bir oktavın parmakları (çıkarken) */
  const SR = { C: '12312345', G: '12312345', D: '12312345', A: '12312345', E: '12312345', B: '12312345', F: '12341234', Bb: '21231234', Eb: '31234123' };
  const SL = { C: '54321321', G: '54321321', D: '54321321', A: '54321321', E: '54321321', F: '54321321', B: '43214321', Bb: '32143213', Eb: '32143213' };
  /* iki oktavlık arpej parmakları */
  const AR = { Bb: '2124124', Eb: '2124124' }, AL = { D: '5321321', A: '5321321', E: '5321321', B: '5321321', Bb: '3213213', Eb: '2142142' };
  const arR = (k) => AR[k] || '1231235', arL = (k, min) => (!min && AL[k]) || '5421421';

  function scaleF(p, oct, right) {
    if (oct === 1) return p.split('');
    const mid = right ? (p[0] === '1' ? '1' : p[7]) : p[7];
    return (p.slice(0, 7) + mid + p.slice(1)).split('');
  }
  // başlangıç oktavı: nota porteden çok taşmasın
  const OR = { C: 4, D: 4, E: 4, F: 4, G: 4, A: 4, B: 3, Bb: 3, Eb: 4 }, OR2 = { C: 4, D: 4, E: 3, F: 3, G: 3, A: 3, B: 3, Bb: 3, Eb: 3 };

  const wrap = (o) => Object.assign({ level: 'Teknik', make: () => Object.assign(NO.buildSong(Object.assign({ title: o.title, tempo: 70, fifths: 0 }, o.def())), { fixed: true, tip: o.tip }) }, o);

  const five = (g, k, min) => wrap({
    id: 'f' + k + (min ? 'm' : ''), g, title: 'Beş parmak: ' + keyName(k, min), desc: 'Elin yerinden kalkmaz, beş parmak beş tuşta.',
    tip: 'Elini koy ve kaldırma. Her parmak <b>kendi tuşunun üstünde</b> beklesin; ses eşit çıksın.',
    def: () => ({ fifths: fifthsOf(k, min), R: bars(updown([0, 1, 2, 3, 4].map((d) => [deg(k, min, OR[k], d), d + 1])), 1, 4).concat(''.concat(deg(k, min, OR[k], 0), ':1:1 ', deg(k, min, OR[k], 2), ':1:3 ', deg(k, min, OR[k], 4), ':1:5 ', deg(k, min, OR[k], 2), ':1:3'), deg(k, min, OR[k], 0) + ':4:1'),
      L: bars(updown([0, 1, 2, 3, 4].map((d) => [deg(k, min, OR[k] - 1, d), 5 - d])), 1, 4).concat(''.concat(deg(k, min, OR[k] - 1, 0), ':1:5 ', deg(k, min, OR[k] - 1, 2), ':1:3 ', deg(k, min, OR[k] - 1, 4), ':1:1 ', deg(k, min, OR[k] - 1, 2), ':1:3'), deg(k, min, OR[k] - 1, 0) + ':4:5') }),
  });
  const scale = (g, k, min, oct) => wrap({
    id: 's' + k + (min ? 'm' : '') + oct, g, title: keyName(k, min) + ' gamı' + (oct === 2 ? ' · 2 oktav' : ' · 1 oktav'),
    desc: min ? 'Armonik minör: yedinci nota yarım ses ince.' : oct === 2 ? 'İki oktav: başparmak geçişi iki kat.' : 'Sekiz nota çık, sekiz nota in.',
    tip: 'Başparmak alttan <b>erken</b> hazırlansın, dirseğin dışarı açılmasın. Önce yavaş ve hatasız; hız sonra gelir.',
    def: () => {
      const o = (oct === 2 ? OR2 : OR)[k], n = 7 * oct + 1, d = [...Array(n).keys()], fr = scaleF(SR[k], oct, true), fl = scaleF(SL[k], oct, false);
      return { fifths: fifthsOf(k, min), tempo: oct === 2 ? 60 : 70, R: bars(updown(d.map((x) => [deg(k, min, o, x), fr[x]])), oct === 2 ? 0.5 : 1, 4), L: bars(updown(d.map((x) => [deg(k, min, o - 1, x), fl[x]])), oct === 2 ? 0.5 : 1, 4) };
    },
  });
  const contra = (g, k, oct) => wrap({
    id: 'z' + k + oct, g, title: keyName(k) + ' zıt yön' + (oct ? ' · ' + oct + ' oktav' : ' · beş parmak'), desc: 'İki el aynı tuştan başlar, birbirinden uzaklaşır.',
    tip: 'İki elde de <b>aynı parmaklar</b> birlikte basar. Onun için iki elle çalmaya en kolay başlangıç budur.',
    def: () => {
      const n = oct ? 7 * oct + 1 : 5, d = [...Array(n).keys()], f = oct ? scaleF('12312345', oct, true) : ['1', '2', '3', '4', '5'];
      const o = 4, len = oct === 2 ? 0.5 : 1;
      return { fifths: fifthsOf(k), tempo: 60, R: bars(updown(d.map((x) => [deg(k, false, o, x), f[x]])), len, 4), L: bars(updown(d.map((x) => [deg(k, false, o, -x), f[x]])), len, 4) };
    },
  });
  const arp = (g, k, min, oct) => wrap({
    id: 'a' + k + (min ? 'm' : '') + oct, g, title: keyName(k, min) + ' arpeji' + (oct === 2 ? ' · 2 oktav' : oct === 1 ? ' · 1 oktav' : ' · ilk adım'), desc: 'Akorun sesleri tek tek: ' + (oct ? 'el açılır, sonra toplanır.' : '1, 3, 5 numaralı parmaklar.'),
    tip: oct === 2 ? 'Başparmak geçerken el <b>yana kayar</b>, zıplamaz. Notaları birbirine bağla.' : 'Elini akora göre aç, parmakların tuşların üstünde beklesin.',
    def: () => {
      const st = oct === 2 ? [0, 2, 4, 7, 9, 11, 14] : oct === 1 ? [0, 2, 4, 7] : [0, 2, 4], o = (oct === 2 ? OR2 : OR)[k];
      const fr = oct === 2 ? arR(k) : oct === 1 ? '1235' : '135', fl = oct === 2 ? arL(k, min) : oct === 1 ? arL(k, min).slice(0, 3) + '1' : '531';
      return { fifths: fifthsOf(k, min), beats: 3, tempo: 70, R: bars(updown(st.map((x, i) => [deg(k, min, o, x), fr[i]])), 1, 3), L: bars(updown(st.map((x, i) => [deg(k, min, o - 1, x), fl[i]])), 1, 3) };
    },
  });
  /* I–IV–V–I: sağ elde en yakın çevrimler, sol elde kök */
  const chords = (g, k, min) => wrap({
    id: 'c' + k + (min ? 'm' : ''), g, title: keyName(k, min) + ': üç ana akor', desc: 'I–IV–V–I. Yüzlerce şarkı bu üç akorla çalınır.',
    tip: 'Akordan akora geçerken <b>ortak ses yerinde kalır</b>, öteki parmaklar yalnız bir tuş kayar. Üç ses aynı anda çıksın.',
    def: () => {
      const o = k === 'C' || k === 'D' || k === 'E' ? 4 : 3, c = (a, f, d) => a.map((x) => deg(k, min, o, x)).join('+') + ':' + d + ':' + f;
      const I = [0, 2, 4], IV = [0, 3, 5], V = [-1, 1, 4], lo = o - 1, b = (d, f, l) => deg(k, min, lo, d) + ':' + l + ':' + f;
      return { fifths: fifthsOf(k, min), tempo: 60, R: [c(I, '1+3+5', 2) + ' ' + c(I, '1+3+5', 2), c(IV, '1+3+5', 2) + ' ' + c(IV, '1+3+5', 2), c(V, '1+2+5', 2) + ' ' + c(V, '1+2+5', 2), c(I, '1+3+5', 4)], L: [b(0, 5, 4), b(3, 2, 4), b(4, 1, 4), b(0, 5, 4)] };
    },
  });
  const chrom = (g) => wrap({
    id: 'kr', g, title: 'Kromatik gam (Re’den) · 1 oktav', desc: 'Hiç tuş atlamadan: beyaz, siyah, hepsi. On iki yarım ses.',
    tip: 'Siyah tuşların hepsinde <b>3. parmak</b>, beyazlarda başparmak. Yan yana iki beyazda (Mi–Fa, Si–Do) 1 ve 2.',
    def: () => {
      const N = ['D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B', 'C', 'C#', 'D'], fr = '1312313131231', fl = '1321313132131';
      const h = (o, f) => bars(updown(N.map((n, i) => [n + (o + (i > 9 ? 1 : 0)), f[i]])), 0.5, 4);
      return { tempo: 50, R: h(4, fr), L: h(3, fl) };
    },
  });
  /* sol el eşlik kalıpları: Do Fa Sol Do; sağ elde uzun nota */
  const acc = (g, id, title, desc, tip, beats, pat) => wrap({
    id, g, title, desc, tip,
    def: () => {
      const C = [['C3', 5], ['E3', 3], ['G3', 1]], F = [['C3', 5], ['F3', 2], ['A3', 1]], G = [['B2', 5], ['D3', 3], ['G3', 1]];
      const tk = (c) => pat.map((p) => { const a = p.slice(0, -1).map((i) => c[i]); return a.map((x) => x[0]).join('+') + ':' + p[p.length - 1] + ':' + a.map((x) => x[1]).join('+'); }).join(' ');
      return { beats, tempo: 70, L: [C, F, G, C, C, F, G].map(tk).concat('C3:' + beats + ':5'), R: ['E4', 'F4', 'D4', 'E4', 'G4', 'F4', 'D4', 'C4'].map((n) => n + ':' + beats + ':' + { C: 1, D: 2, E: 3, F: 4, G: 5 }[n[0]]) };
    },
  });

  NO.TEKNIK_G = ['Başlangıç', '1. basamak', '2. basamak', '3. basamak'];
  NO.TEKNIK = [
    five(0, 'G'), five(0, 'F'), five(0, 'D', true), five(0, 'A', true), contra(0, 'C', 0), arp(0, 'C', false, 0), arp(0, 'D', true, 0), scale(0, 'D', true, 1), five(0, 'D'), five(0, 'A'),
    contra(1, 'C', 1), scale(1, 'G', false, 1), scale(1, 'F', false, 1), scale(1, 'A', true, 1), chords(1, 'G'), chords(1, 'F'), arp(1, 'G', false, 1), arp(1, 'A', true, 1),
    acc(1, 'alb', 'Eşlik: Alberti bası', 'Mozart’ın sevdiği eşlik: kalın, ince, orta, ince.', 'Sol el <b>yumuşak</b> kalsın, bilek hafifçe sağa sola döner. Sağ el şarkıyı söyler.', 4, [[0, 1], [2, 1], [1, 1], [2, 1]]),
    scale(1, 'C', false, 2), scale(1, 'G', false, 2), scale(1, 'F', false, 2), scale(1, 'A', true, 2), scale(1, 'D', true, 2),
    scale(2, 'D', false, 1), scale(2, 'D', false, 2), scale(2, 'A', false, 2), scale(2, 'E', true, 2), scale(2, 'G', true, 2), contra(2, 'C', 2), chrom(2), arp(2, 'D', false, 2), arp(2, 'A', false, 2), arp(2, 'E', true, 2), arp(2, 'G', true, 2), chords(2, 'D'), chords(2, 'A', true),
    acc(2, 'vals', 'Eşlik: vals', 'Bir kalın, iki hafif: um-pa-pa.', 'İlk vuruş <b>dolgun</b>, ikinci ve üçüncü kısa ve hafif.', 3, [[0, 1], [1, 2, 1], [1, 2, 1]]),
    scale(3, 'E', false, 2), scale(3, 'Bb', false, 2), scale(3, 'Eb', false, 2), scale(3, 'B', true, 2), scale(3, 'C', true, 2), arp(3, 'E', false, 2), arp(3, 'Bb', false, 2), arp(3, 'Eb', false, 2), arp(3, 'B', true, 2), arp(3, 'C', true, 2), chords(3, 'E', true), chords(3, 'D', true),
    acc(3, 'kirik', 'Eşlik: kırık akor', 'Akor aşağıdan yukarı dalga gibi açılır.', 'Dört nota <b>tek hareket</b> gibi. Pedal öğrendiysen her ölçü başında yenile.', 4, [[0, 1], [1, 1], [2, 1], [1, 1]]),
  ];

  /* ---------- ilk bakışta çalma (deşifre): her seferinde yeni parça ---------- */
  /* Aralıklar ve ritimler 153 kolay-orta gerçek eserden sayıldı (docs/analiz.md): sağ elde sonraki nota %55 yan yana, %18 üçlü,
     %9 aynı nota; büyük bir atlamadan sonra ezgi üçte iki geri döner. rh listelerinde sık görülen ritim daha çok yazılı. */
  const ADIM = [9, 55, 18, 8, 4]; // 0, 1, 2, 3, 4 basamak uzaklık
  NO.SIGHT = [
    { t: 'Adım adım', d: 'Sağ el, Do’dan Sol’a. Yalnız yan yana notalar.', bars: 4, keys: [['C']], beats: [4], hands: 'R', leap: 1, rh: { 4: ['1 1 1 1', '1 1 2', '2 1 1', '2 2'] }, tempo: 56 },
    { t: 'Başlangıç', d: 'Önce sağ, sonra sol el. Do majör, Re minör; sekizlikler var.', bars: 4, keys: [['C'], ['D', 1]], beats: [4], hands: 'RL', leap: 2, rh: { 4: ['1 1 1 1', '1 1 2', '2 1 1', '1 .5 .5 1 1', '.5 .5 1 2', '2 2'] }, tempo: 60 },
    { t: '1. basamak', d: 'Sol ve Fa majör, La minör, 3/4’lük ölçü, sus.', bars: 4, keys: [['C'], ['G'], ['F'], ['A', 1], ['D', 1]], beats: [4, 3], hands: 'RL', leap: 3, rh: { 4: ['1 1 1 1', '3 1', '1 .5 .5 2', '2 1 r1', '.5 .5 1 1 1', '1 1 r1 1'], 3: ['1 1 1', '2 1', '1 .5 .5 1', '.5 .5 1 1', '1 1 r1'] }, tempo: 63 },
    { t: '2. basamak', d: 'İki el birlikte. Re majör, Mi ve Sol minör, noktalı dörtlük.', bars: 4, keys: [['G'], ['F'], ['D'], ['A', 1], ['E', 1], ['G', 1]], beats: [4, 3], hands: 'both', leap: 3, rh: { 4: ['1 1 1 1', '1 1 1 1', '2 2', '1 1 2', '1 .5 .5 1 .5 .5', '1.5 .5 2', '.5 .5 1 1 1', '3 1'], 3: ['1 1 1', '1 1 1', '2 1', '2 1', '1 .5 .5 1', '1.5 .5 1', '1 2'] }, tempo: 60 },
    { t: '3. basamak', d: 'Sekiz ölçü, iki el; La, Si bemol, Mi bemol majör, Si minör.', bars: 8, keys: [['A'], ['Bb'], ['Eb'], ['B', 1], ['D'], ['G', 1]], beats: [4, 3], hands: 'both', leap: 4, rh: { 4: ['.5 .5 .5 .5 .5 .5 .5 .5', '.5 .5 .5 .5 1 1', '1 1 1 1', '2 2', '1 .5 .5 1 .5 .5', '1.5 .5 1 1', '2 .5 .5 1', '1 1 2'], 3: ['1 1 1', '.5 .5 .5 .5 .5 .5', '1 .5 .5 .5 .5', '2 1', '1 .5 .5 1', '1.5 .5 1'] }, tempo: 66 },
  ];
  NO.sightSong = function (lv, rnd) {
    const D = NO.SIGHT[lv], R0 = rnd || Math.random, pick = (a) => a[Math.floor(R0() * a.length) % a.length];
    const [k, min] = pick(D.keys), beats = pick(D.beats), n = D.bars, oR = OR[k], oL = oR - 1;
    // ölçülerin akoru: I ile başlar, V–I ile biter. Kuvvetli vuruşta akorun sesi durur
    const plan = [...Array(n).keys()].map((i) => (i === 0 || i === n - 1 ? 'I' : i === n - 2 ? 'V' : i === n / 2 - 1 && n > 4 ? 'V' : pick(['I', 'IV', 'I'])));
    const CH = { I: [0, 2, 4], IV: [0, 3], V: [1, 4] };
    let p = D.leap === 1 ? 0 : pick([0, 2, 4]), was = 0; const R = [], L = []; let seen = 0;
    const draw = (c) => { const w = c.map((d) => { const x = d - p; let k = ADIM[Math.abs(x)]; if (Math.abs(was) >= 2 && x) k *= x * was < 0 ? 2 : 1; return k; }); let z = R0() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < c.length; i++) { z -= w[i]; if (z < 0) return c[i]; } return c[c.length - 1]; };
    const fR = (d) => d + 1, fL = (d) => 5 - d;
    for (let i = 0; i < n; i++) {
      const left = D.hands === 'RL' && i >= n / 2, last = i === n - 1, turn = D.hands === 'RL' && i === n / 2, out = [];
      const rs = last ? [String(beats)] : pick(D.rh[beats]).split(' '); let t = 0;
      if (turn) seen = 0;
      rs.forEach((x, j) => {
        if (x[0] === 'r') { out.push('r:' + x.slice(1)); t += +x.slice(1); return; }
        const strong = t === 0 || (beats === 4 && t === 2);
        if (seen++) {
          let c = [0, 1, 2, 3, 4].filter((d) => Math.abs(d - p) <= D.leap && (d !== p || D.leap > 1 || R0() < 0.3));
          if (strong) { const h = c.filter((d) => CH[plan[i]].includes(d)); if (h.length) c = h; else if (D.hands === 'both') c = CH[plan[i]].slice().sort((a, b) => Math.abs(a - p) - Math.abs(b - p)).slice(0, 1); }
          const q = last ? 0 : c.length ? draw(c) : p; was = q - p; p = q;
        } else if (turn) p = pick([0, 2, 4]);
        if (last) p = 0;
        out.push(deg(k, min, left ? oL : oR, p) + ':' + +x + ':' + (left ? fL(p) : fR(p))); t += +x;
      });
      // son ölçüden önce ana sese adımla gelinsin
      if (i === n - 2 && D.leap < 3) { const q = out.length - 1, m = out[q].split(':'); if (m[0] !== 'r') { p = 1; out[q] = deg(k, min, left ? oL : oR, 1) + ':' + m[1] + ':' + (left ? fL(1) : fR(1)); } }
      const rest = beats === 4 ? 'r:4' : 'r:3';
      if (D.hands === 'both') {
        const c = plan[i], b = c === 'I' ? [0, 4] : c === 'IV' ? [3, 0] : [4, 1], nt = (d, l) => deg(k, min, oL, d) + ':' + l + ':' + fL(d);
        L.push(last || R0() < 0.5 ? nt(b[0], beats) : beats === 4 ? nt(b[0], 2) + ' ' + nt(b[1], 2) : nt(b[0], 2) + ' ' + nt(b[1], 1)); R.push(out.join(' '));
      } else if (left) { L.push(out.join(' ')); R.push(rest); } else { R.push(out.join(' ')); if (D.hands === 'RL') L.push(rest); }
    }
    const s = NO.buildSong({ title: 'İlk bakışta: ' + D.t, tempo: D.tempo, beats, fifths: fifthsOf(k, min), R, L });
    s.fixed = true; s.keyTr = keyName(k, min);
    return s;
  };

  NO.degNote = deg; NO.keyTr = keyName; NO.keyFifths = fifthsOf;
})(window.NO = window.NO || {});
